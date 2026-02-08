#!/usr/bin/env bash
# ============================================================================
# ClearCompliance Auto-Fix Agent v2
#
# Autonomous test-fix-iterate loop using the claude CLI:
#   1. Run tests (unit, API E2E, webapp E2E, soak) — in parallel where safe
#   2. Parse failures from JSON output
#   3. Call claude CLI to fix source code (never test files)
#   4. Re-run tests to verify
#   5. Repeat until clean, stuck, or budget/iteration limits hit
#
# Prerequisites:
#   - claude CLI (v2.1+)      — brew install claude or npm i -g @anthropic-ai/claude-code
#   - pnpm                    — workspace package manager
#   - jq                      — JSON parsing
#   - python3                 — failure extraction from vitest/playwright JSON
#   - bc                      — budget arithmetic
#
# Usage:
#   ./scripts/auto-fix-agent.sh                                # all phases, $5 budget
#   ./scripts/auto-fix-agent.sh --phases unit                  # unit tests only
#   ./scripts/auto-fix-agent.sh --phases unit,api_e2e          # unit + API E2E
#   ./scripts/auto-fix-agent.sh --model opus --budget 10       # use opus, $10 budget
#   ./scripts/auto-fix-agent.sh --max-iter 5 --per-call 3      # more iterations
#
# Flags:
#   --model <sonnet|opus|haiku>   Claude model (default: sonnet)
#   --budget <N>                  Total budget in USD (default: 5.00)
#   --per-call <N>                Per-claude-call budget cap (default: 2.00)
#   --max-iter <N>                Max fix iterations per phase (default: 3)
#   --phases <p1,p2,...>          Comma-separated phases (default: unit,api_e2e,webapp_e2e,soak)
#
# Output:
#   agent_runs/auto-fix/<run-id>/
#     ├── report.txt            Final summary report
#     ├── log.txt               Timestamped iteration log
#     ├── vitest-*.json         Raw vitest JSON output per package
#     ├── playwright-api.json   Raw playwright JSON output
#     ├── soak-output.txt       Raw soak harness output
#     ├── *-failures.txt        Parsed failure details per phase
#     ├── claude-*-*.txt        Claude response text per fix call
#     └── server.log            API server stdout/stderr (if started)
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

# Failure count from last test run (avoids bash return-value 0-255 overflow)
LAST_FAIL_COUNT=0

# Phase results: 0=clean, 1=partial, 2=skipped
declare -A PHASE_STATUS
declare -A PHASE_FAIL_COUNT

# ── Parse CLI flags ──────────────────────────────────────────────────────────

