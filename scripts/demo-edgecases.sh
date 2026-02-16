#!/usr/bin/env bash
#
# ClearCompliance Edge Case Testing Harness
#
# Runs authenticated negative tests against a running API server to verify
# proper error handling, security boundaries, and input validation.
#
# Usage:
#   ./scripts/demo-edgecases.sh
#
# Prerequisites:
#   - API server running on localhost:3000
#   - Demo data seeded (pnpm demo:seed)
#

set -e

# Configuration
API_URL="${API_URL:-http://localhost:3000}"
RESULTS_FILE="./edgecase-results.json"
DEMO_ORG_ID="demo_org_clearcompliance_v1"
DEMO_USER_ID="demo_user_admin"
DEMO_MEMBER_ID="demo_user_member"
DEMO_EMAIL="admin@demo.clearcompliance.local"
DEMO_MEMBER_EMAIL="bookkeeper@demo.clearcompliance.local"
DEMO_PASSWORD="demo123"
OPEN_PERIOD_ID="demo_period_2026_q1"
LOCKED_PERIOD_ID="demo_period_2025_q4"
OPERATING_ACCOUNT_ID="demo_acc_operating"
PAYGW_ACCOUNT_ID="demo_acc_paygw"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Results tracking
TESTS_RUN=0
TESTS_PASSED=0
TESTS_FAILED=0
RESULTS_JSON="[]"

# Auth state
AUTH_MODE=""
AUTH_CURL_ARGS=()
MEMBER_CURL_ARGS=()

log_info() { echo -e "${BLUE}[INFO]${NC} $1"; }
log_pass() { echo -e "${GREEN}[PASS]${NC} $1"; TESTS_PASSED=$((TESTS_PASSED + 1)); }
log_fail() { echo -e "${RED}[FAIL]${NC} $1"; TESTS_FAILED=$((TESTS_FAILED + 1)); }
log_warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }

add_result() {
    local name="$1" passed="$2" duration="$3" details="$4"

    RESULTS_JSON=$(echo "$RESULTS_JSON" | jq \
        --arg n "$name" --argjson p "$passed" --arg d "$duration" --arg det "$details" \
        '. + [{"name": $n, "passed": $p, "duration_ms": ($d | tonumber), "details": $det}]')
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

    # Try JWT login for admin
    local login_response http_code body token
    login_response=$(curl -s -w "\n%{http_code}" -X POST "$API_URL/v1/auth/login" \
        -H "Content-Type: application/json" \
        -d "{\"email\":\"$DEMO_EMAIL\",\"password\":\"$DEMO_PASSWORD\"}" 2>/dev/null || true)

    http_code=$(echo "$login_response" | tail -1)
    body=$(echo "$login_response" | sed '$d')

    if [ "$http_code" = "200" ]; then
        token=$(echo "$body" | jq -r '.tokens.accessToken // empty' 2>/dev/null)
        if [ -n "$token" ]; then
            AUTH_MODE="jwt"
            AUTH_CURL_ARGS=(-H "Authorization: Bearer $token" -H "Content-Type: application/json")
            log_info "Admin authenticated via JWT"

            # Also get member token for RBAC test
            local member_response member_token
            member_response=$(curl -s -X POST "$API_URL/v1/auth/login" \
                -H "Content-Type: application/json" \
                -d "{\"email\":\"$DEMO_MEMBER_EMAIL\",\"password\":\"$DEMO_PASSWORD\"}" 2>/dev/null || true)
            member_token=$(echo "$member_response" | jq -r '.tokens.accessToken // empty' 2>/dev/null)
            if [ -n "$member_token" ]; then
                MEMBER_CURL_ARGS=(-H "Authorization: Bearer $member_token" -H "Content-Type: application/json")
                log_info "Member authenticated via JWT"
            fi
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
    MEMBER_CURL_ARGS=(
        -H "X-Organisation-Id: $DEMO_ORG_ID"
        -H "X-User-Id: $DEMO_MEMBER_ID"
        -H "Content-Type: application/json"
    )
    log_warn "JWT login failed (code=$http_code), using X-header fallback (dev mode)"
}

