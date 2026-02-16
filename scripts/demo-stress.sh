#!/usr/bin/env bash
#
# ClearCompliance Stress Testing Harness
#
# Runs authenticated stress tests against a running API server to verify
# idempotency, evidence determinism, concurrency, and rate limiting.
#
# Usage:
#   ./scripts/demo-stress.sh all              # Run all stress tests
#   ./scripts/demo-stress.sh idempotency      # Concurrent + serial idempotency
#   ./scripts/demo-stress.sh evidence         # Evidence hash determinism
#   ./scripts/demo-stress.sh concurrent       # Concurrent reads + writes
#   ./scripts/demo-stress.sh ratelimit        # Rate limit saturation
#
# Prerequisites:
#   - API server running on localhost:3000
#   - Demo data seeded (pnpm demo:seed)
#

set -e

# Configuration
API_URL="${API_URL:-http://localhost:3000}"
RESULTS_FILE="./stress-results.json"
DEMO_ORG_ID="demo_org_clearcompliance_v1"
DEMO_USER_ID="demo_user_admin"
DEMO_EMAIL="admin@demo.clearcompliance.local"
DEMO_PASSWORD="demo123"
OPEN_PERIOD_ID="demo_period_2026_q1"
LOCKED_PERIOD_ID="demo_period_2025_q4"
OPERATING_ACCOUNT_ID="demo_acc_operating"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m'

# Results tracking
TESTS_RUN=0
TESTS_PASSED=0
TESTS_FAILED=0
RESULTS_JSON="[]"

# Auth state
AUTH_MODE=""
AUTH_CURL_ARGS=()

# Latency collection
LATENCY_DIR=""

log_info() { echo -e "${BLUE}[INFO]${NC} $1"; }
log_pass() { echo -e "${GREEN}[PASS]${NC} $1"; TESTS_PASSED=$((TESTS_PASSED + 1)); }
log_fail() { echo -e "${RED}[FAIL]${NC} $1"; TESTS_FAILED=$((TESTS_FAILED + 1)); }
log_warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }

add_result() {
    local name="$1" passed="$2" duration="$3" details="$4"
    local p50="${5:-0}" p95="${6:-0}" p99="${7:-0}"

    RESULTS_JSON=$(echo "$RESULTS_JSON" | jq \
        --arg n "$name" --argjson p "$passed" --arg d "$duration" --arg det "$details" \
        --arg p50 "$p50" --arg p95 "$p95" --arg p99 "$p99" \
        '. + [{
            "name": $n, "passed": $p, "duration_ms": ($d | tonumber), "details": $det,
            "latency": { "p50_ms": ($p50 | tonumber), "p95_ms": ($p95 | tonumber), "p99_ms": ($p99 | tonumber) }
        }]')
}

# Compute percentiles from a file of numeric values (one per line)
compute_percentile() {
    local file="$1" pct="$2"
    local count
    count=$(wc -l < "$file")
    if [ "$count" -eq 0 ]; then echo "0"; return; fi
    local idx=$(awk "BEGIN { printf \"%d\", ($pct / 100.0 * $count) + 0.5 }")
    [ "$idx" -lt 1 ] && idx=1
    [ "$idx" -gt "$count" ] && idx="$count"
    sort -n "$file" | sed -n "${idx}p"
}

check_server() {
    log_info "Checking API server at $API_URL..."
    if ! curl -s "$API_URL/health" > /dev/null 2>&1; then
        echo -e "${RED}Error: API server not responding at $API_URL${NC}"
        echo "Start the server with: pnpm dev"
        exit 1
    fi
    log_info "Server is running"
    echo ""
}

