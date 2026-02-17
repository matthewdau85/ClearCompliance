# ADR-0004: Contract / Schema Validation

## Status

Accepted

## Context

API contracts need to be validated on both client and server. Inconsistent validation leads to runtime errors, security issues, and poor developer experience.

## Decision

- Use Zod for schema validation across all endpoints
- Define Zod schemas in `packages/shared/contracts`
- Share contract types between UI and API via the shared package
- Validate request bodies, query parameters, and path parameters

## Consequences

- Single source of truth for API contracts
- TypeScript type inference from Zod schemas eliminates manual type definitions
- Shared package must be rebuilt when contracts change (`tsc -b packages/shared`)
