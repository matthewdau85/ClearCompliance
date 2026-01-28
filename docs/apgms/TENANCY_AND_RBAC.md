# Tenancy and RBAC

## Tenancy rules (MVP)
- Tenant identity is derived from session/token, not client input.
- Every query is server-scoped by tenantId.
- Cross-tenant access must be denied and tested.

## RBAC (capabilities)
Suggested capabilities:
- PERIOD_LOCK
- EVIDENCE_GENERATE
- REGULATOR_TOKEN_CREATE
- CONNECTOR_SECRET_MANAGE
- AUDIT_VIEW
- TENANT_ADMIN

## Test requirements
- Create two tenants with distinct data
- Assert tenant A cannot read tenant B evidence or ledger
- Assert regulator token for A cannot access B