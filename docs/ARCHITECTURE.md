# Architecture (MVP)

## High-level
ClearCompliance / APGMS is a prototype, Australia-only control plane for PAYGW/GST obligations.
It enforces deterministic calculations, period locking, and regulator-grade evidence packs.

## MVP components (planned)
- Webapp (React)
- API gateway (Fastify)
- Shared contracts (Zod schemas + types)
- Tax engine (deterministic)
- Ledger (invariant-checked)
- Evidence pack generator + verifier
- Mock connectors (normalized events)

## Multi-tenant model (MVP)
- Server enforces org scoping for all queries.
- No endpoint accepts orgId from clients.
- Tenant isolation tests exist.