# Authenticate: try JWT login, fall back to X-header dev mode
authenticate() {
    log_info "Authenticating..."

    # Try JWT login
    local login_response
    login_response=$(curl -s -w "\n%{http_code}" -X POST "$API_URL/v1/auth/login" \
        -H "Content-Type: application/json" \
        -d "{\"email\":\"$DEMO_EMAIL\",\"password\":\"$DEMO_PASSWORD\"}" 2>/dev/null || true)

    local http_code
    http_code=$(echo "$login_response" | tail -1)
    local body
    body=$(echo "$login_response" | sed '$d')

    if [ "$http_code" = "200" ]; then
        local token
        token=$(echo "$body" | jq -r '.tokens.accessToken // empty' 2>/dev/null)
        if [ -n "$token" ]; then
            AUTH_MODE="jwt"
            AUTH_CURL_ARGS=(-H "Authorization: Bearer $token" -H "Content-Type: application/json")
            log_info "Authenticated via JWT (admin@demo)"
            return
        fi
    fi

    # Fall back to X-header dev mode
    AUTH_MODE="headers"
    AUTH_CURL_ARGS=(
        -H "X-Organisation-Id: $DEMO_ORG_ID"
        -H "X-User-Id: $DEMO_USER_ID"
        -H "Content-Type: application/json"
    )
    log_warn "JWT login failed (code=$http_code), using X-header fallback (dev mode)"
}

# ─────────────────────────────────────────────────────────────────────────────
# Test: Concurrent Idempotency
# ─────────────────────────────────────────────────────────────────────────────
test_idempotency_concurrent() {
    log_info "=== Concurrent Idempotency Test ==="
    TESTS_RUN=$((TESTS_RUN + 1))

    local start_time latency_file temp_dir count_201 count_200
    start_time=$(date +%s%3N)
    temp_dir=$(mktemp -d)
    latency_file="$LATENCY_DIR/idempotency-concurrent.txt"
    : > "$latency_file"

    local idem_key="stress-idem-concurrent-$(date +%s)-$$"
    local concurrent=20

    log_info "Sending $concurrent concurrent requests with same idempotency key..."

    for i in $(seq 1 $concurrent); do
        (
            local resp
            resp=$(curl -s -w "\n%{http_code}\n%{time_total}" \
                -X POST "$API_URL/v1/ledger/entries" \
                "${AUTH_CURL_ARGS[@]}" \
                -H "Idempotency-Key: $idem_key" \
                -d "{
                    \"accountId\": \"$OPERATING_ACCOUNT_ID\",
                    \"periodId\": \"$OPEN_PERIOD_ID\",
                    \"entryType\": \"FUNDING_ALLOCATED\",
                    \"amountCents\": 10000,
                    \"description\": \"Stress concurrent idem #$i\"
                }" 2>/dev/null)

            local code time_s
            code=$(echo "$resp" | tail -1 | head -1)
            # time_total is the last line
            time_s=$(echo "$resp" | tail -1)
            code=$(echo "$resp" | tail -2 | head -1)

            echo "$code" >> "$temp_dir/codes.txt"
            # Convert seconds to ms
            awk "BEGIN { printf \"%.0f\n\", $time_s * 1000 }" >> "$latency_file" 2>/dev/null || true
        ) &
    done
    wait

    local end_time duration
    end_time=$(date +%s%3N)
    duration=$((end_time - start_time))

    count_201=$(grep -c "201" "$temp_dir/codes.txt" 2>/dev/null || true)
    count_200=$(grep -c "200" "$temp_dir/codes.txt" 2>/dev/null || true)
    local total_ok=$((count_201 + count_200))
    rm -rf "$temp_dir"

    local p50 p95 p99
    p50=$(compute_percentile "$latency_file" 50)
    p95=$(compute_percentile "$latency_file" 95)
    p99=$(compute_percentile "$latency_file" 99)

    # Expect exactly 1 creation (201) and the rest cached (200)
    if [ "$total_ok" -ge "$concurrent" ] && [ "$count_201" -le 1 ]; then
        log_pass "Concurrent idempotency: ${count_201} created, ${count_200} cached (${duration}ms) [p50=${p50}ms p95=${p95}ms p99=${p99}ms]"
        add_result "idempotency-concurrent" true "$duration" "${count_201} created, ${count_200} cached" "$p50" "$p95" "$p99"
    else
        log_fail "Concurrent idempotency: ${count_201} created (expected <=1), ${count_200} cached, total_ok=$total_ok"
        add_result "idempotency-concurrent" false "$duration" "Expected <=1 creation, got $count_201" "$p50" "$p95" "$p99"
    fi
    echo ""
}

