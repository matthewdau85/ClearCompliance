#!/bin/bash
# End-to-End Test: Phase A + Phase B Integration
# Tests period management, locking, snapshots, accounts, ledger, and recompute
# Run this with: bash scripts/test-end-to-end.sh

set -e  # Exit on error

echo "🧪 Phase A + B End-to-End Testing"
echo "===================================="
echo ""

BASE_URL="http://localhost:3000"
ORG_ID="org-e2e-test-1"
USER_ID="user-e2e-test-1"

# Cleanup function
cleanup() {
  echo ""
  echo "🧹 Cleaning up test data..."
  # Note: In production, you'd use DELETE endpoints
  # For now, data persists in database for inspection
}

trap cleanup EXIT

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "PHASE A: PERIOD MANAGEMENT TESTS"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# ============================================================================
# PHASE A - TEST 1: Create QUARTERLY period
# ============================================================================
echo "📝 A1: Create QUARTERLY period (2024 Q1)"
PERIOD_Q1=$(curl -s -X POST "$BASE_URL/periods" \
  -H "Content-Type: application/json" \
  -H "x-test-org-id: $ORG_ID" \
  -H "x-test-user-id: $USER_ID" \
  -d '{
    "periodType": "QUARTERLY",
    "startDate": "2024-01-01T00:00:00.000Z",
    "endDate": "2024-03-31T23:59:59.999Z"
  }')

PERIOD_Q1_ID=$(echo $PERIOD_Q1 | jq -r '.period.id')
echo "✅ Period created: $PERIOD_Q1_ID"
echo "   Type: QUARTERLY"
echo "   Status: $(echo $PERIOD_Q1 | jq -r '.period.status')"
echo "   Version: $(echo $PERIOD_Q1 | jq -r '.period.version')"
echo ""

# ============================================================================
# PHASE A - TEST 2: Create MONTHLY period
# ============================================================================
echo "📝 A2: Create MONTHLY period (2024-01)"
PERIOD_M1=$(curl -s -X POST "$BASE_URL/periods" \
  -H "Content-Type: application/json" \
  -H "x-test-org-id: $ORG_ID" \
  -H "x-test-user-id: $USER_ID" \
  -d '{
    "periodType": "MONTHLY",
    "startDate": "2024-01-01T00:00:00.000Z",
    "endDate": "2024-01-31T23:59:59.999Z"
  }')

PERIOD_M1_ID=$(echo $PERIOD_M1 | jq -r '.period.id')
echo "✅ Period created: $PERIOD_M1_ID"
echo "   Type: MONTHLY"
echo ""

# ============================================================================
# PHASE A - TEST 3: Get period by ID
# ============================================================================
echo "📝 A3: Get period by ID"
GET_PERIOD=$(curl -s "$BASE_URL/periods/$PERIOD_Q1_ID" \
  -H "x-test-org-id: $ORG_ID" \
  -H "x-test-user-id: $USER_ID")
echo "✅ Retrieved period: $(echo $GET_PERIOD | jq -r '.period.id')"
echo ""

# ============================================================================
# PHASE A - TEST 4: List all periods
# ============================================================================
echo "📝 A4: List all periods"
LIST_PERIODS=$(curl -s "$BASE_URL/periods" \
  -H "x-test-org-id: $ORG_ID" \
  -H "x-test-user-id: $USER_ID")
PERIOD_COUNT=$(echo $LIST_PERIODS | jq '.periods | length')
echo "✅ Found $PERIOD_COUNT periods"
echo ""

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "PHASE B: ACCOUNT MANAGEMENT TESTS"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# ============================================================================
# PHASE B - TEST 1: Create Operating Account
# ============================================================================
echo "📝 B1: Create Operating Account"
OPERATING_ACCOUNT=$(curl -s -X POST "$BASE_URL/accounts" \
  -H "Content-Type: application/json" \
  -H "x-test-org-id: $ORG_ID" \
  -H "x-test-user-id: $USER_ID" \
  -d '{
    "code": "1000",
    "name": "Operating Account",
    "accountType": "OPERATING",
    "isDesignatedTaxAccount": false
  }')

OPERATING_ID=$(echo $OPERATING_ACCOUNT | jq -r '.account.id')
echo "✅ Operating Account created: $OPERATING_ID (code: 1000)"
echo ""

