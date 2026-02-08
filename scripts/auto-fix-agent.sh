#!/usr/bin/env bash
# ============================================================================
# ClearCompliance Auto-Fix Agent
#
# Autonomous test-fix-iterate loop:
#   1. Run tests (unit, API E2E, webapp E2E, soak)
#   2. Parse failures
#   3. Call claude CLI to fix source code
#   4. Re-run tests
#   5. Repeat until clean or budget/iteration limits hit
#
# Usage:
#   ./scripts/auto-fix-agent.sh                           # defaults
#   ./scripts/auto-fix-agent.sh --model opus --budget 10  # custom
#   ./scripts/auto-fix-agent.sh --phases unit              # unit only
#   ./scripts/auto-fix-agent.sh --phases unit,api_e2e      # selective
# ============================================================================
set -uo pipefail

# ── Configuration (overridable via flags) ────────────────────────────────────

MODEL="sonnet"
TOTAL_BUDGET="5.00"
PER_CALL_BUDGET="2.00"
MAX_ITERATIONS=3
PHASES="unit,api_e2e,webapp_e2e,soak"
PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
RUN_ID="autofix-$(date +%Y%m%d-%H%M%S)"
REPORT_DIR="$PROJECT_ROOT/agent_runs/auto-fix/$RUN_ID"
LOG_FILE="$REPORT_DIR/log.txt"
REPORT_FILE="$REPORT_DIR/report.txt"
SOAK_HARNESS="$PROJECT_ROOT/agent_runs/C/load_soak_v2/soak_harness.sh"

SPENT="0.00"
TOTAL_ITERATIONS=0
SERVER_PID=""
START_TIME=$(date +%s)

# Phase results: 0=clean, 1=partial, 2=skipped
declare -A PHASE_STATUS
declare -A PHASE_FAIL_COUNT

# ── Parse CLI flags ──────────────────────────────────────────────────────────

while [[ $# -gt 0 ]]; do
  case $1 in
    --model)      MODEL="$2"; shift 2 ;;
    --budget)     TOTAL_BUDGET="$2"; shift 2 ;;
    --per-call)   PER_CALL_BUDGET="$2"; shift 2 ;;
    --max-iter)   MAX_ITERATIONS="$2"; shift 2 ;;
    --phases)     PHASES="$2"; shift 2 ;;
    --help|-h)
      echo "Usage: $0 [--model sonnet|opus] [--budget N] [--per-call N] [--max-iter N] [--phases unit,api_e2e,webapp_e2e,soak]"
      exit 0 ;;
    *) echo "Unknown flag: $1"; exit 1 ;;
  esac
done

# ── Helpers ──────────────────────────────────────────────────────────────────

log() {
  local msg="[$(date +%H:%M:%S)] $*"
  echo "$msg"
  echo "$msg" >> "$LOG_FILE"
}

check_budget() {
  if (( $(echo "$SPENT >= $TOTAL_BUDGET" | bc -l) )); then
    log "BUDGET EXHAUSTED (\$$SPENT / \$$TOTAL_BUDGET) — stopping"
    return 1
  fi
  return 0
}

ensure_server() {
  if curl -s http://localhost:3000/health | grep -q '"ok":true' 2>/dev/null; then
    log "Server already running"
    return 0
  fi
  log "Starting API server..."
  cd "$PROJECT_ROOT"
  pnpm --filter api-gateway dev > "$REPORT_DIR/server.log" 2>&1 &
  SERVER_PID=$!
  for i in $(seq 1 30); do
    if curl -s http://localhost:3000/health | grep -q '"ok":true' 2>/dev/null; then
      log "Server started (PID $SERVER_PID)"
      return 0
    fi
    sleep 2
  done
  log "ERROR: Server failed to start"
  return 1
}

restart_server() {
  if [ -n "$SERVER_PID" ]; then
    kill "$SERVER_PID" 2>/dev/null
    wait "$SERVER_PID" 2>/dev/null
    SERVER_PID=""
  fi
  # Also kill any other api server processes we may have started
  pkill -f "tsx watch src/server.ts" 2>/dev/null || true
  sleep 3
  ensure_server
}