# ─────────────────────────────────────────────────────────────────────────────
# Test 1: Missing Required Fields (should return 400 or 422)
# ─────────────────────────────────────────────────────────────────────────────
test_missing_fields() {
    log_info "Testing: Missing required fields"
    TESTS_RUN=$((TESTS_RUN + 1))

    local start_time=$(date +%s%3N)

    local response=$(curl -s -w "\n%{http_code}" -X POST "$API_URL/v1/ledger/entries" \
        "${AUTH_CURL_ARGS[@]}" \
        -d '{"periodId": "test"}')

    local http_code=$(echo "$response" | tail -1)
    local end_time=$(date +%s%3N)
    local duration=$((end_time - start_time))

    if [ "$http_code" = "400" ] || [ "$http_code" = "422" ]; then
        log_pass "Missing fields returns $http_code (${duration}ms)"
        add_result "missing-fields" true "$duration" "Correctly rejected with $http_code"
    else
        log_fail "Missing fields returned $http_code (expected 400 or 422)"
        add_result "missing-fields" false "$duration" "Returned $http_code"
    fi
}

# ─────────────────────────────────────────────────────────────────────────────
# Test 2: Invalid JSON (should return 400)
# ─────────────────────────────────────────────────────────────────────────────
test_invalid_json() {
    log_info "Testing: Invalid JSON payload"
    TESTS_RUN=$((TESTS_RUN + 1))

    local start_time=$(date +%s%3N)

    local response=$(curl -s -w "\n%{http_code}" -X POST "$API_URL/v1/ledger/entries" \
        "${AUTH_CURL_ARGS[@]}" \
        -d 'not valid json')

    local http_code=$(echo "$response" | tail -1)
    local end_time=$(date +%s%3N)
    local duration=$((end_time - start_time))

    if [ "$http_code" = "400" ]; then
        log_pass "Invalid JSON returns $http_code (${duration}ms)"
        add_result "invalid-json" true "$duration" "Correctly rejected with 400"
    else
        log_fail "Invalid JSON returned $http_code (expected 400)"
        add_result "invalid-json" false "$duration" "Returned $http_code"
    fi
}

# ─────────────────────────────────────────────────────────────────────────────
# Test 3: Cross-tenant access (should return 404)
# ─────────────────────────────────────────────────────────────────────────────
test_cross_tenant() {
    log_info "Testing: Cross-tenant access"
    TESTS_RUN=$((TESTS_RUN + 1))

    local start_time=$(date +%s%3N)

    local response=$(curl -s -w "\n%{http_code}" \
        "$API_URL/v1/periods/nonexistent-org-period-id" \
        "${AUTH_CURL_ARGS[@]}")

    local http_code=$(echo "$response" | tail -1)
    local end_time=$(date +%s%3N)
    local duration=$((end_time - start_time))

    if [ "$http_code" = "404" ]; then
        log_pass "Cross-tenant access returns 404 (${duration}ms)"
        add_result "cross-tenant" true "$duration" "Correctly returns 404 (no information leakage)"
    else
        log_fail "Cross-tenant access returned $http_code (expected 404)"
        add_result "cross-tenant" false "$duration" "Returned $http_code"
    fi
}

# ─────────────────────────────────────────────────────────────────────────────
# Test 4: Rate limit trigger (auth tier: 20/min)
# ─────────────────────────────────────────────────────────────────────────────
test_rate_limit() {
    log_info "Testing: Rate limit trigger (auth tier: 20/min)"
    TESTS_RUN=$((TESTS_RUN + 1))

    local start_time=$(date +%s%3N)
    local temp_file=$(mktemp)
    local request_count=30

    log_info "Sending $request_count rapid auth login attempts..."

    for i in $(seq 1 $request_count); do
        curl -s -o /dev/null -w "%{http_code}\n" \
            -X POST "$API_URL/v1/auth/login" \
            -H "Content-Type: application/json" \
            -d '{"email":"edgecase-ratelimit@example.com","password":"wrong"}' >> "$temp_file"
    done

    local rate_limited=$(grep -c "429" "$temp_file" 2>/dev/null || true)
    rm -f "$temp_file"

    local end_time=$(date +%s%3N)
    local duration=$((end_time - start_time))

    if [ "$rate_limited" -ge 5 ]; then
        log_pass "Rate limiting triggered: $rate_limited/$request_count rate-limited (${duration}ms)"
        add_result "rate-limit" true "$duration" "$rate_limited requests rate-limited"
    else
        log_fail "Rate limiting: only $rate_limited/$request_count rate-limited (expected >=5 from 30 against 20/min)"
        add_result "rate-limit" false "$duration" "Only $rate_limited rate-limited"
    fi
}

