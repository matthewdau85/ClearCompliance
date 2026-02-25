# Customer Data Segregation Architecture

**Document ID:** CDS-001
**Version:** 1.0
**Classification:** Internal
**Owner:** Security Architect
**Effective Date:** 2026-02-06
**Next Review:** 2026-08-06

---

## 1. Purpose

This document formalises the multi-tenant data segregation architecture of the ClearCompliance APGMS platform. It describes the technical controls that ensure complete isolation between client organisations' data, preventing any cross-tenant data access.

This document supports:
- ATO DSP OSF Domain D6 (Access Control)
- ISO 27001 Annex A.5.15, A.8.3 (Access Control, Information Access Restriction)
- SOC 2 CC6.1, CC6.3 (Logical Access, Access Removal)

## 2. Tenancy Model

ClearCompliance uses a **shared database, shared schema** multi-tenancy model with **application-level isolation enforced by Prisma middleware**.

```
┌─────────────────────────────────────────────┐
│              PostgreSQL Database              │
│                                              │
│  ┌──────────────────────────────────────┐   │
│  │          Shared Schema                │   │
│  │                                       │   │
│  │  ┌─────────┐  ┌─────────┐           │   │
│  │  │  Org A  │  │  Org B  │  ...       │   │
│  │  │  Data   │  │  Data   │           │   │
│  │  └─────────┘  └─────────┘           │   │
│  │                                       │   │
│  │  Every row has organisationId FK      │   │
│  └──────────────────────────────────────┘   │
│                                              │
│  Prisma Middleware auto-filters all queries   │
│  by organisationId from auth context         │
└─────────────────────────────────────────────┘
```

## 3. Isolation Controls

### 3.1 Prisma Tenant Isolation Middleware

Location: `apps/api-gateway/src/prisma.ts`

The middleware intercepts all Prisma operations and automatically injects the `organisationId` filter:

| Operation | Middleware Action |
|-----------|-------------------|
| `create` | Injects `organisationId` into the data payload |
| `createMany` | Injects `organisationId` into each record |
| `findFirst` / `findMany` | Adds `where.organisationId` filter |
| `findUnique` | Adds `where.organisationId` filter |
| `update` / `updateMany` | Adds `where.organisationId` filter |
| `delete` / `deleteMany` | Adds `where.organisationId` filter |
| `count` / `aggregate` | Adds `where.organisationId` filter |

### 3.2 Isolated Models (16 total)

| Model | Has organisationId | Middleware-Scoped |
|-------|-------------------|-------------------|
| Account | Yes | Yes |
| Period | Yes | Yes |
| LedgerEntry | Yes | Yes |
| PeriodSnapshot | Yes | Yes |
| AuditLog | Yes | Yes |
| IdempotencyRecord | Yes | Yes |
| ConnectorCredential | Yes | Yes |
| Obligation | Yes | Yes |
| Alert | Yes | Yes |
| Incident | Yes | Yes |
| TaxProfile | Yes | Yes |
| RegulatorToken | Yes | Yes |
| EvidencePack | Yes | Yes |
| Allocation | Yes | Yes |
| Reconciliation | Yes | Yes |
| User | Yes | Yes |

### 3.3 Organisation ID Source

**Critical design principle:** The `organisationId` is **never** accepted from client input.

```
Request → Auth Middleware → Extract organisationId from auth context
                                    │
                           (Currently: X-Organisation-Id header)
                           (Production: JWT claim)
                                    │
                              Set in request context
                                    │
                              Prisma middleware reads from context
                                    │
                              Auto-injected into all queries
```

The client cannot override, specify, or influence which organisation's data they access. The organisation is determined solely by the authenticated session.

### 3.4 Cross-Tenant Response Behaviour

When a user attempts to access a resource belonging to another organisation:

| Scenario | Response | Reason |
|----------|----------|--------|
| User queries entity with valid ID but wrong org | **404 Not Found** | Prevents enumeration; user cannot distinguish "doesn't exist" from "exists but not yours" |
| User queries list endpoint | **Empty array** | Only their org's records are returned |
| User creates entity | **Auto-scoped** | organisationId injected from auth context |

## 4. Middleware Stack Ordering

The Prisma middleware stack is ordered to ensure correctness:

```
1. Immutability Guard
   └── Blocks update/delete on LedgerEntry + AuditLog
       (prevents tampering regardless of tenant)

2. Soft Delete Interceptor
   └── Converts delete → update(deletedAt) for:
       Account, Obligation, Alert, Incident
       (preserves data for retention compliance)

3. Tenant Isolation Filter
   └── Injects organisationId on all operations
       for 32 models (last in chain, always applied)
```

**Why this order matters:**
- Immutability is checked first — a tenant cannot bypass immutability controls
- Soft delete is applied before tenant scoping — ensures soft delete works within tenant boundaries
- Tenant isolation is last — ensures all queries are scoped regardless of what earlier middleware did

## 5. Test Evidence

### 5.1 Tenant Isolation Tests

The test suite includes dedicated tenant isolation integration tests:

| Test | Description | Location |
|------|-------------|----------|
| Cross-tenant read prevention | Org A cannot read Org B's periods, accounts, or ledger entries | `apps/api-gateway/src/routes/*.test.ts` |
| Cross-tenant write prevention | Org A cannot create entries in Org B's accounts | Route integration tests |
| 404 response verification | Cross-tenant access returns 404 (not 403) | Route integration tests |
| Regulator token scoping | Regulator token for Org A cannot access Org B data | `regulatorTokens.test.ts` |
| List endpoint scoping | List endpoints return only the authenticated org's records | Route integration tests |

### 5.2 Test Coverage

- **438 API gateway tests** include tenant isolation assertions
- Tenant isolation is tested at the route level (HTTP request → response)
- Tests create distinct organisations and verify data boundaries

## 6. Additional Isolation Measures

### 6.1 Database-Level (Defence in Depth)

- Database indexes include `organisationId` for query performance and implicit scoping
- Foreign keys enforce referential integrity within organisations
- No cross-organisation foreign keys exist in the schema

### 6.2 Application-Level

- All service functions receive `organisationId` from the auth context
- No service function accepts `organisationId` as a parameter from route handlers
- Evidence packs include `organisationId` in the manifest for verification

### 6.3 Audit Trail

- All data access and modifications are logged in the audit trail with `organisationId`
- Audit logs themselves are tenant-scoped (each org only sees their own audit events)
- Audit log immutability prevents post-hoc removal of access records

## 7. Known Limitations

| Limitation | Risk | Mitigation |
|------------|------|------------|
| Shared database (no physical isolation) | Database-level breach could expose multiple tenants | Encryption at rest; principle of least privilege for DB credentials |
| Auth context from headers (MVP) | Header spoofing possible without JWT | JWT authentication implemented (v1.3.0+); headers retained as dev/test fallback |
| No per-tenant encryption keys | Single encryption key for all tenants | Per-tenant keys planned for Phase 2+ |

## 8. Related Documents

| Document | Reference |
|----------|-----------|
| Tenancy and RBAC Specification | `docs/security/permissions.md` |
| Security Architecture | SA-001 |
| Threat Model (APGMS) | `docs/security/threat-model.md` (Scenario 3: Tenant Isolation) |
| Information Security Policy | ISP-001 |
| Privacy Impact Assessment | PIA-001 (Section 4: Cross-tenant data leakage risk) |

## 9. Review and Approval

| Action | Name | Role | Date |
|--------|------|------|------|
| Drafted | — | Security Architect | 2026-02-06 |
| Reviewed | — | Engineering Lead | Pending |
| Approved | — | CISO | Pending |

---

*Customer Data Segregation Architecture v1.0 — ClearCompliance Pty Ltd*
*Document ID: CDS-001*