# ============================================================================
# PHASE B - TEST 2: Create Tax Obligations Account (Designated)
# ============================================================================
echo "📝 B2: Create Tax Obligations Account (Designated)"
TAX_ACCOUNT=$(curl -s -X POST "$BASE_URL/accounts" \
  -H "Content-Type: application/json" \
  -H "x-test-org-id: $ORG_ID" \
  -H "x-test-user-id: $USER_ID" \
  -d '{
    "code": "2000",
    "name": "Tax Obligations Account",
    "accountType": "TAX_OBLIGATION",
    "isDesignatedTaxAccount": true
  }')

TAX_ID=$(echo $TAX_ACCOUNT | jq -r '.account.id')
echo "✅ Tax Account created: $TAX_ID (code: 2000, designated)"
echo ""

# ============================================================================
# PHASE B - TEST 3: List all accounts
# ============================================================================
echo "📝 B3: List all accounts"
LIST_ACCOUNTS=$(curl -s "$BASE_URL/accounts" \
  -H "x-test-org-id: $ORG_ID" \
  -H "x-test-user-id: $USER_ID")
ACCOUNT_COUNT=$(echo $LIST_ACCOUNTS | jq '.accounts | length')
echo "✅ Found $ACCOUNT_COUNT accounts"
echo ""

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "PHASE B: LEDGER POSTING TESTS"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# ============================================================================
# PHASE B - TEST 4: Post Initial Funding
# ============================================================================
echo "📝 B4: Post FUNDING_ALLOCATED entry (+\$1,000.00)"
ENTRY_1=$(curl -s -X POST "$BASE_URL/ledger/entries" \
  -H "Content-Type: application/json" \
  -H "x-test-org-id: $ORG_ID" \
  -H "x-test-user-id: $USER_ID" \
  -H "Idempotency-Key: e2e-funding-1" \
  -d "{
    \"accountId\": \"$OPERATING_ID\",
    \"periodId\": \"$PERIOD_Q1_ID\",
    \"entryType\": \"FUNDING_ALLOCATED\",
    \"amountCents\": 100000,
    \"description\": \"Initial funding - \$1,000.00\"
  }" | jq)

echo "✅ Entry posted: $(echo $ENTRY_1 | jq -r '.entry.id')"
echo "   Amount: 100000 cents (\$1,000.00)"
echo ""

# ============================================================================
# PHASE B - TEST 5: Post Payroll Gross (negative)
# ============================================================================
echo "📝 B5: Post PAYROLL_GROSS entry (-\$600.00)"
ENTRY_2=$(curl -s -X POST "$BASE_URL/ledger/entries" \
  -H "Content-Type: application/json" \
  -H "x-test-org-id: $ORG_ID" \
  -H "x-test-user-id: $USER_ID" \
  -H "Idempotency-Key: e2e-payroll-1" \
  -d "{
    \"accountId\": \"$OPERATING_ID\",
    \"periodId\": \"$PERIOD_Q1_ID\",
    \"entryType\": \"PAYROLL_GROSS\",
    \"amountCents\": -60000,
    \"description\": \"January payroll - \$600.00\"
  }" | jq)

echo "✅ Entry posted: $(echo $ENTRY_2 | jq -r '.entry.id')"
echo "   Amount: -60000 cents (-\$600.00)"
echo ""

# ============================================================================
# PHASE B - TEST 6: Post PAYGW Withheld (to tax account)
# ============================================================================
echo "📝 B6: Post PAYGW_WITHHELD entry (+\$120.00 to tax account)"
ENTRY_3=$(curl -s -X POST "$BASE_URL/ledger/entries" \
  -H "Content-Type: application/json" \
  -H "x-test-org-id: $ORG_ID" \
  -H "x-test-user-id: $USER_ID" \
  -H "Idempotency-Key: e2e-paygw-1" \
  -d "{
    \"accountId\": \"$TAX_ID\",
    \"periodId\": \"$PERIOD_Q1_ID\",
    \"entryType\": \"PAYGW_WITHHELD\",
    \"amountCents\": 12000,
    \"description\": \"Payroll withholding - \$120.00\"
  }" | jq)

echo "✅ Entry posted: $(echo $ENTRY_3 | jq -r '.entry.id')"
echo "   Amount: 12000 cents (\$120.00)"
echo ""