# ─────────────────────────────────────────────────────────────────────────────
# Test: Serial Idempotency Replay
# ─────────────────────────────────────────────────────────────────────────────
test_idempotency_serial() {
    log_info "=== Serial Idempotency Replay Test ==="
    TESTS_RUN=$((TESTS_RUN + 1))

    local start_time latency_file
    start_time=$(date +%s%3N)
    latency_file="$LATENCY_DIR/idempotency-serial.txt"
    : > "$latency_file"

    local idem_key="stress-idem-serial-$(date +%s)-$$"
    local iterations=10
    local first_code="" replay_ok=0

    for i in $(seq 1 $iterations); do
        local resp code time_s
        resp=$(curl -s -w "\n%{http_code}\n%{time_total}" \
            -X POST "$API_URL/v1/ledger/entries" \
            "${AUTH_CURL_ARGS[@]}" \
            -H "Idempotency-Key: $idem_key" \
            -d "{
                \"accountId\": \"$OPERATING_ACCOUNT_ID\",
                \"periodId\": \"$OPEN_PERIOD_ID\",
                \"entryType\": \"FUNDING_ALLOCATED\",
                \"amountCents\": 20000,
                \"description\": \"Stress serial idem\"
            }" 2>/dev/null)

        time_s=$(echo "$resp" | tail -1)
        code=$(echo "$resp" | tail -2 | head -1)
        awk "BEGIN { printf \"%.0f\n\", $time_s * 1000 }" >> "$latency_file" 2>/dev/null || true

        if [ -z "$first_code" ]; then
            first_code="$code"
        elif [ "$code" = "200" ]; then
            replay_ok=$((replay_ok + 1))
        fi
    done

    local end_time duration
    end_time=$(date +%s%3N)
    duration=$((end_time - start_time))

    local p50 p95 p99
    p50=$(compute_percentile "$latency_file" 50)
    p95=$(compute_percentile "$latency_file" 95)
    p99=$(compute_percentile "$latency_file" 99)

    local expected_replays=$((iterations - 1))
    if [ "$first_code" = "201" ] && [ "$replay_ok" -eq "$expected_replays" ]; then
        log_pass "Serial idempotency: 1 created + $replay_ok replays (${duration}ms) [p50=${p50}ms p95=${p95}ms]"
        add_result "idempotency-serial" true "$duration" "First 201, $replay_ok replays 200" "$p50" "$p95" "$p99"
    else
        log_fail "Serial idempotency: first=$first_code, replays=$replay_ok/$expected_replays"
        add_result "idempotency-serial" false "$duration" "first=$first_code, replays=$replay_ok/$expected_replays" "$p50" "$p95" "$p99"
    fi
    echo ""
}

# ─────────────────────────────────────────────────────────────────────────────
# Test: Evidence Determinism
# ─────────────────────────────────────────────────────────────────────────────
test_evidence() {
    log_info "=== Evidence Determinism Test ==="
    TESTS_RUN=$((TESTS_RUN + 1))

    local start_time latency_file
    start_time=$(date +%s%3N)
    latency_file="$LATENCY_DIR/evidence.txt"
    : > "$latency_file"

    local iterations=10
    local hashes_file
    hashes_file=$(mktemp)
    local success_count=0

    log_info "Generating evidence packs $iterations times for $LOCKED_PERIOD_ID..."

    for i in $(seq 1 $iterations); do
        local resp code time_s body hash
        resp=$(curl -s -w "\n%{http_code}\n%{time_total}" \
            "$API_URL/v1/periods/$LOCKED_PERIOD_ID/evidence" \
            "${AUTH_CURL_ARGS[@]}" 2>/dev/null)

        time_s=$(echo "$resp" | tail -1)
        code=$(echo "$resp" | tail -2 | head -1)
        body=$(echo "$resp" | sed -n '1,/^[0-9]\{3\}$/{ /^[0-9]\{3\}$/!p }')
        awk "BEGIN { printf \"%.0f\n\", $time_s * 1000 }" >> "$latency_file" 2>/dev/null || true

        if [ "$code" = "200" ]; then
            hash=$(echo "$body" | jq -r '.files["ledger_snapshot.json"].rootHash // empty' 2>/dev/null)
            if [ -n "$hash" ]; then
                echo "$hash" >> "$hashes_file"
                success_count=$((success_count + 1))
            fi
        fi
        echo -n "."
    done
    echo ""

    local end_time duration
    end_time=$(date +%s%3N)
    duration=$((end_time - start_time))

    local p50 p95 p99
    p50=$(compute_percentile "$latency_file" 50)
    p95=$(compute_percentile "$latency_file" 95)
    p99=$(compute_percentile "$latency_file" 99)

    local unique_hashes
    unique_hashes=$(sort -u "$hashes_file" | wc -l)
    rm -f "$hashes_file"

    if [ "$success_count" -eq "$iterations" ] && [ "$unique_hashes" -eq 1 ]; then
        log_pass "Evidence determinism: $iterations packs, 1 unique rootHash (${duration}ms) [p50=${p50}ms p95=${p95}ms]"
        add_result "evidence-determinism" true "$duration" "$iterations packs, all hashes match" "$p50" "$p95" "$p99"
    elif [ "$success_count" -eq 0 ]; then
        log_fail "Evidence determinism: no successful responses (period may not be LOCKED or evidence key missing)"
        add_result "evidence-determinism" false "$duration" "0/$iterations succeeded" "0" "0" "0"
    else
        log_fail "Evidence determinism: $unique_hashes unique hashes from $success_count/$iterations packs"
        add_result "evidence-determinism" false "$duration" "$unique_hashes unique hashes" "$p50" "$p95" "$p99"
    fi
    echo ""
}