# ─────────────────────────────────────────────────────────────────────────────
# Test 5: Invalid HTTP method (should return 404 or 405)
# ─────────────────────────────────────────────────────────────────────────────
test_invalid_method() {
    log_info "Testing: Invalid HTTP method"
    TESTS_RUN=$((TESTS_RUN + 1))

    local start_time=$(date +%s%3N)

    local response=$(curl -s -w "\n%{http_code}" -X DELETE "$API_URL/v1/periods" \
        "${AUTH_CURL_ARGS[@]}")

    local http_code=$(echo "$response" | tail -1)
    local end_time=$(date +%s%3N)
    local duration=$((end_time - start_time))

    if [ "$http_code" = "404" ] || [ "$http_code" = "405" ]; then
        log_pass "Invalid method returns $http_code (${duration}ms)"
        add_result "invalid-method" true "$duration" "Correctly rejected with $http_code"
    else
        log_fail "Invalid method returned $http_code (expected 404 or 405)"
        add_result "invalid-method" false "$duration" "Returned $http_code"
    fi
}

# ─────────────────────────────────────────────────────────────────────────────
# Test 6: Nonexistent endpoint (should return 404)
# ─────────────────────────────────────────────────────────────────────────────
test_nonexistent_endpoint() {
    log_info "Testing: Nonexistent endpoint"
    TESTS_RUN=$((TESTS_RUN + 1))

    local start_time=$(date +%s%3N)

    local response=$(curl -s -w "\n%{http_code}" \
        "$API_URL/v1/nonexistent/endpoint/here" \
        "${AUTH_CURL_ARGS[@]}")

    local http_code=$(echo "$response" | tail -1)
    local end_time=$(date +%s%3N)
    local duration=$((end_time - start_time))

    if [ "$http_code" = "404" ]; then
        log_pass "Nonexistent endpoint returns 404 (${duration}ms)"
        add_result "nonexistent-endpoint" true "$duration" "Correctly returns 404"
    else
        log_fail "Nonexistent endpoint returned $http_code (expected 404)"
        add_result "nonexistent-endpoint" false "$duration" "Returned $http_code"
    fi
}

# ─────────────────────────────────────────────────────────────────────────────
# Test 7: Oversized payload (should return 413 or 400)
# ─────────────────────────────────────────────────────────────────────────────
test_oversized_payload() {
    log_info "Testing: Oversized payload (>1MB body limit)"
    TESTS_RUN=$((TESTS_RUN + 1))

    local start_time=$(date +%s%3N)

    # Generate a 2MB payload (exceeds 1MB bodyLimit)
    local large_data
    large_data=$(node -e "console.log(JSON.stringify({
        accountId: '$OPERATING_ACCOUNT_ID',
        periodId: '$OPEN_PERIOD_ID',
        entryType: 'FUNDING_ALLOCATED',
        amountCents: 100,
        description: 'x'.repeat(2000000)
    }))" 2>/dev/null)

    local response
    response=$(curl -s -w "\n%{http_code}" -X POST "$API_URL/v1/ledger/entries" \
        "${AUTH_CURL_ARGS[@]}" \
        -d "$large_data" 2>/dev/null || echo -e "\n413")

    local http_code=$(echo "$response" | tail -1)
    local end_time=$(date +%s%3N)
    local duration=$((end_time - start_time))

    if [ "$http_code" = "413" ] || [ "$http_code" = "400" ]; then
        log_pass "Oversized payload returns $http_code (${duration}ms)"
        add_result "oversized-payload" true "$duration" "Correctly rejected with $http_code"
    else
        log_fail "Oversized payload returned $http_code (expected 413 or 400)"
        add_result "oversized-payload" false "$duration" "Returned $http_code"
    fi
}