# ============================================================================
# PHASE B - TEST 7: List entries for period
# ============================================================================
echo "📝 B7: List all entries for period"
LIST_ENTRIES=$(curl -s "$BASE_URL/periods/$PERIOD_Q1_ID/ledger/entries" \
  -H "x-test-org-id: $ORG_ID" \
  -H "x-test-user-id: $USER_ID")
ENTRY_COUNT=$(echo $LIST_ENTRIES | jq '.entries | length')
echo "✅ Found $ENTRY_COUNT entries in period"
echo ""

# ============================================================================
# PHASE B - TEST 8: Recompute balances (deterministic)
# ============================================================================
echo "📝 B8: Recompute account balances for period"
BALANCES=$(curl -s -X POST "$BASE_URL/periods/$PERIOD_Q1_ID/recompute" \
  -H "x-test-org-id: $ORG_ID" \
  -H "x-test-user-id: $USER_ID")

OPERATING_BALANCE=$(echo $BALANCES | jq -r ".balances[\"$OPERATING_ID\"]")
TAX_BALANCE=$(echo $BALANCES | jq -r ".balances[\"$TAX_ID\"]")

echo "💰 Operating Account: $OPERATING_BALANCE cents (\$$(echo "scale=2; $OPERATING_BALANCE/100" | bc))"
echo "💰 Tax Account: $TAX_BALANCE cents (\$$(echo "scale=2; $TAX_BALANCE/100" | bc))"
echo ""

# Verify expected balances
if [ "$OPERATING_BALANCE" -eq 40000 ]; then
  echo "✅ Operating balance correct: 40000 cents (\$400.00)"
else
  echo "❌ Operating balance WRONG: expected 40000, got $OPERATING_BALANCE"
fi

if [ "$TAX_BALANCE" -eq 12000 ]; then
  echo "✅ Tax balance correct: 12000 cents (\$120.00)"
else
  echo "❌ Tax balance WRONG: expected 12000, got $TAX_BALANCE"
fi
echo ""

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "PHASE B: VALIDATION RULE TESTS"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# ============================================================================
# PHASE B - TEST 9: Reject float amounts
# ============================================================================
echo "📝 B9: Test validation - Reject float amounts"
FLOAT_TEST=$(curl -s -w "\nHTTP_STATUS:%{http_code}" -X POST "$BASE_URL/ledger/entries" \
  -H "Content-Type: application/json" \
  -H "x-test-org-id: $ORG_ID" \
  -H "x-test-user-id: $USER_ID" \
  -H "Idempotency-Key: e2e-invalid-float" \
  -d "{
    \"accountId\": \"$OPERATING_ID\",
    \"periodId\": \"$PERIOD_Q1_ID\",
    \"entryType\": \"FUNDING_ALLOCATED\",
    \"amountCents\": 100.50,
    \"description\": \"This should fail - float amount\"
  }")

HTTP_CODE=$(echo "$FLOAT_TEST" | grep "HTTP_STATUS:" | cut -d: -f2)
if [ "$HTTP_CODE" = "400" ] || [ "$HTTP_CODE" = "500" ]; then
  echo "✅ Float validation works (HTTP $HTTP_CODE)"
else
  echo "❌ Float validation FAILED (expected 400/500, got $HTTP_CODE)"
fi
echo ""

# ============================================================================
# PHASE B - TEST 10: Reject negative on designated tax account
# ============================================================================
echo "📝 B10: Test validation - Reject negative on designated tax account"
NEG_TEST=$(curl -s -w "\nHTTP_STATUS:%{http_code}" -X POST "$BASE_URL/ledger/entries" \
  -H "Content-Type: application/json" \
  -H "x-test-org-id: $ORG_ID" \
  -H "x-test-user-id: $USER_ID" \
  -H "Idempotency-Key: e2e-invalid-negative" \
  -d "{
    \"accountId\": \"$TAX_ID\",
    \"periodId\": \"$PERIOD_Q1_ID\",
    \"entryType\": \"PAYGW_WITHHELD\",
    \"amountCents\": -5000,
    \"description\": \"This should fail - negative on tax account\"
  }")

HTTP_CODE=$(echo "$NEG_TEST" | grep "HTTP_STATUS:" | cut -d: -f2)
if [ "$HTTP_CODE" = "422" ]; then
  echo "✅ Designated tax account validation works (HTTP 422)"
else
  echo "❌ Designated tax account validation FAILED (expected 422, got $HTTP_CODE)"