cleanup() {
  if [ -n "$SERVER_PID" ]; then
    kill "$SERVER_PID" 2>/dev/null
    wait "$SERVER_PID" 2>/dev/null
  fi
}

# ── Test runners ─────────────────────────────────────────────────────────────

run_unit_tests() {
  # Run all 5 suites and collect vitest JSON output
  local all_failures=""
  local total_fails=0

  for pkg in api-gateway shared plugins connectors webapp; do
    log "  Running $pkg unit tests..."
    local json_file="$REPORT_DIR/vitest-${pkg}.json"

    # Run vitest with JSON reporter
    cd "$PROJECT_ROOT"
    pnpm --filter "$pkg" test -- --reporter=json --outputFile="$json_file" 2>/dev/null || true

    if [ -f "$json_file" ]; then
      # Parse failures from vitest JSON
      local failures
      failures=$(python3 -c "
import json, sys
try:
    d = json.load(open('$json_file'))
    for suite in d.get('testResults', []):
        for t in suite.get('assertionResults', []):
            if t.get('status') == 'failed':
                name = ' > '.join(t.get('ancestorTitles', []) + [t.get('title', '')])
                msg = '\\n'.join(t.get('failureMessages', []))[:300]
                print(f\"{suite['name']}|||{name}|||{msg}\")
except Exception as e:
    pass
" 2>/dev/null || echo "")
      if [ -n "$failures" ]; then
        all_failures+="$failures"$'\n'
        local count
        count=$(echo "$failures" | grep -c '|||' || echo 0)
        total_fails=$((total_fails + count))
        log "  $pkg: $count failures"
      else
        log "  $pkg: CLEAN"
      fi
    else
      # Fallback: parse from text output
      local text_output
      text_output=$(pnpm --filter "$pkg" test 2>&1 || true)
      local fail_count
      fail_count=$(echo "$text_output" | grep -oP '\d+ failed' | head -1 | grep -oP '\d+' || echo 0)
      if [ "$fail_count" -gt 0 ]; then
        # Extract failure info from text
        all_failures+="$pkg|||$fail_count tests failed|||$(echo "$text_output" | grep -A5 'FAIL' | head -20)"$'\n'
        total_fails=$((total_fails + fail_count))
        log "  $pkg: $fail_count failures (text parse)"
      else
        log "  $pkg: CLEAN"
      fi
    fi
  done

  echo "$all_failures" > "$REPORT_DIR/unit-failures.txt"
  return $total_fails
}

run_api_e2e() {
  ensure_server || return 99
  log "  Running API E2E coverage tests..."
  cd "$PROJECT_ROOT"

  local json_file="$REPORT_DIR/playwright-api.json"
  npx playwright test --project=coverage --reporter=json > "$json_file" 2>&1 || true

  local failures
  failures=$(python3 -c "
import json, sys
try:
    d = json.load(open('$json_file'))
    for suite in d.get('suites', []):
        for spec in suite.get('specs', []):
            for test in spec.get('tests', []):
                for result in test.get('results', []):
                    if result.get('status') == 'failed':
                        title = spec.get('title', '')
                        msg = '\\n'.join(e.get('message','')[:200] for e in result.get('errors',[]))
                        print(f\"{spec.get('file','')}|||{title}|||{msg}\")
except Exception as e:
    pass
" 2>/dev/null || echo "")

  if [ -z "$failures" ]; then
    # Fallback: parse text output
    local text_output
    text_output=$(npx playwright test --project=coverage 2>&1 || true)
    local fail_count
    fail_count=$(echo "$text_output" | grep -oP '\d+ failed' | head -1 | grep -oP '\d+' || echo 0)
    if [ "$fail_count" -gt 0 ]; then
      failures=$(echo "$text_output" | grep -E '^\s+\d+\)' -A10 | head -40)
      failures="api-e2e|||$fail_count tests|||$failures"
    fi
  fi

  echo "$failures" > "$REPORT_DIR/api-e2e-failures.txt"
  local count
  count=$(echo "$failures" | grep -c '|||' || echo 0)
  return $count
}

run_webapp_e2e() {
  log "  Running webapp E2E tests..."
  cd "$PROJECT_ROOT"

  local text_output
  text_output=$(pnpm --filter webapp test:e2e 2>&1 || true)
  local fail_count
  fail_count=$(echo "$text_output" | grep -oP '\d+ failed' | head -1 | grep -oP '\d+' || echo 0)

  if [ "$fail_count" -gt 0 ]; then
    local failures
    failures=$(echo "$text_output" | grep -B1 -A5 'Error:' | head -60)
    echo "webapp-e2e|||$fail_count tests|||$failures" > "$REPORT_DIR/webapp-e2e-failures.txt"
  else
    : > "$REPORT_DIR/webapp-e2e-failures.txt"
  fi

  return "$fail_count"
}

run_soak() {
  ensure_server || return 99
  log "  Running soak test..."
  cd "$PROJECT_ROOT"

  if [ ! -f "$SOAK_HARNESS" ]; then
    log "  Soak harness not found at $SOAK_HARNESS — skipping"
    return 0
  fi

  local output
  output=$(bash "$SOAK_HARNESS" 2>&1 || true)
  echo "$output" > "$REPORT_DIR/soak-output.txt"

  # Count errors from soak output
  local error_count=0

  # Check weakness verifications
  for w in W1 W2 W3 W4; do
    if echo "$output" | grep -q "$w FAIL"; then
      error_count=$((error_count + 1))
    fi
  done

  # Check for HTTP errors in soak (non-2xx, excluding known 404 for /v1/actions)
  local http_errors
  http_errors=$(echo "$output" | grep -oP ': [45]\d{2} ' | wc -l || echo 0)
  error_count=$((error_count + http_errors))

  if [ "$error_count" -gt 0 ]; then
    echo "soak|||$error_count errors|||$(echo "$output" | grep -E 'FAIL|: [45]' | head -20)" \
      > "$REPORT_DIR/soak-failures.txt"
  else
    : > "$REPORT_DIR/soak-failures.txt"
  fi

  return "$error_count"
}

# ── Claude invocation ────────────────────────────────────────────────────────

call_claude() {
  local phase="$1"
  local failures="$2"
  local iteration="$3"

  check_budget || return 1

  log "  Calling claude ($MODEL) to fix $phase failures..."

  local prompt
  prompt=$(cat <<PROMPT
You are an autonomous code fixer for the ClearCompliance project.

## Project
- Monorepo at $PROJECT_ROOT
- apps/api-gateway (Fastify + Prisma), apps/webapp (React + Vite)
- packages/shared, packages/plugins, packages/connectors
- TypeScript, pnpm workspace

## Test Failures ($phase — iteration $iteration)
$failures

## Rules
1. Fix ONLY source code. NEVER modify test files (*.test.ts, *.spec.ts)
2. Read the failing test to understand what it expects, then fix the source
3. Make minimal, targeted fixes — don't refactor unrelated code
4. If fixing packages/shared, run: pnpm exec tsc -b packages/shared
5. After making changes, verify by reading the modified files

Fix all failures listed above.
PROMPT
)

  local result
  result=$(claude -p \
    --model "$MODEL" \
    --permission-mode bypassPermissions \
    --allowed-tools "Read Edit Write Grep Glob Bash" \
    --max-budget-usd "$PER_CALL_BUDGET" \
    --output-format json \
    --append-system-prompt "You are fixing test failures in ClearCompliance. Fix source code only, never modify test files." \
    "$prompt" 2>&1)

  # Extract cost from JSON response
  local cost
  cost=$(echo "$result" | jq -r '.total_cost_usd // 0' 2>/dev/null || echo "0")
  if [ "$cost" = "null" ] || [ -z "$cost" ]; then cost="0"; fi
  SPENT=$(printf "%.2f" "$(echo "$SPENT + $cost" | bc 2>/dev/null)" 2>/dev/null || echo "$SPENT")
  log "  Claude cost: \$$(printf '%.2f' "$cost") (total: \$$SPENT)"

  # Extract text response for logging
  local response_text
  response_text=$(echo "$result" | jq -r '.result // "no response"' 2>/dev/null | head -30 || echo "")
  echo "$response_text" >> "$REPORT_DIR/claude-${phase}-${iteration}.txt"

  # Commit any source file changes (exclude test files)
  cd "$PROJECT_ROOT"
  local changed
  changed=$(git diff --name-only 2>/dev/null | grep -v '\.test\.' | grep -v '\.spec\.' || echo "")
  if [ -n "$changed" ]; then
    echo "$changed" | xargs git add 2>/dev/null
    git commit -m "$(cat <<EOF
fix($phase): auto-fix agent iteration $iteration

Co-Authored-By: Claude Code Auto-Fix Agent <noreply@anthropic.com>
EOF
)" --no-verify 2>/dev/null || true
    log "  Committed fixes: $(echo "$changed" | wc -l) files"
  else
    log "  No source files changed"
  fi

  return 0
}

# ── Phase runner ─────────────────────────────────────────────────────────────

run_phase() {
  local phase_name="$1"

  # Check if this phase is enabled
  if ! echo ",$PHASES," | grep -q ",$phase_name,"; then
    log "Phase $phase_name: SKIPPED (not in --phases)"
    PHASE_STATUS[$phase_name]=2
    PHASE_FAIL_COUNT[$phase_name]=0
    return 0
  fi

  log ""
  log "============================================"
  log "PHASE: $phase_name"
  log "============================================"

  local prev_fail_count=999

  for iter in $(seq 1 "$MAX_ITERATIONS"); do
    TOTAL_ITERATIONS=$((TOTAL_ITERATIONS + 1))
    log "Iteration $iter / $MAX_ITERATIONS"

    # Run the appropriate tests
    local fail_count=0
    case $phase_name in
      unit)       run_unit_tests;  fail_count=$? ;;
      api_e2e)    run_api_e2e;     fail_count=$? ;;
      webapp_e2e) run_webapp_e2e;  fail_count=$? ;;
      soak)       run_soak;        fail_count=$? ;;
    esac

    log "  Failures: $fail_count"

    # Clean?
    if [ "$fail_count" -eq 0 ]; then
      log "Phase $phase_name: CLEAN"
      PHASE_STATUS[$phase_name]=0
      PHASE_FAIL_COUNT[$phase_name]=0
      return 0
    fi

    # Stuck? (no progress from last iteration)
    if [ "$fail_count" -ge "$prev_fail_count" ] && [ "$iter" -gt 1 ]; then
      log "Phase $phase_name: STUCK ($fail_count failures, no progress)"
      PHASE_STATUS[$phase_name]=1
      PHASE_FAIL_COUNT[$phase_name]=$fail_count
      return 1
    fi
    prev_fail_count=$fail_count

    # Read failure details
    local failure_file="$REPORT_DIR/${phase_name}-failures.txt"
    if [ "$phase_name" = "unit" ]; then
      failure_file="$REPORT_DIR/unit-failures.txt"
    elif [ "$phase_name" = "api_e2e" ]; then
      failure_file="$REPORT_DIR/api-e2e-failures.txt"
    elif [ "$phase_name" = "webapp_e2e" ]; then
      failure_file="$REPORT_DIR/webapp-e2e-failures.txt"
    elif [ "$phase_name" = "soak" ]; then
      failure_file="$REPORT_DIR/soak-failures.txt"
    fi

    local failures=""
    if [ -f "$failure_file" ]; then
      failures=$(cat "$failure_file")
    fi

    if [ -z "$failures" ]; then
      failures="$fail_count test(s) failed in $phase_name. Run the tests to see details."
    fi

    # Call claude to fix
    call_claude "$phase_name" "$failures" "$iter" || {
      log "Phase $phase_name: BUDGET EXCEEDED"
      PHASE_STATUS[$phase_name]=1
      PHASE_FAIL_COUNT[$phase_name]=$fail_count
      return 1
    }

    # Rebuild shared if needed
    if [ "$phase_name" = "unit" ]; then
      log "  Rebuilding shared package..."
      cd "$PROJECT_ROOT"
      pnpm exec tsc -b packages/shared 2>/dev/null || true
    fi

    # Restart server for E2E phases
    if [ "$phase_name" = "api_e2e" ] || [ "$phase_name" = "soak" ]; then
      log "  Restarting server to pick up changes..."
      restart_server
    fi

    log ""
  done

  # Ran out of iterations
  log "Phase $phase_name: MAX ITERATIONS REACHED"
  PHASE_STATUS[$phase_name]=1
  PHASE_FAIL_COUNT[$phase_name]=$prev_fail_count
  return 1
}