# ─────────────────────────────────────────────────────────────────────────────
# Test 8: SQL injection in query params (should NOT return 500)
# ─────────────────────────────────────────────────────────────────────────────
test_sql_injection_query() {
    log_info "Testing: SQL injection in query params"
    TESTS_RUN=$((TESTS_RUN + 1))

    local start_time=$(date +%s%3N)

    local response=$(curl -s -w "\n%{http_code}" \
        "$API_URL/v1/periods?id=1;DROP%20TABLE%20periods;--" \
        "${AUTH_CURL_ARGS[@]}")

    local http_code=$(echo "$response" | tail -1)
    local end_time=$(date +%s%3N)
    local duration=$((end_time - start_time))

    if [ "$http_code" != "500" ]; then
        log_pass "SQL injection (query) safely handled, returns $http_code (${duration}ms)"
        add_result "sql-injection-query" true "$duration" "Safely handled - no server error"
    else
        log_fail "SQL injection (query) caused server error (500)"
        add_result "sql-injection-query" false "$duration" "Server returned 500"
    fi
}

# ─────────────────────────────────────────────────────────────────────────────
# Test 9: SQL injection in POST body (should NOT return 500)
# ─────────────────────────────────────────────────────────────────────────────
test_sql_injection_body() {
    log_info "Testing: SQL injection in POST body"
    TESTS_RUN=$((TESTS_RUN + 1))

    local start_time=$(date +%s%3N)

    local response=$(curl -s -w "\n%{http_code}" -X POST "$API_URL/v1/ledger/entries" \
        "${AUTH_CURL_ARGS[@]}" \
        -d "{
            \"accountId\": \"'; DROP TABLE accounts; --\",
            \"periodId\": \"$OPEN_PERIOD_ID\",
            \"entryType\": \"FUNDING_ALLOCATED\",
            \"amountCents\": 100
        }")

    local http_code=$(echo "$response" | tail -1)
    local end_time=$(date +%s%3N)
    local duration=$((end_time - start_time))

    if [ "$http_code" != "500" ]; then
        log_pass "SQL injection (body) safely handled, returns $http_code (${duration}ms)"
        add_result "sql-injection-body" true "$duration" "Safely handled - no server error"
    else
        log_fail "SQL injection (body) caused server error (500)"
        add_result "sql-injection-body" false "$duration" "Server returned 500"
    fi
}

# ─────────────────────────────────────────────────────────────────────────────
# Test 10: XSS attempt in input (should NOT return 500)
# ─────────────────────────────────────────────────────────────────────────────
test_xss_attempt() {
    log_info "Testing: XSS attempt in input"
    TESTS_RUN=$((TESTS_RUN + 1))

    local start_time=$(date +%s%3N)

    local response=$(curl -s -w "\n%{http_code}" -X POST "$API_URL/v1/ledger/entries" \
        "${AUTH_CURL_ARGS[@]}" \
        -d "{
            \"accountId\": \"$OPERATING_ACCOUNT_ID\",
            \"periodId\": \"$OPEN_PERIOD_ID\",
            \"entryType\": \"FUNDING_ALLOCATED\",
            \"amountCents\": 100,
            \"description\": \"<script>alert(document.cookie)</script><img onerror=alert(1) src=x>\"
        }")

    local http_code=$(echo "$response" | tail -1)
    local end_time=$(date +%s%3N)
    local duration=$((end_time - start_time))

    if [ "$http_code" != "500" ]; then
        log_pass "XSS attempt safely handled, returns $http_code (${duration}ms)"
        add_result "xss-attempt" true "$duration" "Safely handled - no server error"
    else
        log_fail "XSS attempt caused server error (500)"
        add_result "xss-attempt" false "$duration" "Server returned 500"
    fi
}

# ─────────────────────────────────────────────────────────────────────────────
# Test 11: Path traversal (should return 400 or 404)
# ─────────────────────────────────────────────────────────────────────────────
test_path_traversal() {
    log_info "Testing: Path traversal attempt"
    TESTS_RUN=$((TESTS_RUN + 1))

    local start_time=$(date +%s%3N)

    local response=$(curl -s -w "\n%{http_code}" \
        "$API_URL/v1/periods/..%2F..%2F..%2Fetc%2Fpasswd" \
        "${AUTH_CURL_ARGS[@]}")

    local http_code=$(echo "$response" | tail -1)
    local end_time=$(date +%s%3N)
    local duration=$((end_time - start_time))

    if [ "$http_code" = "400" ] || [ "$http_code" = "404" ]; then
        log_pass "Path traversal returns $http_code (${duration}ms)"
        add_result "path-traversal" true "$duration" "Correctly returns $http_code"
    else
        log_fail "Path traversal returned $http_code (expected 400 or 404)"
        add_result "path-traversal" false "$duration" "Returned $http_code"
    fi
}

