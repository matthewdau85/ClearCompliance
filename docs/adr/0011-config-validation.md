# ADR-0011: Config Validation

## Status

Accepted

## Context

Application configuration (database URLs, API keys, feature flags) must be validated at startup. Missing or malformed config should fail fast rather than cause runtime errors.

## Decision

- Use Zod schema for config validation
- Validate all configuration on startup before initialising services
- Fail fast with clear error messages listing missing/invalid fields
- Print redacted config summary on successful validation

## Consequences

- Eliminates "config typo in production" class of incidents
- Startup is slightly slower due to validation, but catches issues immediately
- Config schema serves as documentation of all supported configuration
