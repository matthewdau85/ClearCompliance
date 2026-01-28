# Connectors and Normalization

## Why normalization matters
Tax and ledger computation must be driven by a stable internal event contract.
Connectors (bank/payroll/POS/invoicing) are adapters producing normalized events.

## Normalized event contract (suggested)
- eventId (uuid)
- occurredAt (timestamp)
- source (bank/payroll/pos/invoice)
- sourceId (provider event id)
- tenantId (server-added)
- amount (integer cents)
- currency (AUD)
- category (income/expense/wages/gst)
- metadata (no secrets)

## Idempotency
- eventId or idempotencyKey used to deduplicate ingestion.

## Demo requirements
- Provide a deterministic seed pack of events
- Show replay produces no duplicates
- Show same obligations/hashes on repeated runs