while [[ $# -gt 0 ]]; do
  case $1 in
    --model)
      if [[ $# -lt 2 ]]; then echo "Error: --model requires a value"; exit 1; fi
      MODEL="$2"; shift 2 ;;
    --budget)
      if [[ $# -lt 2 ]]; then echo "Error: --budget requires a value"; exit 1; fi
      TOTAL_BUDGET="$2"; shift 2 ;;
    --per-call)
      if [[ $# -lt 2 ]]; then echo "Error: --per-call requires a value"; exit 1; fi
      PER_CALL_BUDGET="$2"; shift 2 ;;
    --max-iter)
      if [[ $# -lt 2 ]]; then echo "Error: --max-iter requires a value"; exit 1; fi
      MAX_ITERATIONS="$2"; shift 2 ;;
    --phases)
      if [[ $# -lt 2 ]]; then echo "Error: --phases requires a value"; exit 1; fi
      PHASES="$2"; shift 2 ;;
    --help|-h)
      sed -n '2,/^# =====/p' "$0" | head -n -1 | sed 's/^# \?//'
      exit 0 ;;
    *) echo "Unknown flag: $1 (try --help)"; exit 1 ;;
  esac
done

# ── Helpers ──────────────────────────────────────────────────────────────────

log() {
  local msg="[$(date +%H:%M:%S)] $*"
  echo "$msg"
  echo "$msg" >> "$LOG_FILE"
}

# Safe arithmetic: add two floats, return formatted result
add_cost() {
  local a="${1:-0}" b="${2:-0}"
  # Validate inputs are numeric
  if ! echo "$a" | grep -qE '^[0-9]*\.?[0-9]+$'; then a="0"; fi
  if ! echo "$b" | grep -qE '^[0-9]*\.?[0-9]+$'; then b="0"; fi
  awk "BEGIN { printf \"%.2f\", $a + $b }"
}

check_budget() {
  local over
  over=$(awk "BEGIN { print ($SPENT >= $TOTAL_BUDGET) ? 1 : 0 }")
  if [ "$over" -eq 1 ]; then
    log "BUDGET EXHAUSTED (\$$SPENT / \$$TOTAL_BUDGET) — stopping"
    return 1
  fi
  return 0
}

ensure_server() {
  if curl -s --connect-timeout 2 --max-time 5 http://localhost:3000/health 2>/dev/null | grep -q '"ok":true'; then
    log "Server already running"
    return 0
  fi
  log "Starting API server..."
  pnpm --filter api-gateway dev > "$REPORT_DIR/server.log" 2>&1 &
  SERVER_PID=$!
  for _ in $(seq 1 30); do
    if curl -s --connect-timeout 2 --max-time 5 http://localhost:3000/health 2>/dev/null | grep -q '"ok":true'; then
      log "Server started (PID $SERVER_PID)"
      return 0
    fi
    sleep 2
  done
  log "ERROR: Server failed to start within 60s"
  return 1
}

restart_server() {
  if [ -n "$SERVER_PID" ]; then
    kill "$SERVER_PID" 2>/dev/null
    wait "$SERVER_PID" 2>/dev/null || true
    SERVER_PID=""
  fi
  pkill -f "tsx watch src/server.ts" 2>/dev/null || true
  sleep 3
  ensure_server
}

cleanup() {
  if [ -n "$SERVER_PID" ]; then
    kill "$SERVER_PID" 2>/dev/null
    wait "$SERVER_PID" 2>/dev/null || true
  fi
  pkill -f "tsx watch src/server.ts" 2>/dev/null || true
}

# ── Failure parser (single Python script for vitest JSON) ────────────────────

parse_vitest_json() {
  # Accepts file paths as arguments, outputs tab-delimited failure lines
  # Format: filepath\ttest_name\terror_message
  python3 - "$@" <<'PYEOF'
import json, sys, os

for filepath in sys.argv[1:]:
    if not os.path.isfile(filepath):
        continue
    try:
        with open(filepath, encoding='utf-8') as f:
            d = json.load(f)
        for suite in d.get('testResults', []):
            for t in suite.get('assertionResults', []):
                if t.get('status') == 'failed':
                    name = ' > '.join(t.get('ancestorTitles', []) + [t.get('title', '')])
                    msgs = t.get('failureMessages', [])
                    msg = ('\n'.join(msgs))[:300].replace('\t', ' ')
                    filepath_clean = suite.get('name', '').replace('\t', ' ')
                    print(f"{filepath_clean}\t{name}\t{msg}")
    except Exception as e:
        print(f"PARSE_ERROR: {filepath}: {e}", file=sys.stderr)
PYEOF
}

parse_playwright_json() {
  # Accepts a single JSON file path, outputs tab-delimited failure lines
  python3 - "$1" <<'PYEOF'
import json, sys, os

filepath = sys.argv[1]
if not os.path.isfile(filepath):
    sys.exit(0)
try:
    with open(filepath, encoding='utf-8') as f:
        d = json.load(f)

    def walk_suites(suites):
        for suite in suites:
            for spec in suite.get('specs', []):
                for test in spec.get('tests', []):
                    for result in test.get('results', []):
                        if result.get('status') in ('failed', 'timedOut'):
                            title = spec.get('title', '').replace('\t', ' ')
                            msgs = [e.get('message', '')[:200] for e in result.get('errors', [])]
                            msg = '\n'.join(msgs).replace('\t', ' ')
                            src = spec.get('file', suite.get('file', '')).replace('\t', ' ')
                            print(f"{src}\t{title}\t{msg}")
            walk_suites(suite.get('suites', []))

    walk_suites(d.get('suites', []))
except Exception as e:
    print(f"PARSE_ERROR: {filepath}: {e}", file=sys.stderr)
PYEOF
}

# ── Test runners ─────────────────────────────────────────────────────────────

run_unit_tests() {
  LAST_FAIL_COUNT=0
  local all_failures=""
  local total_fails=0
  local pids=()
  local pkgs=(api-gateway shared plugins connectors webapp)

  # Run all 5 suites in parallel
  for pkg in "${pkgs[@]}"; do
    local json_file="$REPORT_DIR/vitest-${pkg}.json"
    log "  Starting $pkg unit tests (parallel)..."
    (
      cd "$PROJECT_ROOT"
      pnpm --filter "$pkg" test -- --reporter=json --outputFile="$json_file" >/dev/null 2>&1
    ) &
    pids+=($!)
  done

  # Wait for all to finish
  for pid in "${pids[@]}"; do
    wait "$pid" 2>/dev/null || true
  done
  log "  All unit test suites finished"

  # Parse all JSON files in a single Python call
  local json_files=()
  for pkg in "${pkgs[@]}"; do
    local json_file="$REPORT_DIR/vitest-${pkg}.json"
    if [ -f "$json_file" ]; then
      json_files+=("$json_file")
    fi
  done

  if [ ${#json_files[@]} -gt 0 ]; then
    all_failures=$(parse_vitest_json "${json_files[@]}" 2>>"$LOG_FILE")
  fi

  if [ -n "$all_failures" ]; then
    total_fails=$(echo "$all_failures" | wc -l)
    # Log per-package summary
    for pkg in "${pkgs[@]}"; do
      local pkg_fails
      pkg_fails=$(echo "$all_failures" | grep -c "$pkg" 2>/dev/null || true)
      pkg_fails=${pkg_fails:-0}
      if [ "$pkg_fails" -gt 0 ]; then
        log "  $pkg: $pkg_fails failures"
      else
        log "  $pkg: CLEAN"
      fi
    done
  else
    for pkg in "${pkgs[@]}"; do
      log "  $pkg: CLEAN"
    done
  fi

  echo "$all_failures" > "$REPORT_DIR/unit-failures.txt"
  LAST_FAIL_COUNT=$total_fails
}

run_api_e2e() {
  LAST_FAIL_COUNT=0
  ensure_server || { LAST_FAIL_COUNT=99; return; }
  log "  Running API E2E coverage tests..."

  local json_file="$REPORT_DIR/playwright-api.json"

  # Use PLAYWRIGHT_JSON_OUTPUT_NAME to write JSON to file (avoids stdout mixing)
  PLAYWRIGHT_JSON_OUTPUT_NAME="$json_file" \
    npx playwright test --project=coverage --reporter=json >/dev/null 2>&1 || true

  local failures=""
  if [ -f "$json_file" ]; then
    failures=$(parse_playwright_json "$json_file" 2>>"$LOG_FILE")
  fi

  echo "$failures" > "$REPORT_DIR/api-e2e-failures.txt"

  if [ -n "$failures" ]; then
    LAST_FAIL_COUNT=$(echo "$failures" | wc -l)
  fi
}

run_webapp_e2e() {
  LAST_FAIL_COUNT=0
  log "  Running webapp E2E tests..."

  local json_file="$REPORT_DIR/playwright-webapp.json"

  # Run directly from webapp dir (pnpm -- passthrough breaks --reporter flag)
  (cd "$PROJECT_ROOT/apps/webapp" && \
    PLAYWRIGHT_JSON_OUTPUT_NAME="$json_file" \
    npx playwright test --reporter=json) >/dev/null 2>&1 || true

  local failures=""
  if [ -f "$json_file" ]; then
    failures=$(parse_playwright_json "$json_file" 2>>"$LOG_FILE")
  fi

  echo "$failures" > "$REPORT_DIR/webapp-e2e-failures.txt"

  if [ -n "$failures" ]; then
    LAST_FAIL_COUNT=$(echo "$failures" | wc -l)
  fi
}

run_soak() {
  LAST_FAIL_COUNT=0
  ensure_server || { LAST_FAIL_COUNT=99; return; }
  log "  Running soak test..."

  if [ ! -f "$SOAK_HARNESS" ]; then
    log "  Soak harness not found at $SOAK_HARNESS — skipping"
    return
  fi

  local output
  output=$(bash "$SOAK_HARNESS" 2>&1 || true)
  echo "$output" > "$REPORT_DIR/soak-output.txt"

  local error_count=0

  # Check weakness verifications
  for w in W1 W2 W3 W4; do
    if echo "$output" | grep -q "$w FAIL"; then
      error_count=$((error_count + 1))
    fi
  done

  # Check for HTTP errors (non-2xx) — exclude W-test lines which mention status codes in descriptions
  local http_errors
  http_errors=$(echo "$output" | grep -vE 'PASS|W[0-9]' | grep -cP ': [45]\d{2} ' 2>/dev/null || true)
  http_errors=${http_errors:-0}
  error_count=$((error_count + http_errors))

  if [ "$error_count" -gt 0 ]; then
    echo "$output" | grep -vE 'PASS' | grep -E 'FAIL|: [45][0-9]{2} ' | head -20 > "$REPORT_DIR/soak-failures.txt"
  else
    : > "$REPORT_DIR/soak-failures.txt"
  fi

  LAST_FAIL_COUNT=$error_count
}

# ── Claude invocation ────────────────────────────────────────────────────────

call_claude() {
  local phase="$1"
  local failures="$2"
  local iteration="$3"

  check_budget || return 1

  log "  Calling claude ($MODEL) to fix $phase failures..."

  # Build prompt with quoted heredoc (no variable expansion inside)
  local prompt
  prompt="You are an autonomous code fixer for the ClearCompliance project.

## Project
- Monorepo at $PROJECT_ROOT
- apps/api-gateway (Fastify + Prisma), apps/webapp (React + Vite)
- packages/shared, packages/plugins, packages/connectors
- TypeScript, pnpm workspace

## Test Failures ($phase — iteration $iteration)

Each line is tab-delimited: FILE<tab>TEST_NAME<tab>ERROR_MESSAGE

$failures

## Rules
1. Fix ONLY source code. NEVER modify test files (*.test.ts, *.spec.ts)
2. Read the failing test to understand what it expects, then fix the source
3. Make minimal, targeted fixes — don't refactor unrelated code
4. If fixing packages/shared, run: pnpm exec tsc -b packages/shared
5. After making changes, verify by reading the modified files

Fix all failures listed above."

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
  SPENT=$(add_cost "$SPENT" "$cost")
  log "  Claude cost: \$$(printf '%.2f' "$cost") (total: \$$SPENT)"

  # Save claude response for audit
  local response_text
  response_text=$(echo "$result" | jq -r '.result // "no response"' 2>/dev/null | head -50 || echo "")
  echo "$response_text" > "$REPORT_DIR/claude-${phase}-${iteration}.txt"

  # Commit any source file changes (exclude test files)
  local changed
  changed=$( (git -C "$PROJECT_ROOT" diff --name-only; git -C "$PROJECT_ROOT" diff --cached --name-only) 2>/dev/null \
    | sort -u | grep -v '\.test\.' | grep -v '\.spec\.' || echo "")
  if [ -n "$changed" ]; then
    # Map phase name to valid commitlint scope
    local scope
    case $phase in
      unit|api_e2e|soak) scope="api" ;;
      webapp_e2e)        scope="webapp" ;;
      *)                 scope="api" ;;
    esac
    echo "$changed" | xargs -I{} git -C "$PROJECT_ROOT" add "{}" 2>/dev/null
    git -C "$PROJECT_ROOT" commit -m "$(cat <<EOF
fix($scope): auto-fix agent $phase iteration $iteration

Co-Authored-By: Claude Code Auto-Fix Agent <noreply@anthropic.com>
EOF
)" 2>/dev/null || true
    log "  Committed fixes: $(echo "$changed" | wc -l | tr -d ' ') files"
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

    # Run the appropriate tests (sets LAST_FAIL_COUNT)
    case $phase_name in
      unit)       run_unit_tests  ;;
      api_e2e)    run_api_e2e     ;;
      webapp_e2e) run_webapp_e2e  ;;
      soak)       run_soak        ;;
    esac
    local fail_count=$LAST_FAIL_COUNT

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

    # Read failure details from the appropriate file
    local failure_file
    case $phase_name in
      unit)       failure_file="$REPORT_DIR/unit-failures.txt" ;;
      api_e2e)    failure_file="$REPORT_DIR/api-e2e-failures.txt" ;;
      webapp_e2e) failure_file="$REPORT_DIR/webapp-e2e-failures.txt" ;;
      soak)       failure_file="$REPORT_DIR/soak-failures.txt" ;;
    esac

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

    # Smart rebuild: only rebuild shared if shared files were changed
    local shared_changed
    shared_changed=$(git -C "$PROJECT_ROOT" diff --name-only HEAD~1 2>/dev/null | grep 'packages/shared' || echo "")
    if [ -n "$shared_changed" ]; then
      log "  Rebuilding shared package (shared files changed)..."
      (cd "$PROJECT_ROOT" && pnpm exec tsc -b packages/shared 2>/dev/null || true)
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
  AUTO-FIX AGENT REPORT (v2)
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

  log "Auto-Fix Agent v2 starting — $RUN_ID"
  log "Model: $MODEL | Budget: \$$TOTAL_BUDGET | Max iter: $MAX_ITERATIONS"
  log "Phases: $PHASES"
  log "Project: $PROJECT_ROOT"
  log ""

  trap cleanup EXIT

  # Seed demo data if needed for E2E phases
  if echo ",$PHASES," | grep -qE ',api_e2e,|,soak,'; then
    log "Ensuring demo data is seeded..."
    if ! curl -s --connect-timeout 2 --max-time 5 http://localhost:3000/v1/accounts \
      -H 'X-Organisation-Id: demo_org_clearcompliance_v1' \
      -H 'X-User-Id: demo_user_admin' 2>/dev/null | grep -q '"accounts":\[{'; then
      (cd "$PROJECT_ROOT" && pnpm demo:seed > "$REPORT_DIR/seed.log" 2>&1 || true)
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