# ── Report ───────────────────────────────────────────────────────────────────

generate_report() {
  local end_time
  end_time=$(date +%s)
  local duration=$((end_time - START_TIME))

  local all_clean=1
  for phase in unit api_e2e webapp_e2e soak; do
    local status=${PHASE_STATUS[$phase]:-2}
    if [ "$status" -eq 1 ]; then
      all_clean=0
    fi
  done

  local status_label
  if [ "$all_clean" -eq 1 ]; then
    status_label="CLEAN"
  else
    status_label="PARTIAL"
  fi

  phase_label() {
    local s=${PHASE_STATUS[$1]:-2}
    local f=${PHASE_FAIL_COUNT[$1]:-0}
    case $s in
      0) echo "CLEAN" ;;
      1) echo "PARTIAL ($f failures remaining)" ;;
      2) echo "SKIPPED" ;;
    esac
  }

  cat > "$REPORT_FILE" <<EOF
==========================================
  AUTO-FIX AGENT REPORT
==========================================
Run ID:      $RUN_ID
Model:       $MODEL
Iterations:  $TOTAL_ITERATIONS
Budget:      \$$SPENT / \$$TOTAL_BUDGET
Duration:    ${duration}s
Status:      $status_label

Phase Results:
  Unit Tests:    $(phase_label unit)
  API E2E:       $(phase_label api_e2e)
  Webapp E2E:    $(phase_label webapp_e2e)
  Soak Test:     $(phase_label soak)