# ─────────────────────────────────────────────────────────────────────────────
# Test: Concurrent Reads
# ─────────────────────────────────────────────────────────────────────────────
test_concurrent_reads() {
    log_info "=== Concurrent Reads Test ==="
    TESTS_RUN=$((TESTS_RUN + 1))

    local start_time latency_file temp_file
    start_time=$(date +%s%3N)
    latency_file="$LATENCY_DIR/concurrent-reads.txt"
    temp_file=$(mktemp)
    : > "$latency_file"

    local read_requests=50

    log_info "Sending $read_requests concurrent GET /v1/periods..."

    for i in $(seq 1 $read_requests); do
        (
            local resp code time_s
            resp=$(curl -s -w "\n%{http_code}\n%{time_total}" \
                "$API_URL/v1/periods" \
                "${AUTH_CURL_ARGS[@]}" 2>/dev/null)

            time_s=$(echo "$resp" | tail -1)
            code=$(echo "$resp" | tail -2 | head -1)
            echo "$code" >> "$temp_file"
            awk "BEGIN { printf \"%.0f\n\", $time_s * 1000 }" >> "$latency_file" 2>/dev/null || true
        ) &
    done
    wait

    local end_time duration
    end_time=$(date +%s%3N)
    duration=$((end_time - start_time))

    local success_count rate_limited
    success_count=$(grep -c "200" "$temp_file" 2>/dev/null || true)
    rate_limited=$(grep -c "429" "$temp_file" 2>/dev/null || true)
    rm -f "$temp_file"

    local p50 p95 p99
    p50=$(compute_percentile "$latency_file" 50)
    p95=$(compute_percentile "$latency_file" 95)
    p99=$(compute_percentile "$latency_file" 99)

    local threshold=$((read_requests * 9 / 10))
    if [ "$success_count" -ge "$threshold" ]; then
        log_pass "Concurrent reads: $success_count/$read_requests OK, $rate_limited rate-limited (${duration}ms) [p50=${p50}ms p95=${p95}ms p99=${p99}ms]"
        add_result "concurrent-reads" true "$duration" "$success_count OK, $rate_limited rate-limited" "$p50" "$p95" "$p99"
    else
        log_fail "Concurrent reads: only $success_count/$read_requests succeeded"
        add_result "concurrent-reads" false "$duration" "Only $success_count/$read_requests OK" "$p50" "$p95" "$p99"
    fi
    echo ""
}

