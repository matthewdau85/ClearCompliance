# Manual Testing Checklist - Phase A + B

> **Last verified:** 24 February 2026 | **Codebase:** v1.36.0 | **Status:** Content verified

Use this checklist to manually test all features step-by-step.

## Setup

- [ ] PostgreSQL running: `docker ps | grep clearcompliance-postgres`
- [ ] Server running: `pnpm dev`
- [ ] Set test variables:
  ```bash
  export BASE_URL="http://localhost:3000/v1"
  export ORG_ID="org-manual-test"
  export USER_ID="user-manual-test"
  ```

---

## Phase A: Period Management

### Test 1: Create Period
- [ ] Create QUARTERLY period:
  ```bash
  curl -X POST "$BASE_URL/periods" \
    -H "Content-Type: application/json" \
    -H "x-test-org-id: $ORG_ID" \
    -H "x-test-user-id: $USER_ID" \
    -d '{
      "periodType": "QUARTERLY",
      "startDate": "2024-01-01T00:00:00.000Z",
      "endDate": "2024-03-31T23:59:59.999Z"
    }' | jq
  ```
- [ ] Save `period.id` as `PERIOD_ID`
- [ ] Verify: `status` is "OPEN"
- [ ] Verify: `version` is 1

### Test 2: Get Period
- [ ] Get period by ID:
  ```bash
  curl "$BASE_URL/periods/$PERIOD_ID" \
    -H "x-test-org-id: $ORG_ID" \
    -H "x-test-user-id: $USER_ID" | jq
  ```
- [ ] Verify: Returns same period

### Test 3: List Periods
- [ ] List all periods:
  ```bash
  curl "$BASE_URL/periods" \
    -H "x-test-org-id: $ORG_ID" \
    -H "x-test-user-id: $USER_ID" | jq
  ```
- [ ] Verify: Array contains your period

### Test 4: Lock Period
- [ ] Lock the period:
  ```bash
  curl -X POST "$BASE_URL/periods/$PERIOD_ID/lock" \
    -H "x-test-org-id: $ORG_ID" \
    -H "x-test-user-id: $USER_ID" | jq
  ```
- [ ] Verify: `period.status` is "LOCKED"
- [ ] Verify: `snapshot.rootHash` is present (64 char hex)
- [ ] Save `snapshot.rootHash` as `HASH_1`

### Test 5: Reopen Period
- [ ] Reopen the period:
  ```bash
  curl -X POST "$BASE_URL/periods/$PERIOD_ID/reopen" \
    -H "Content-Type: application/json" \
    -H "x-test-org-id: $ORG_ID" \
    -H "x-test-user-id: $USER_ID" \
    -d '{"reason": "Testing reopen"}' | jq
  ```
- [ ] Verify: `period.status` is "OPEN"
- [ ] Verify: `period.version` is 2 (incremented)

---

## Phase B: Account Management

### Test 6: Create Operating Account
- [ ] Create account:
  ```bash
  curl -X POST "$BASE_URL/accounts" \
    -H "Content-Type: application/json" \
    -H "x-test-org-id: $ORG_ID" \
    -H "x-test-user-id: $USER_ID" \
    -d '{
      "code": "1000",
      "name": "Operating Account",
      "accountType": "OPERATING",
      "isDesignatedTaxAccount": false
    }' | jq
  ```
- [ ] Save `account.id` as `OPERATING_ID`
- [ ] Verify: `code` is "1000"

### Test 7: Create Tax Account
- [ ] Create designated tax account:
  ```bash
  curl -X POST "$BASE_URL/accounts" \
    -H "Content-Type: application/json" \
    -H "x-test-org-id: $ORG_ID" \
    -H "x-test-user-id: $USER_ID" \
    -d '{
      "code": "2000",
      "name": "Tax Obligations",
      "accountType": "TAX_OBLIGATION",
      "isDesignatedTaxAccount": true
    }' | jq
  ```
- [ ] Save `account.id` as `TAX_ID`
- [ ] Verify: `isDesignatedTaxAccount` is true