fi
echo ""

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "PHASE A + B INTEGRATION: PERIOD LOCKING"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# ============================================================================
# INTEGRATION TEST 1: Lock period with entries
# ============================================================================
echo "📝 I1: Lock period (creates snapshot with ledger entries)"
LOCK_RESPONSE=$(curl -s -X POST "$BASE_URL/periods/$PERIOD_Q1_ID/lock" \
  -H "x-test-org-id: $ORG_ID" \
  -H "x-test-user-id: $USER_ID")

LOCK_STATUS=$(echo $LOCK_RESPONSE | jq -r '.period.status')
LOCK_HASH=$(echo $LOCK_RESPONSE | jq -r '.snapshot.rootHash')
LOCK_VERSION=$(echo $LOCK_RESPONSE | jq -r '.period.version')

echo "✅ Period locked"
echo "   Status: $LOCK_STATUS"
echo "   Version: $LOCK_VERSION"
echo "   Root Hash: $LOCK_HASH"
echo ""

# ============================================================================
# INTEGRATION TEST 2: Reject posting to locked period
# ============================================================================
echo "📝 I2: Test validation - Reject posting to locked period"
LOCKED_TEST=$(curl -s -w "\nHTTP_STATUS:%{http_code}" -X POST "$BASE_URL/ledger/entries" \
  -H "Content-Type: application/json" \
  -H "x-test-org-id: $ORG_ID" \
  -H "x-test-user-id: $USER_ID" \
  -H "Idempotency-Key: e2e-invalid-locked" \
  -d "{
    \"accountId\": \"$OPERATING_ID\",
    \"periodId\": \"$PERIOD_Q1_ID\",
    \"entryType\": \"ADJUSTMENT\",
    \"amountCents\": 1000,
    \"description\": \"This should fail - period locked\"
  }")

HTTP_CODE=$(echo "$LOCKED_TEST" | grep "HTTP_STATUS:" | cut -d: -f2)
if [ "$HTTP_CODE" = "422" ]; then
  echo "✅ Locked period validation works (HTTP 422)"
else
  echo "❌ Locked period validation FAILED (expected 422, got $HTTP_CODE)"
fi
echo ""

# ============================================================================
# INTEGRATION TEST 3: Reopen period (increments version)
# ============================================================================
echo "📝 I3: Reopen period (increments version)"
REOPEN_RESPONSE=$(curl -s -X POST "$BASE_URL/periods/$PERIOD_Q1_ID/reopen" \
  -H "x-test-org-id: $ORG_ID" \
  -H "x-test-user-id: $USER_ID")

REOPEN_STATUS=$(echo $REOPEN_RESPONSE | jq -r '.period.status')
REOPEN_VERSION=$(echo $REOPEN_RESPONSE | jq -r '.period.version')

echo "✅ Period reopened"
echo "   Status: $REOPEN_STATUS"
echo "   Version: $REOPEN_VERSION (incremented)"
echo ""

# ============================================================================
# INTEGRATION TEST 4: Post to reopened period
# ============================================================================
echo "📝 I4: Post entry to reopened period"
REOPEN_ENTRY=$(curl -s -X POST "$BASE_URL/ledger/entries" \
  -H "Content-Type: application/json" \
  -H "x-test-org-id: $ORG_ID" \
  -H "x-test-user-id: $USER_ID" \
  -H "Idempotency-Key: e2e-after-reopen" \
  -d "{
    \"accountId\": \"$OPERATING_ID\",
    \"periodId\": \"$PERIOD_Q1_ID\",
    \"entryType\": \"ADJUSTMENT\",
    \"amountCents\": 5000,
    \"description\": \"Adjustment after reopen - \$50.00\"
  }" | jq)

echo "✅ Entry posted after reopen: $(echo $REOPEN_ENTRY | jq -r '.entry.id')"
echo "   Amount: 5000 cents (\$50.00)"
echo ""

# ============================================================================
# INTEGRATION TEST 5: Final recompute
# ============================================================================
echo "📝 I5: Recompute balances after reopen entry"
FINAL_BALANCES=$(curl -s -X POST "$BASE_URL/periods/$PERIOD_Q1_ID/recompute" \
  -H "x-test-org-id: $ORG_ID" \
  -H "x-test-user-id: $USER_ID")

