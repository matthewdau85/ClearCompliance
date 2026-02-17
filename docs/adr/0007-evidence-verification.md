# ADR-0007: Evidence Verification

## Status

Accepted

## Context

Evidence packs are exported for regulatory review. Recipients need confidence that the data hasn't been altered since export.

## Decision

- Provide a verify command that validates evidence pack integrity
- Include a manifest with SHA-256 checksums for each file in the pack
- Signature placeholder for future cryptographic signing

## Consequences

- Recipients can independently verify pack integrity without system access
- Manifest-based verification is simple and portable
- Cryptographic signing deferred to post-MVP but the manifest structure supports it
