# ADR-0012: API Versioning Strategy

## Status

Proposed

## Context

ClearCompliance currently serves all API endpoints under the `/v1/` URI prefix. As the product matures and breaking changes become necessary (e.g., restructured BAS response payloads, changed authentication flows), we need a strategy to evolve the API without breaking existing integrations.

Options considered:
1. **URI prefix versioning** (`/v1/`, `/v2/`) — simple, explicit, widely understood
2. **Header-based versioning** (`Accept: application/vnd.clearcompliance.v2+json`) — cleaner URIs but harder to test and document
3. **Query parameter versioning** (`?version=2`) — simple but conflates versioning with parameters

## Decision

- Use URI prefix versioning (`/v1/`, `/v2/`, etc.)
- When `v2` ships, maintain `v1` with a `Sunset` response header per RFC 8594 during a 6-month overlap period
- After the sunset period, `v1` returns `410 Gone` with a migration guide URL
- No content negotiation for MVP — one representation per version
- Version-specific route files: `routes/v1/*.ts`, `routes/v2/*.ts`

## Consequences

- Simple and explicit — clients know exactly which version they target
- 6-month overlap gives integrators time to migrate
- Maintaining two versions simultaneously increases testing surface
- `Sunset` header allows automated tooling to detect upcoming deprecations
- Route file organisation keeps version-specific code isolated
