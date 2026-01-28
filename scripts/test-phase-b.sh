#!/bin/bash
# Phase B Manual API Test Script
# Run this with: bash scripts/test-phase-b.sh

set -e  # Exit on error

echo "🧪 Phase B Manual API Testing"
echo "================================"
echo ""

BASE_URL="http://localhost:3000"
ORG_ID="org-test-1"
USER_ID="user-test-1"

echo "📝 Step 1: Create a QUARTERLY period"
PERIOD_RESPONSE=$(curl -s -X POST "$BASE_URL/periods" \
  -H "Content-Type: application/json" \
  -H "x-test-org-id: $ORG_ID" \
  -H "x-test-user-id: $USER_ID" \
  -d '{
    "periodType": "QUARTERLY",
    "startDate": "2024-01-01T00:00:00.000Z",
    "endDate": "2024-03-31T23:59:59.999Z"
  }')

PERIOD_ID=$(echo $PERIOD_RESPONSE | jq -r '.period.id')
echo "✅ Period created: $PERIOD_ID"
echo ""

echo "📝 Step 2: Create Operating Account"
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

echo "📝 Step 3: Create Tax Obligations Account (Designated)"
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

echo "📝 Step 4: Post Entry - Initial Funding ($1,000.00)"
curl -s -X POST "$BASE_URL/ledger/entries" \
  -H "Content-Type: application/json" \
  -H "x-test-org-id: $ORG_ID" \
  -H "x-test-user-id: $USER_ID" \
  -H "Idempotency-Key: entry-funding-1" \
  -d "{
    \"accountId\": \"$OPERATING_ID\",
    \"periodId\": \"$PERIOD_ID\",
    \"entryType\": \"FUNDING_ALLOCATED\",
    \"amountCents\": 100000,
    \"description\": \"Initial funding - \$1,000.00\"
  }" | jq
echo ""

echo "📝 Step 5: Post Entry - Payroll Gross (-$500.00)"
curl -s -X POST "$BASE_URL/ledger/entries" \
  -H "Content-Type: application/json" \
  -H "x-test-org-id: $ORG_ID" \
  -H "x-test-user-id: $USER_ID" \
  -H "Idempotency-Key: entry-payroll-1" \
  -d "{
    \"accountId\": \"$OPERATING_ID\",
    \"periodId\": \"$PERIOD_ID\",
    \"entryType\": \"PAYROLL_GROSS\",
    \"amountCents\": -50000,
    \"description\": \"January payroll - \$500.00\"
  }" | jq
echo ""

echo "📝 Step 6: Post Entry - PAYGW Withheld ($100.00 to tax account)"
curl -s -X POST "$BASE_URL/ledger/entries" \
  -H "Content-Type: application/json" \
  -H "x-test-org-id: $ORG_ID" \
  -H "x-test-user-id: $USER_ID" \
  -H "Idempotency-Key: entry-paygw-1" \
  -d "{
    \"accountId\": \"$TAX_ID\",
    \"periodId\": \"$PERIOD_ID\",
    \"entryType\": \"PAYGW_WITHHELD\",
    \"amountCents\": 10000,
    \"description\": \"Payroll withholding - \$100.00\"
  }" | jq
echo ""

echo "📝 Step 7: List all ledger entries for period"
curl -s "$BASE_URL/periods/$PERIOD_ID/ledger/entries" \
  -H "x-test-org-id: $ORG_ID" \
  -H "x-test-user-id: $USER_ID" \
  | jq '.entries | length as $count | "✅ Found \($count) entries"'
echo ""

echo "📝 Step 8: Recompute balances (deterministic)"
BALANCES=$(curl -s -X POST "$BASE_URL/periods/$PERIOD_ID/recompute" \
  -H "x-test-org-id: $ORG_ID" \
  -H "x-test-user-id: $USER_ID")

echo "$BALANCES" | jq
echo ""

OPERATING_BALANCE=$(echo $BALANCES | jq -r ".balances[\"$OPERATING_ID\"]")
TAX_BALANCE=$(echo $BALANCES | jq -r ".balances[\"$TAX_ID\"]")