# ─────────────────────────────────────────────────────────────────────────────
# Test: Concurrent Writes
# ─────────────────────────────────────────────────────────────────────────────
test_concurrent_writes() {
    log_info "=== Concurrent Writes Test ==="
    TESTS_RUN=$((TESTS_RUN + 1))

    local start_time latency_file temp_dir
    start_time=$(date +%s%3N)
    latency_file="$LATENCY_DIR/concurrent-writes.txt"
    temp_dir=$(mktemp -d)
    : > "$latency_file"

    local write_count=20
    local base_key="stress-write-$(date +%s)-$$"

    log_info "Sending $write_count concurrent ledger entries (unique keys)..."

    for i in $(seq 1 $write_count); do
        (
            local resp code time_s
            resp=$(curl -s -w "\n%{http_code}\n%{time_total}" \
                -X POST "$API_URL/v1/ledger/entries" \
                "${AUTH_CURL_ARGS[@]}" \
                -H "Idempotency-Key: ${base_key}-${i}" \
                -d "{
                    \"accountId\": \"$OPERATING_ACCOUNT_ID\",
                    \"periodId\": \"$OPEN_PERIOD_ID\",
                    \"entryType\": \"FUNDING_ALLOCATED\",
                    \"amountCents\": $((10000 + i * 100)),
                    \"description\": \"Stress concurrent write #$i\"
                }" 2>/dev/null)

            time_s=$(echo "$resp" | tail -1)
            code=$(echo "$resp" | tail -2 | head -1)
            echo "$code" >> "$temp_dir/codes.txt"
            awk "BEGIN { printf \"%.0f\n\", $time_s * 1000 }" >> "$latency_file" 2>/dev/null || true
        ) &
    done
    wait

    local end_time duration
    end_time=$(date +%s%3N)
    duration=$((end_time - start_time))

    local created
    created=$(grep -c "201" "$temp_dir/codes.txt" 2>/dev/null || true)
    rm -rf "$temp_dir"

    local p50 p95 p99
    p50=$(compute_percentile "$latency_file" 50)
    p95=$(compute_percentile "$latency_file" 95)
    p99=$(compute_percentile "$latency_file" 99)

    if [ "$created" -eq "$write_count" ]; then
        log_pass "Concurrent writes: $created/$write_count created (${duration}ms) [p50=${p50}ms p95=${p95}ms p99=${p99}ms]"
        add_result "concurrent-writes" true "$duration" "All $write_count entries created" "$p50" "$p95" "$p99"
    else
        log_fail "Concurrent writes: only $created/$write_count created"
        add_result "concurrent-writes" false "$duration" "Only $created/$write_count created" "$p50" "$p95" "$p99"
    fi
    echo ""
}

# ─────────────────────────────────────────────────────────────────────────────
# Test: Rate Limit Saturation
# ─────────────────────────────────────────────────────────────────────────────
test_rate_limit() {
    log_info "=== Rate Limit Saturation Test ==="
    TESTS_RUN=$((TESTS_RUN + 1))

    local start_time latency_file temp_file
    start_time=$(date +%s%3N)
    latency_file="$LATENCY_DIR/ratelimit.txt"
    temp_file=$(mktemp)
    : > "$latency_file"

    local request_count=30

    log_info "Sending $request_count rapid auth login attempts (auth tier: 20/min)..."

    for i in $(seq 1 $request_count); do
        local resp code time_s
        resp=$(curl -s -w "\n%{http_code}\n%{time_total}" \
            -X POST "$API_URL/v1/auth/login" \
            -H "Content-Type: application/json" \
            -d '{"email":"ratelimit-test@example.com","password":"wrong"}' 2>/dev/null)

        time_s=$(echo "$resp" | tail -1)
        code=$(echo "$resp" | tail -2 | head -1)
        echo "$code" >> "$temp_file"
        awk "BEGIN { printf \"%.0f\n\", $time_s * 1000 }" >> "$latency_file" 2>/dev/null || true
    done

    local end_time duration
    end_time=$(date +%s%3N)
    duration=$((end_time - start_time))

    local rate_limited auth_rejected
    rate_limited=$(grep -c "429" "$temp_file" 2>/dev/null || true)
    auth_rejected=$(grep -c "401" "$temp_file" 2>/dev/null || true)
    rm -f "$temp_file"

    local p50 p95 p99
    p50=$(compute_percentile "$latency_file" 50)
    p95=$(compute_percentile "$latency_file" 95)
    p99=$(compute_percentile "$latency_file" 99)

    if [ "$rate_limited" -ge 5 ]; then
        log_pass "Rate limit: $rate_limited/$request_count rate-limited, $auth_rejected rejected (${duration}ms) [p50=${p50}ms p95=${p95}ms]"
        add_result "rate-limit-saturation" true "$duration" "$rate_limited rate-limited, $auth_rejected rejected" "$p50" "$p95" "$p99"
    else
        log_fail "Rate limit: only $rate_limited/$request_count rate-limited (expected >=5 from 30 against 20/min)"
        add_result "rate-limit-saturation" false "$duration" "Only $rate_limited rate-limited" "$p50" "$p95" "$p99"
    fi
    echo ""
}