### Test 8: List Accounts
- [ ] List all accounts:
  ```bash
  curl "$BASE_URL/accounts" \
    -H "x-test-org-id: $ORG_ID" \
    -H "x-test-user-id: $USER_ID" | jq
  ```
- [ ] Verify: Shows both accounts

---

## Phase B: Ledger Posting

### Test 9: Post Positive Entry
- [ ] Post funding:
  ```bash
  curl -X POST "$BASE_URL/ledger/entries" \
    -H "Content-Type: application/json" \
    -H "x-test-org-id: $ORG_ID" \
    -H "x-test-user-id: $USER_ID" \
    -H "Idempotency-Key: manual-funding-1" \
    -d "{
      \"accountId\": \"$OPERATING_ID\",
      \"periodId\": \"$PERIOD_ID\",
      \"entryType\": \"FUNDING_ALLOCATED\",
      \"amountCents\": 100000,
      \"description\": \"Initial funding\"
    }" | jq
  ```
- [ ] Verify: Entry created with `amountCents` = 100000

### Test 10: Post Negative Entry
- [ ] Post payroll:
  ```bash
  curl -X POST "$BASE_URL/ledger/entries" \
    -H "Content-Type: application/json" \
    -H "x-test-org-id: $ORG_ID" \
    -H "x-test-user-id: $USER_ID" \
    -H "Idempotency-Key: manual-payroll-1" \
    -d "{
      \"accountId\": \"$OPERATING_ID\",
      \"periodId\": \"$PERIOD_ID\",
      \"entryType\": \"PAYROLL_GROSS\",
      \"amountCents\": -50000,
      \"description\": \"Payroll payment\"
    }" | jq
  ```
- [ ] Verify: Entry created with `amountCents` = -50000

### Test 11: Post to Tax Account
- [ ] Post withholding:
  ```bash
  curl -X POST "$BASE_URL/ledger/entries" \
    -H "Content-Type: application/json" \
    -H "x-test-org-id: $ORG_ID" \
    -H "x-test-user-id: $USER_ID" \
    -H "Idempotency-Key: manual-paygw-1" \
    -d "{
      \"accountId\": \"$TAX_ID\",
      \"periodId\": \"$PERIOD_ID\",
      \"entryType\": \"PAYGW_WITHHELD\",
      \"amountCents\": 10000,
      \"description\": \"Withholding\"
    }" | jq
  ```
- [ ] Verify: Entry created

### Test 12: List Entries
- [ ] List entries for period:
  ```bash
  curl "$BASE_URL/periods/$PERIOD_ID/ledger/entries" \
    -H "x-test-org-id: $ORG_ID" \
    -H "x-test-user-id: $USER_ID" | jq
  ```
- [ ] Verify: Shows 3 entries

### Test 13: Recompute Balances
- [ ] Recompute:
  ```bash
  curl -X POST "$BASE_URL/periods/$PERIOD_ID/recompute" \
    -H "x-test-org-id: $ORG_ID" \
    -H "x-test-user-id: $USER_ID" | jq
  ```
- [ ] Verify: Operating account = 50000 (100000 - 50000)
- [ ] Verify: Tax account = 10000

---

## Phase B: Validation Tests

### Test 14: Reject Float Amount
- [ ] Try posting float:
  ```bash
  curl -X POST "$BASE_URL/ledger/entries" \
    -H "Content-Type: application/json" \
    -H "x-test-org-id: $ORG_ID" \
    -H "x-test-user-id: $USER_ID" \
    -H "Idempotency-Key: invalid-float" \
    -d "{
      \"accountId\": \"$OPERATING_ID\",
      \"periodId\": \"$PERIOD_ID\",
      \"entryType\": \"ADJUSTMENT\",
      \"amountCents\": 100.50,
      \"description\": \"Should fail\"
    }"
  ```
- [ ] Verify: Returns HTTP 400 or 500 (validation error)

