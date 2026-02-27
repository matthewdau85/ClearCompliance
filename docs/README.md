# ClearCompliance Documentation

280 active documents across 20 categories covering architecture, security, compliance, governance, operations, and more.

## Start Here

- **[INDEX.md](INDEX.md)** — Full documentation index with every document listed
- **[QUICKSTART.md](QUICKSTART.md)** — Get running in 5 minutes (Docker, local dev, or desktop app)
- **[USER_GUIDE.md](USER_GUIDE.md)** — End-user guide for the webapp

## Key Documents

| Need | Document |
|------|----------|
| System architecture | [architecture/ARCHITECTURE.md](architecture/ARCHITECTURE.md) |
| API endpoints (~158) | [architecture/API_REFERENCE.md](architecture/API_REFERENCE.md) |
| Security and auth | [security/auth-model.md](security/auth-model.md) |
| Threat model | [security/threat-model.md](security/threat-model.md) |
| RBAC permissions | [security/permissions.md](security/permissions.md) |
| Deployment | [operations/deployment.md](operations/deployment.md) |
| Operational runbooks | [operations/runbooks.md](operations/runbooks.md) |
| Incident response | [governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md](governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md) |
| Demo guide | [demo/DEMO_GUIDE.md](demo/DEMO_GUIDE.md) |
| Desktop app | [operations/DISTRIBUTION.md](operations/DISTRIBUTION.md) |
| Windows installer | [operations/WINDOWS_INSTALLER.md](operations/WINDOWS_INSTALLER.md) |
| Mobile apps | [operations/MOBILE_APPS.md](operations/MOBILE_APPS.md) |

## Authority Rules

- **[security/CRYPTO_CANONICALIZATION.md](security/CRYPTO_CANONICALIZATION.md)** is the authoritative canonicalisation and hashing specification. Other docs should reference it, not restate it.
- **[security/threat-model.md](security/threat-model.md)** is the single threat model (STRIDE methodology, 19 threats).
- **[governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md](governance/INCIDENT_AND_BREACH_RESPONSE_PLAN.md)** is the single incident response plan (GOV-IR-001).

## Learning Notes

The docs/learning/*.txt study-note artifacts are local reference files and are ignored by git.
Keep only canonical project documentation in tracked markdown files.