# ─────────────────────────────────────────────────────────────────────────────
# Results and Summary
# ─────────────────────────────────────────────────────────────────────────────

write_results() {
    local timestamp
    timestamp=$(date -u +"%Y-%m-%dT%H:%M:%SZ")

    jq -n \
        --arg ts "$timestamp" \
        --argjson run "$TESTS_RUN" \
        --argjson pass "$TESTS_PASSED" \
        --argjson fail "$TESTS_FAILED" \
        --arg auth "$AUTH_MODE" \
        --argjson results "$RESULTS_JSON" \
        '{
            timestamp: $ts,
            authMode: $auth,
            testsRun: $run,
            passed: $pass,
            failed: $fail,
            results: $results
        }' > "$RESULTS_FILE"

    log_info "Results written to $RESULTS_FILE"
}

print_summary() {
    echo ""
    echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
    echo -e "${BLUE}                    Stress Test Summary${NC}"
    echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
    echo ""
    echo -e "  Auth Mode:    $AUTH_MODE"
    echo -e "  Tests Run:    $TESTS_RUN"
    echo -e "  ${GREEN}Passed:${NC}       $TESTS_PASSED"
    echo -e "  ${RED}Failed:${NC}       $TESTS_FAILED"
    echo ""

    # Print latency summary
    echo -e "  ${CYAN}Latency Percentiles:${NC}"
    for f in "$LATENCY_DIR"/*.txt; do
        [ -f "$f" ] || continue
        local name count p50 p95 p99
        name=$(basename "$f" .txt)
        count=$(wc -l < "$f")
        if [ "$count" -gt 0 ]; then
            p50=$(compute_percentile "$f" 50)
            p95=$(compute_percentile "$f" 95)
            p99=$(compute_percentile "$f" 99)
            printf "    %-25s p50=%4sms  p95=%4sms  p99=%4sms  (n=%s)\n" "$name" "$p50" "$p95" "$p99" "$count"
        fi
    done
    echo ""

    if [ $TESTS_FAILED -eq 0 ]; then
        echo -e "${GREEN}All stress tests passed!${NC}"
    else
        echo -e "${YELLOW}Some tests failed. Check $RESULTS_FILE for details.${NC}"
    fi
    echo ""
}

# Main
main() {
    local test_type="${1:-all}"

    echo ""
    echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
    echo -e "${BLUE}         ClearCompliance Stress Testing Harness${NC}"
    echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
    echo ""

    # Set up latency dir
    LATENCY_DIR=$(mktemp -d)
    trap 'rm -rf "$LATENCY_DIR"' EXIT

    check_server
    authenticate
    echo ""

    case "$test_type" in
        idempotency)
            test_idempotency_concurrent
            test_idempotency_serial
            ;;
        evidence)
            test_evidence
            ;;
        concurrent)
            test_concurrent_reads
            test_concurrent_writes
            ;;
        ratelimit)
            test_rate_limit
            ;;
        all)
            test_idempotency_concurrent
            test_idempotency_serial
            test_evidence
            test_concurrent_reads
            test_concurrent_writes
            test_rate_limit
            ;;
        *)
            echo "Usage: $0 {all|idempotency|evidence|concurrent|ratelimit}"
            exit 1
            ;;
    esac

    write_results
    print_summary

    # Exit with failure if any tests failed
    [ $TESTS_FAILED -eq 0 ]
}

main "$@"