### Test 15: Reject Negative on Tax Account
- [ ] Try negative on designated tax account:
  ```bash
  curl -X POST "$BASE_URL/ledger/entries" \
    -H "Content-Type: application/json" \
    -H "x-test-org-id: $ORG_ID" \
    -H "x-test-user-id: $USER_ID" \
    -H "Idempotency-Key: invalid-negative-tax" \
    -d "{
      \"accountId\": \"$TAX_ID\",
      \"periodId\": \"$PERIOD_ID\",
      \"entryType\": \"PAYGW_WITHHELD\",
      \"amountCents\": -5000,
      \"description\": \"Should fail\"
    }"
  ```
- [ ] Verify: Returns HTTP 422 with error message

### Test 16: Reject Zero Amount
- [ ] Try posting zero:
  ```bash
  curl -X POST "$BASE_URL/ledger/entries" \
    -H "Content-Type: application/json" \
    -H "x-test-org-id: $ORG_ID" \
    -H "x-test-user-id: $USER_ID" \
    -H "Idempotency-Key: invalid-zero" \
    -d "{
      \"accountId\": \"$OPERATING_ID\",
      \"periodId\": \"$PERIOD_ID\",
      \"entryType\": \"ADJUSTMENT\",
      \"amountCents\": 0,
      \"description\": \"Should fail\"
    }"
  ```
- [ ] Verify: Returns error (amount cannot be zero)

---

## Integration Tests: Phase A + B

### Test 17: Lock Period with Entries
- [ ] Lock period:
  ```bash
  curl -X POST "$BASE_URL/periods/$PERIOD_ID/lock" \
    -H "x-test-org-id: $ORG_ID" \
    -H "x-test-user-id: $USER_ID" | jq
  ```
- [ ] Verify: `period.status` = "LOCKED"
- [ ] Verify: `snapshot.rootHash` present
- [ ] Save hash as `HASH_2`

### Test 18: Reject Posting to Locked Period
- [ ] Try posting to locked period:
  ```bash
  curl -X POST "$BASE_URL/ledger/entries" \
    -H "Content-Type: application/json" \
    -H "x-test-org-id: $ORG_ID" \
    -H "x-test-user-id: $USER_ID" \
    -H "Idempotency-Key: invalid-locked" \
    -d "{
      \"accountId\": \"$OPERATING_ID\",
      \"periodId\": \"$PERIOD_ID\",
      \"entryType\": \"ADJUSTMENT\",
      \"amountCents\": 1000,
      \"description\": \"Should fail\"
    }"
  ```
- [ ] Verify: Returns HTTP 422 (cannot post to locked period)

### Test 19: Verify Different Snapshot Hashes
- [ ] Compare hashes:
  ```bash
  echo "First lock:  $HASH_1"
  echo "Second lock: $HASH_2"
  ```
- [ ] Verify: Hashes are different (period had no entries first time, has 3 entries second time)

---

## Database Inspection

### Test 20: Inspect Database Directly
- [ ] Connect to database:
  ```bash
  docker exec -it clearcompliance-postgres psql -U postgres -d clearcompliance_dev
  ```

- [ ] Query periods:
  ```sql
  SELECT id, "periodType", status, version, "lockedAt"
  FROM periods
  WHERE "organisationId" = 'org-manual-test'
  ORDER BY "createdAt" DESC;
  ```

- [ ] Query accounts:
  ```sql
  SELECT id, code, name, "accountType", "isDesignatedTaxAccount"
  FROM accounts
  WHERE "organisationId" = 'org-manual-test'
  ORDER BY code;
  ```

- [ ] Query ledger entries:
  ```sql
  SELECT id, "entryType", "amountCents", description, "postedAt"
  FROM ledger_entries
  WHERE "organisationId" = 'org-manual-test'
  ORDER BY "postedAt";
  ```

- [ ] Query snapshots:
  ```sql
  SELECT "periodId", "rootHash", "createdAt"
  FROM period_snapshots
  WHERE "periodId" IN (
    SELECT id FROM periods WHERE "organisationId" = 'org-manual-test'
  )
  ORDER BY "createdAt";
  ```

- [ ] Exit: `\q`

---

## ✅ Testing Complete!

If all checkboxes are checked, Phase A + B are working correctly!

**Next:** Proceed to Phase C (Global Idempotency + Dedup)
