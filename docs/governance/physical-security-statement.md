# Physical Security Statement

**Document ID:** PSS-001
**Version:** 1.0
**Classification:** Internal
**Owner:** Operations Lead
**Effective Date:** 2026-02-06
**Next Review:** 2026-08-06

---

## 1. Purpose

This statement documents the physical security posture of the ClearCompliance APGMS platform. As a cloud-native SaaS application, ClearCompliance relies on the shared responsibility model where physical infrastructure security is provided by the cloud hosting provider.

This statement supports:
- ATO DSP OSF Domain D4 (Physical Security)
- ISO 27001 Annex A.7 (Physical Controls)
- SOC 2 CC6.4 (Physical Access)

## 2. Hosting Model

ClearCompliance APGMS is deployed on cloud infrastructure. The platform does not operate physical data centres, server rooms, or on-premises infrastructure.

| Component | Hosting | Location |
|-----------|---------|----------|
| API Gateway | Cloud container service | Australian region |
| Webapp | Cloud CDN / container service | Australian region |
| PostgreSQL Database | Cloud managed database | Australian region |
| Backups | Cloud object storage | Australian region |
| CI/CD Pipeline | GitHub Actions | GitHub-managed infrastructure |

## 3. Shared Responsibility Model

| Security Domain | Cloud Provider Responsibility | ClearCompliance Responsibility |
|-----------------|------------------------------|-------------------------------|
| **Physical facility security** | Data centre perimeter, access controls, surveillance, environmental controls | Verify provider certifications |
| **Hardware security** | Server procurement, maintenance, disposal, hardware encryption | N/A |
| **Network infrastructure** | Network isolation, DDoS protection, physical network security | Virtual network configuration, security groups |
| **Environmental controls** | Power, cooling, fire suppression, flood protection | N/A |
| **Physical media disposal** | Secure media sanitisation per NIST 800-88 | Cryptographic erasure of data before decommission |
| **Compliance certifications** | Maintain ISO 27001, SOC 2, and relevant physical security certifications | Verify certifications annually; document in vendor register |

## 4. Cloud Provider Security Requirements

ClearCompliance requires the following certifications from its cloud hosting provider:

| Certification | Purpose |
|---------------|---------|
| ISO 27001 | Information security management system |
| SOC 2 Type II | Trust services criteria (Security, Availability) |
| ISO 27017 | Cloud-specific security controls |
| ISO 27018 | Protection of PII in public clouds |
| IRAP (preferred) | Australian government information security assessment |

### Major Cloud Providers — Certification Status

| Provider | ISO 27001 | SOC 2 | ISO 27017 | ISO 27018 | IRAP | AU Region |
|----------|-----------|-------|-----------|-----------|------|-----------|
| AWS | Yes | Yes | Yes | Yes | Yes | ap-southeast-2 (Sydney) |
| Google Cloud | Yes | Yes | Yes | Yes | Yes | australia-southeast1 (Sydney) |
| Azure | Yes | Yes | Yes | Yes | Yes | Australia East (Sydney) |

## 5. Data Residency

All ClearCompliance data is stored within Australian data centre regions to comply with:
- Privacy Act 1988 APP 8 (Cross-border disclosure)
- ATO DSP requirements for data sovereignty
- Client expectations for Australian data residency

No data is replicated to or processed in non-Australian regions.

## 6. Physical Access to Development

### Developer Workstations
- Developers use personal or company-issued workstations
- Full disk encryption required on all devices accessing ClearCompliance code or data
- Screen lock required when unattended (max 5 minutes)
- No production data stored on developer workstations

### No On-Premises Infrastructure
ClearCompliance does not maintain:
- Physical server rooms
- On-premises network equipment
- Physical backup storage
- Physical document archives

All infrastructure is cloud-managed; all documentation is digital.

## 7. Verification

ClearCompliance verifies cloud provider physical security controls through:
1. Annual review of provider SOC 2 Type II reports
2. Verification of current ISO 27001 certification
3. Monitoring provider security advisories and incident notifications
4. Documentation in the Vendor Register (VMP-001)

## 8. Related Documents

| Document | Reference |
|----------|-----------|
| Vendor Management Policy | VMP-001 |
| Information Security Policy | ISP-001 |
| Deployment Guide | `docs/operations/deployment.md` |
| DSP OSF Mapping | DSP-001 (Domain D4) |

## 9. Review and Approval

| Action | Name | Role | Date |
|--------|------|------|------|
| Drafted | — | Operations Lead | 2026-02-06 |
| Reviewed | — | CISO | Pending |
| Approved | — | Executive | Pending |

---

*Physical Security Statement v1.0 — ClearCompliance Pty Ltd*
*Document ID: PSS-001*