echo "💰 Operating Account Balance: $OPERATING_BALANCE cents (\$$(echo "scale=2; $OPERATING_BALANCE/100" | bc))"
echo "💰 Tax Account Balance: $TAX_BALANCE cents (\$$(echo "scale=2; $TAX_BALANCE/100" | bc))"
echo ""

# Verify expected balances
if [ "$OPERATING_BALANCE" -eq 50000 ]; then
  echo "✅ Operating balance correct: 50000 cents ($500.00)"
else
  echo "❌ Operating balance WRONG: expected 50000, got $OPERATING_BALANCE"
fi

if [ "$TAX_BALANCE" -eq 10000 ]; then
  echo "✅ Tax balance correct: 10000 cents ($100.00)"
else
  echo "❌ Tax balance WRONG: expected 10000, got $TAX_BALANCE"
fi
echo ""

echo "📝 Step 9: Test validation - Try to post float (should fail)"
FLOAT_TEST=$(curl -s -w "\nHTTP_STATUS:%{http_code}" -X POST "$BASE_URL/ledger/entries" \
  -H "Content-Type: application/json" \
  -H "x-test-org-id: $ORG_ID" \
  -H "x-test-user-id: $USER_ID" \
  -H "Idempotency-Key: entry-invalid-float" \
  -d "{
    \"accountId\": \"$OPERATING_ID\",
    \"periodId\": \"$PERIOD_ID\",
    \"entryType\": \"FUNDING_ALLOCATED\",
    \"amountCents\": 100.50,
    \"description\": \"This should fail - float amount\"
  }")

HTTP_CODE=$(echo "$FLOAT_TEST" | grep "HTTP_STATUS:" | cut -d: -f2)
if [ "$HTTP_CODE" = "400" ]; then
  echo "✅ Float validation works (HTTP 400)"
else
  echo "❌ Float validation FAILED (expected 400, got $HTTP_CODE)"
fi
echo ""

echo "📝 Step 10: Test validation - Negative amount on designated tax account (should fail)"
NEG_TEST=$(curl -s -w "\nHTTP_STATUS:%{http_code}" -X POST "$BASE_URL/ledger/entries" \
  -H "Content-Type: application/json" \
  -H "x-test-org-id: $ORG_ID" \
  -H "x-test-user-id: $USER_ID" \
  -H "Idempotency-Key: entry-invalid-negative" \
  -d "{
    \"accountId\": \"$TAX_ID\",
    \"periodId\": \"$PERIOD_ID\",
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

echo "📝 Step 11: Lock the period"
curl -s -X POST "$BASE_URL/periods/$PERIOD_ID/lock" \
  -H "x-test-org-id: $ORG_ID" \
  -H "x-test-user-id: $USER_ID" \
  | jq '{status: .period.status, lockedAt: .period.lockedAt, rootHash: .snapshot.rootHash}'
echo ""

echo "📝 Step 12: Test validation - Post to locked period (should fail)"
LOCKED_TEST=$(curl -s -w "\nHTTP_STATUS:%{http_code}" -X POST "$BASE_URL/ledger/entries" \
  -H "Content-Type: application/json" \
  -H "x-test-org-id: $ORG_ID" \
  -H "x-test-user-id: $USER_ID" \
  -H "Idempotency-Key: entry-invalid-locked" \
  -d "{
    \"accountId\": \"$OPERATING_ID\",
    \"periodId\": \"$PERIOD_ID\",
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

echo "🎉 Phase B Manual Testing Complete!"
echo "================================"
echo ""
echo "Summary:"
echo "- Created 1 period (QUARTERLY)"
echo "- Created 2 accounts (operating + tax)"
echo "- Posted 3 ledger entries"
echo "- Verified deterministic recompute"
echo "- Tested 3 validation rules (float, negative, locked)"
echo "- Locked period successfully"
echo ""
echo "Next steps:"
echo "1. Review the data in database: docker exec -it clearcompliance-postgres psql -U postgres -d clearcompliance_dev"
echo "2. Commit Phase B code: git checkout -b feat/ledger-invariants-recompute"