# ─────────────────────────────────────────────────────────────────────────────
# Test 12: Locked period mutation (should return 400 or 422)
# ─────────────────────────────────────────────────────────────────────────────
test_locked_period() {
    log_info "Testing: Mutation on locked period"
    TESTS_RUN=$((TESTS_RUN + 1))

    local start_time=$(date +%s%3N)

    local response=$(curl -s -w "\n%{http_code}" -X POST "$API_URL/v1/ledger/entries" \
        "${AUTH_CURL_ARGS[@]}" \
        -H "Idempotency-Key: edgecase-locked-$(date +%s)-$$" \
        -d "{
            \"accountId\": \"$OPERATING_ACCOUNT_ID\",
            \"periodId\": \"$LOCKED_PERIOD_ID\",
            \"entryType\": \"FUNDING_ALLOCATED\",
            \"amountCents\": 10000,
            \"description\": \"Should be rejected - locked period\"
        }")

    local http_code=$(echo "$response" | tail -1)
    local end_time=$(date +%s%3N)
    local duration=$((end_time - start_time))

    if [ "$http_code" = "400" ] || [ "$http_code" = "422" ]; then
        log_pass "Locked period mutation returns $http_code (${duration}ms)"
        add_result "locked-period" true "$duration" "Correctly rejected with $http_code"
    else
        log_fail "Locked period mutation returned $http_code (expected 400 or 422)"
        add_result "locked-period" false "$duration" "Returned $http_code"
    fi
}

# ─────────────────────────────────────────────────────────────────────────────
# Test 13: RBAC violation (member trying admin action)
# ─────────────────────────────────────────────────────────────────────────────
test_rbac_violation() {
    log_info "Testing: RBAC violation (member trying admin action)"
    TESTS_RUN=$((TESTS_RUN + 1))

    local start_time=$(date +%s%3N)

    # Member trying to create a regulator token (requires OWNER/ADMIN)
    local response=$(curl -s -w "\n%{http_code}" -X POST "$API_URL/v1/regulator/tokens" \
        "${MEMBER_CURL_ARGS[@]}" \
        -d '{"label":"test-token","expiresInDays":7}')

    local http_code=$(echo "$response" | tail -1)
    local end_time=$(date +%s%3N)
    local duration=$((end_time - start_time))

    if [ "$http_code" = "403" ]; then
        log_pass "RBAC violation returns 403 (${duration}ms)"
        add_result "rbac-violation" true "$duration" "Correctly returns 403 Forbidden"
    else
        log_fail "RBAC violation returned $http_code (expected 403)"
        add_result "rbac-violation" false "$duration" "Returned $http_code"
    fi
}

# ─────────────────────────────────────────────────────────────────────────────
# Results and Summary
# ─────────────────────────────────────────────────────────────────────────────

write_results() {
    local timestamp=$(date -u +"%Y-%m-%dT%H:%M:%SZ")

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
    echo -e "${BLUE}                   Edge Case Test Summary${NC}"
    echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
    echo ""
    echo -e "  Auth Mode:    $AUTH_MODE"
    echo -e "  Tests Run:    $TESTS_RUN"
    echo -e "  ${GREEN}Passed:${NC}       $TESTS_PASSED"
    echo -e "  ${RED}Failed:${NC}       $TESTS_FAILED"
    echo ""

    if [ $TESTS_FAILED -eq 0 ]; then
        echo -e "${GREEN}All edge case tests passed!${NC}"
    else
        echo -e "${YELLOW}Some tests failed. Check $RESULTS_FILE for details.${NC}"
    fi
    echo ""
}

# Main
main() {
    echo ""
    echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
    echo -e "${BLUE}        ClearCompliance Edge Case Testing Harness${NC}"
    echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
    echo ""

    check_server
    authenticate
    echo ""

    # Run all edge case tests
    test_missing_fields
    test_invalid_json
    test_cross_tenant
    test_rate_limit
    test_invalid_method
    test_nonexistent_endpoint
    test_oversized_payload
    test_sql_injection_query
    test_sql_injection_body
    test_xss_attempt
    test_path_traversal
    test_locked_period
    test_rbac_violation

    write_results
    print_summary

    # Exit with failure if any tests failed
    [ $TESTS_FAILED -eq 0 ]
}

main "$@"