==========================================
  ITERATION LOG
==========================================
$(cat "$LOG_FILE")
==========================================
EOF

  cat "$REPORT_FILE"
}

# ── Main ─────────────────────────────────────────────────────────────────────

main() {
  mkdir -p "$REPORT_DIR"
  : > "$LOG_FILE"

  log "Auto-Fix Agent starting — $RUN_ID"
  log "Model: $MODEL | Budget: \$$TOTAL_BUDGET | Max iter: $MAX_ITERATIONS"
  log "Phases: $PHASES"
  log "Project: $PROJECT_ROOT"
  log ""

  trap cleanup EXIT

  # Seed demo data if needed for E2E phases
  if echo ",$PHASES," | grep -qE ',api_e2e,|,soak,'; then
    log "Ensuring demo data is seeded..."
    cd "$PROJECT_ROOT"
    if ! curl -s http://localhost:3000/v1/accounts \
      -H 'X-Organisation-Id: demo_org_clearcompliance_v1' \
      -H 'X-User-Id: demo_user_admin' 2>/dev/null | grep -q '"accounts":\[{'; then
      pnpm demo:seed > "$REPORT_DIR/seed.log" 2>&1 || true
    fi
  fi

  # Run phases in order
  run_phase "unit"
  run_phase "api_e2e"
  run_phase "webapp_e2e"
  run_phase "soak"

  generate_report
}

main "$@"