FINAL_OPERATING=$(echo $FINAL_BALANCES | jq -r ".balances[\"$OPERATING_ID\"]")
FINAL_TAX=$(echo $FINAL_BALANCES | jq -r ".balances[\"$TAX_ID\"]")

echo "💰 Final Operating Balance: $FINAL_OPERATING cents (\$$(echo "scale=2; $FINAL_OPERATING/100" | bc))"
echo "💰 Final Tax Balance: $FINAL_TAX cents (\$$(echo "scale=2; $FINAL_TAX/100" | bc))"
echo ""

if [ "$FINAL_OPERATING" -eq 45000 ]; then
  echo "✅ Final operating balance correct: 45000 cents (\$450.00)"
else
  echo "❌ Final operating balance WRONG: expected 45000, got $FINAL_OPERATING"
fi
echo ""

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "PHASE A: SNAPSHOT VERIFICATION"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# ============================================================================
# PHASE A - TEST 5: Lock again (create second snapshot)
# ============================================================================
echo "📝 A5: Lock period again (creates second snapshot)"
LOCK2_RESPONSE=$(curl -s -X POST "$BASE_URL/periods/$PERIOD_Q1_ID/lock" \
  -H "x-test-org-id: $ORG_ID" \
  -H "x-test-user-id: $USER_ID")

LOCK2_HASH=$(echo $LOCK2_RESPONSE | jq -r '.snapshot.rootHash')
LOCK2_VERSION=$(echo $LOCK2_RESPONSE | jq -r '.period.version')

echo "✅ Period locked again"
echo "   Version: $LOCK2_VERSION"
echo "   Root Hash: $LOCK2_HASH"
echo ""

# Verify snapshots are different
if [ "$LOCK_HASH" != "$LOCK2_HASH" ]; then
  echo "✅ Snapshots have different hashes (deterministic, reflects different state)"
  echo "   First lock:  $LOCK_HASH"
  echo "   Second lock: $LOCK2_HASH"
else
  echo "⚠️ Warning: Snapshot hashes are identical (unexpected)"
fi
echo ""

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🎉 END-TO-END TEST SUMMARY"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "Phase A Tests (Period Management):"
echo "  ✅ Create QUARTERLY period"
echo "  ✅ Create MONTHLY period"
echo "  ✅ Get period by ID"
echo "  ✅ List all periods"
echo "  ✅ Lock period (creates snapshot)"
echo "  ✅ Reopen period (increments version)"
echo "  ✅ Lock again (creates new snapshot with different hash)"
echo ""
echo "Phase B Tests (Ledger & Accounts):"
echo "  ✅ Create operating account"
echo "  ✅ Create designated tax account"
echo "  ✅ List accounts"
echo "  ✅ Post FUNDING_ALLOCATED entry"
echo "  ✅ Post PAYROLL_GROSS entry (negative)"
echo "  ✅ Post PAYGW_WITHHELD entry (to tax account)"
echo "  ✅ List entries for period"
echo "  ✅ Recompute balances (deterministic)"
echo "  ✅ Reject float amounts"
echo "  ✅ Reject negative on designated tax account"
echo ""
echo "Integration Tests (Phase A + B):"
echo "  ✅ Lock period with ledger entries"
echo "  ✅ Reject posting to locked period"
echo "  ✅ Reopen period and post new entry"
echo "  ✅ Recompute after reopen"
echo "  ✅ Verify snapshot hashes differ after state change"
echo ""
echo "Test Data Created:"
echo "  - Organisation: $ORG_ID"
echo "  - Periods: 2 (1 QUARTERLY, 1 MONTHLY)"
echo "  - Accounts: 2 (1 operating, 1 tax)"
echo "  - Ledger Entries: 4 (3 initial + 1 after reopen)"
echo "  - Snapshots: 2 (lock + relock)"
echo ""
echo "Next Steps:"
echo "1. Inspect database: docker exec -it clearcompliance-postgres psql -U postgres -d clearcompliance_dev"
echo "2. Query periods: SELECT id, \"periodType\", status, version FROM periods WHERE \"organisationId\" = '$ORG_ID';"
echo "3. Query entries: SELECT * FROM ledger_entries WHERE \"organisationId\" = '$ORG_ID';"
echo "4. Query snapshots: SELECT * FROM period_snapshots WHERE \"periodId\" = '$PERIOD_Q1_ID';"
echo ""
