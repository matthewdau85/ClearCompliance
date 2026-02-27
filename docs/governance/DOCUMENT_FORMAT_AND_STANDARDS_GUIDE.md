# Document Format and Standards Guide

> **Last verified:** 24 February 2026 | **Codebase:** v1.42.0 | **Status:** New document

**Document ID:** DFS-001
**Version:** 1.0
**Classification:** Internal
**Owner:** Compliance Lead
**Approved By:** Executive Leadership
**Effective Date:** 2026-02-24
**Next Review:** 2026-08-24

---

## 1. Purpose

This document defines the mandatory file format, naming conventions, header structure, and content standards for all ClearCompliance documentation. It ensures consistency, auditability, and compliance with the standards we target: ISO 27001:2022, SOC 2 Type II, ATO DSP OSF, and Australian Privacy Act 1988.

## 2. Why Markdown (`.md`)

All ClearCompliance documents use **Markdown** (`.md`) format. This is a deliberate architectural decision.

### 2.1 Rationale

| Reason | Explanation |
|--------|-------------|
| **Version control** | Markdown is plain text, enabling full `git diff` visibility on every change. ISO 27001 Clause 7.5 and SOC 2 CC8.1 require documented change history — git provides this automatically for `.md` files. Binary formats (Word, PDF) produce opaque diffs. |
| **Tamper evidence** | Every document change produces a git commit with SHA hash, author, timestamp, and diff. This creates an immutable audit trail equivalent to document management systems costing $50K+/year. |
| **Accessibility** | Markdown renders natively on GitHub, in VS Code, in CI pipelines, and in any text editor. No proprietary software required. Auditors, investors, and regulators can read documents via the GitHub web UI without any special tools. |
| **Automation** | Markdown enables automated validation: grep for stale metrics, lint for structure, CI checks for completeness. The bulk metric update (96 files, commit 2d06198) would have been impossible with Word documents. |
| **Portability** | Markdown converts losslessly to PDF (via pandoc), HTML, DOCX, and EPUB. When a standard requires a specific output format (e.g., PDF evidence packs for ATO), we generate from the Markdown source. |
| **Co-location with code** | Documents live alongside the code they describe. When code changes, the relevant documentation is in the same commit, same PR, same review. This prevents doc drift — the #1 cause of stale documentation. |
| **Long-term durability** | Plain text files are readable in perpetuity. No risk of format obsolescence, licence expiry, or vendor lock-in. |

### 2.2 When Other Formats Are Acceptable

| Format | When to Use | Example |
|--------|------------|---------|
| **PDF** | Final signed copies for external parties (auditors, ATO, investors). Generate from Markdown source. | Signed evidence packs, auditor reports |
| **XLSX/CSV** | Financial models requiring live calculations. Keep Markdown summary alongside. | Financial projections (FM-001) |
| **PNG/SVG** | Architecture diagrams, flowcharts. Embed in Markdown via `![alt](path)`. | System overview diagrams |
| **JSON** | Machine-readable artefacts (SBOM, OpenAPI spec). Keep Markdown companion doc. | `sbom.json`, `openapi.json` |

**Rule:** The Markdown version is always the **source of truth**. Other formats are generated outputs or companions.

---

## 3. File Naming Conventions

### 3.1 Rules

| Rule | Convention | Example |
|------|-----------|---------|
| **Governance/compliance policies** | `kebab-case.md` (lowercase, hyphens) or `UPPER_SNAKE_CASE.md` | `privacy-policy.md`, `INCIDENT_AND_BREACH_RESPONSE_PLAN.md` |
| **Assessments/reports** | `UPPER_SNAKE_CASE.md` | `COMPREHENSIVE_ASSESSMENT_2026.md` |
| **Legal documents** | `UPPER_SNAKE_CASE.md` | `TERMS_OF_USE.md`, `DATA_PROCESSING_AGREEMENT.md` |
| **Executive/investor docs** | `UPPER_SNAKE_CASE.md` or `kebab-case.md` | `INVESTOR-EVALUATION.md`, `board-briefing.md` |
| **Operational guides** | `UPPER_SNAKE_CASE.md` for guides, `kebab-case.md` for plans | `OPERATIONS.md`, `dr-testing-plan.md` |
| **Templates** | Suffix with `_TEMPLATE` or `_template` | `SLA_TEMPLATE.md`, `postmortem-template.md` |
| **ADRs** | `NNNN-title.md` (4-digit prefix) | `0001-tech-stack.md` |
| **Date-specific** | Suffix with `_YYYY-MM-DD` | `REPO_HEALTH_AUDIT_2026-02-15.md` |

### 3.2 Directory Structure

```
docs/
├── adr/              # Architecture Decision Records
├── architecture/     # System design, data flows, API reference
├── assessments/      # Audits, gap analyses, readiness reports
├── assurance/        # Risk assessment, quality assurance
├── audit/            # Formal audit reports and evidence
├── compliance/       # Regulatory mappings (ISO, SOC 2, DSP, Privacy)
├── csf/              # Crowd-sourced funding campaign materials
│   ├── campaign/     # Birchal campaign copy
│   ├── data-room/    # Due diligence documents
│   └── investor-comms/ # Communication templates
├── executive/        # Board briefings, investor docs, roadmaps
├── governance/       # Policies (security, access, HR, vendor, DR)
├── internal/         # Trade secrets, internal-only materials
├── legal/            # Terms, DPA, EULA, patent
├── marketing/        # Pricing, copy, partner proposals
├── operations/       # Deployment, monitoring, migrations, runbooks
│   └── postmortems/  # Incident postmortems
├── runbooks/         # Operational runbooks (backup, scaling, failover)
└── security/         # Threat model, auth, crypto, pentest, SBOM
```

---

## 4. Document Header Standards

Every document must have a header block immediately after the H1 title. The exact format depends on the document category.

### 4.1 Standard Policy/Governance Header

Used for: governance policies, compliance documents, legal documents, security policies.

```markdown
# Document Title

> **Last verified:** DD Month YYYY | **Codebase:** vX.Y.Z | **Status:** Content verified

**Document ID:** XXX-001
**Version:** 1.0
**Classification:** Internal | Confidential | Commercial-in-Confidence
**Owner:** [Role, not person name]
**Approved By:** Executive Leadership
**Effective Date:** YYYY-MM-DD
**Next Review:** YYYY-MM-DD

---
```

**Field definitions:**

| Field | Required | Format | Notes |
|-------|----------|--------|-------|
| Document ID | **Yes** | `XXX-001` (3-letter prefix + serial) | Unique across all docs. See §4.5 for prefix registry. |
| Version | **Yes** | SemVer `MAJOR.MINOR` | Increment MINOR for content changes, MAJOR for structural rewrites. |
| Classification | **Yes** | One of: `Internal`, `Confidential`, `Commercial-in-Confidence` | See §4.4. |
| Owner | **Yes** | Role title, not person name | e.g., "CISO", "Compliance Lead", "Engineering Lead" |
| Approved By | **Yes** | Role or body | e.g., "Executive Leadership", "Board" |
| Effective Date | **Yes** | `YYYY-MM-DD` | Date the document became effective |
| Next Review | **Yes** | `YYYY-MM-DD` | Must be within 12 months of Effective Date |

### 4.2 Assessment/Report Header

Used for: assessments, audits, point-in-time reports.

```markdown
# Assessment Title

> **Last verified:** DD Month YYYY | **Codebase:** vX.Y.Z | **Status:** Content verified

| Field | Value |
|-------|-------|
| **Document ID** | QA-XXX-001 |
| **Version** | 1.0 |
| **Date** | YYYY-MM-DD |
| **Classification** | Internal |
| **Author** | ClearCompliance Engineering |
| **Review Cadence** | Quarterly / Annual / One-time |
| **Applicable Standards** | ISO 27001, SOC 2, etc. |
```

### 4.3 Template Header

Used for: templates (postmortem, investor comms, financial models).

```markdown
# Template Title

> **Last verified:** DD Month YYYY | **Status:** Template — not version-specific

**Document ID:** XXX-001
**Version:** 1.0
**Classification:** Internal
**Owner:** [Role]
```

### 4.4 Classification Levels

| Level | Meaning | Distribution | Examples |
|-------|---------|-------------|---------|
| **Internal** | For ClearCompliance personnel only | Staff, contractors, auditors (under NDA) | Policies, procedures, security docs |
| **Confidential** | Sensitive business or technical data | Named individuals with need-to-know | Risk assessments, pentest results, trade secrets |
| **Commercial-in-Confidence** | Commercially sensitive | Investors under NDA, board members | Financial models, pitch deck, valuation |
| **Public** | Suitable for unrestricted distribution | Anyone | Terms of Use, Privacy Policy (when published on website) |

### 4.5 Document ID Prefix Registry

| Prefix | Category | Example |
|--------|----------|---------|
| ISP | Information Security Policy | ISP-001 |
| RMF | Risk Management Framework | RMF-001 |
| RTP | Risk Treatment Plan | RTP-001 |
| ISMS | ISMS Scope / Management System | ISMS-001 |
| ISO | ISO-related Objectives | ISO-001 |
| SMR | Security Metrics Report | SMR-001 |
| IAP | Internal Audit Programme | IAP-001 |
| MRR | Management Review Records | MRR-001 |
| DSP | Digital Service Provider | DSP-001 |
| SSD | SOC 2 System Description | SSD-001 |
| SPL | Sub-processor List | SPL-001 |
| TOU | Terms of Use | TOU-001 |
| DPA | Data Processing Agreement | DPA-001 |
| EULA | End User Licence Agreement | EULA-001 |
| SLA | Service Level Agreement | SLA-001 |
| PP | Privacy Policy | PP-001 |
| DSAR | Data Subject Access Request | DSAR-001 |
| EHB | Employee Handbook | EHB-001 |
| CMX | Competency Matrix | CMX-001 |
| SAT | Security Awareness Training | SAT-001 |
| CSP | Cloud Security Policy | CSP-001 |
| CMP | Configuration Management Policy | CMP-001 |
| PTR | Pentest Results | PTR-001 |
| SBOM | Software Bill of Materials | SBOM-001 |
| PMT | Postmortem Template | PMT-001 |
| APR | ATO Product Register | APR-001 |
| PD | Pitch Deck | PD-001 |
| FM | Financial Model | FM-001 |
| INS | Insurance Coverage | INS-001 |
| DFS | Document Format Standards | DFS-001 |
| GOV-IR | Governance - Incident Response | GOV-IR-001 |
| QA-RA | QA - Risk Assessment | QA-RA-001 |
| ADR | Architecture Decision Record | ADR-0001 through ADR-NNNN |

---

## 5. Content Structure Standards

### 5.1 Standard Policy Structure (ISO 27001 / SOC 2)

All governance and compliance policy documents should follow this section structure:

```
1. Purpose          — Why this document exists, what standards it supports
2. Scope            — What/who it covers, inclusions and exclusions
3. Definitions      — Key terms (optional, include if jargon-heavy)
4. Policy Statements / Requirements  — The actual policy content
5. Roles and Responsibilities        — Who does what
6. Procedures       — Step-by-step processes (if applicable)
7. Monitoring and Review             — How compliance is measured
8. Related Documents                 — Cross-references
9. Document History                  — Version changelog
```

**Why this structure:** ISO 27001 Clause 7.5.2 requires documents to have "appropriate identification and description (e.g., title, date, author, reference number)" and be "in appropriate format." SOC 2 auditors expect consistent policy structure to verify control coverage. The numbered section structure enables precise cross-referencing (e.g., "per ISP-001 §4.3").

### 5.2 Assessment/Report Structure

```
1. Executive Summary / Overview
2. Scope and Methodology
3. Findings (tables with severity/priority)
4. Analysis / Discussion
5. Recommendations / Action Items
6. Appendices
```

### 5.3 Template Structure

Templates should include:

- Clear instructions in italics or blockquotes explaining how to fill in each section
- Example content showing the expected level of detail
- `[PLACEHOLDER: description]` markers for fields requiring specific input
- A "How to Use This Template" section at the top

### 5.4 Legal Document Structure

Legal documents follow their own conventions per Australian contract law:

```
1. Parties / Definitions
2. Scope / Subject Matter
3. Obligations of Each Party
4. Representations and Warranties
5. Liability and Indemnification
6. Term and Termination
7. General Provisions (governing law, dispute resolution, entire agreement)
8. Schedules / Annexes
```

**Important:** Legal documents in this repository are **drafts** intended to be reviewed and finalised by a qualified Australian solicitor before execution. They are templates, not legal advice.

---

## 6. Standard-Specific Format Requirements

### 6.1 ISO 27001:2022 — Documented Information Requirements

ISO 27001 Clause 7.5 specifies that documented information must:

| Requirement | How We Comply |
|-------------|---------------|
| Be identified and described (title, date, author, reference number) | Document ID, version, date, owner in header block |
| Be in appropriate format (language, software version, graphics) and media | Markdown with consistent structure, rendered via GitHub/pandoc |
| Be reviewed and approved for suitability and adequacy | "Approved By" field + git commit history |
| Be controlled: available where needed, adequately protected | Git access controls, classification labels, branch protection |
| Be version controlled with changes identifiable | Git history, version field, Document History section |
| Be retained and preserved (legibility, retrieval, protection from loss) | Git repository with remote backup, immutable commit history |
| Have retention and disposition defined | Per data-retention-policy.md (DRP-001) |

**Mandatory ISO 27001 documents** must include:
- Cross-reference to the specific ISO 27001 clause they satisfy (e.g., "This document satisfies Clause 6.1.3")
- Review cycle no longer than 12 months
- "Document History" section tracking all changes

### 6.2 SOC 2 — Trust Services Criteria Documents

SOC 2 auditors expect:

| Expectation | How We Comply |
|-------------|---------------|
| Policies are formally approved | "Approved By" + git commit as approval evidence |
| Policies are communicated to relevant personnel | Classification field determines distribution; stored in shared repo |
| Policies are reviewed at defined intervals | "Next Review" field, review cadence in header |
| Policies support the entity's commitments | "Purpose" section maps to Trust Services Criteria (CC1-CC9, A, PI, C, P) |
| Evidence of control operating effectiveness | Monitoring sections, metrics, audit trail via git |

**SOC 2 System Description** (SSD-001) must follow the AICPA Section III format with specific headings: Overview, Services, Commitments, System Components, Boundaries, User Entity Controls, Subservice Organisations.

### 6.3 ATO DSP OSF Documents

ATO Digital Service Provider documents must:

| Requirement | How We Comply |
|-------------|---------------|
| Map controls to DSP OSF domains (D1-D11) | DSP-001 mapping matrix |
| Demonstrate independent certification (SOC 2 or ISO 27001) | Certification artefacts when obtained |
| Show evidence of ongoing security testing | Pentest results (PTR-001), vulnerability management |
| Demonstrate data protection for taxpayer information | TFN Handling Policy, encryption, tenant isolation docs |

### 6.4 Australian Privacy Act 1988 / APPs

Privacy-related documents must:

| Requirement | How We Comply |
|-------------|---------------|
| Privacy policy publicly available and up to date (APP 1) | PP-001, published to website at launch |
| Describe types of information collected, how, and why | PP-001 §3-5, Data Handling Policy |
| Include TFN handling in accordance with Privacy (Tax File Number) Rule 2015 | Dedicated TFN_HANDLING_POLICY.md |
| Have data breach response procedures (NDB scheme) | INCIDENT_AND_BREACH_RESPONSE_PLAN.md |
| Provide individuals access and correction procedures (APPs 12-13) | DSAR-001 |

### 6.5 CSF / Corporations Act Documents

Crowd-sourced funding documents must:

| Requirement | Format | Notes |
|-------------|--------|-------|
| CSF Offer Document | Per Corporations Act Part 6D.3A, ASIC RG 261 | Must be reviewed by qualified lawyer before publication |
| Risk disclosure | Plain English, specific to the business | Not generic boilerplate |
| Financial statements | Must be prepared/reviewed by qualified accountant | Cannot be self-prepared Markdown |
| Cap table | Must reflect actual share structure | Legal verification required |

---

## 7. Verification and Currency Headers

Every document must include a verification blockquote immediately after the H1 title:

### 7.1 Standard Documents (tied to codebase version)

```markdown
> **Last verified:** DD Month YYYY | **Codebase:** vX.Y.Z | **Status:** Content verified
```

### 7.2 Templates (not tied to codebase version)

```markdown
> **Last verified:** DD Month YYYY | **Status:** Template — not version-specific
```

### 7.3 Status Values

| Status | Meaning |
|--------|---------|
| `Content verified` | Document reviewed and confirmed accurate against stated codebase version |
| `New document` | Newly created, not yet reviewed by a second party |
| `Needs update` | Known to contain stale information; update pending |
| `Superseded` | Replaced by a newer document (link to replacement) |
| `Template — not version-specific` | Template content not tied to a specific codebase version |
| `Draft` | Work in progress, not yet approved |

---

## 8. Markdown Style Rules

### 8.1 Formatting

| Element | Convention | Example |
|---------|-----------|---------|
| Headings | ATX style (`#`), one blank line before/after | `## 2. Scope` |
| Section numbering | Arabic numerals, hierarchical | `## 3. Policy`, `### 3.1 Access Control` |
| Tables | Pipe tables with header row | See any table in this document |
| Lists | Hyphens (`-`) for unordered, numbers for ordered | |
| Bold | For emphasis on key terms, field names | `**Document ID:**` |
| Code | Backticks for inline code, fenced blocks for multi-line | `` `git commit` `` |
| Links | Relative paths for internal docs | `[ISP-001](../governance/information-security-policy.md)` |
| Line length | No hard wrap; let renderer handle wrapping | Paragraphs are single long lines |
| Trailing whitespace | None | |
| Final newline | Single newline at end of file | |

### 8.2 Language

| Rule | Standard |
|------|---------|
| **Spelling** | Australian English (`organisation`, `licence` (noun), `authorise`, `colour`) |
| **Date format** | `DD Month YYYY` in prose (e.g., `24 February 2026`), `YYYY-MM-DD` in metadata fields |
| **Tone** | Professional, precise, declarative. Active voice preferred. |
| **Jargon** | Define on first use or in Definitions section |
| **Acronyms** | Spell out on first use: "Business Activity Statement (BAS)" |
| **Currency** | `AUD` or `$` with `AU` prefix if ambiguous |
| **Legal hedging** | Avoid absolute guarantees. Use "designed to", "intended to", "aims to". |

---

## 9. Review and Maintenance

### 9.1 Review Cadence

| Document Type | Review Cycle | Trigger for Unscheduled Review |
|---------------|-------------|-------------------------------|
| Security policies | 6 months | Security incident, regulatory change, architecture change |
| Compliance mappings | 12 months | Standard version update (e.g., ISO 27001:2025), audit finding |
| Legal documents | 12 months | Legislative change, new product feature, legal advice |
| Assessments/reports | As needed | Significant codebase change, milestone |
| Templates | 12 months | Process change |
| Executive/investor docs | Before each fundraise | Market change, metric update |

### 9.2 Review Process

1. **Owner** reviews document against current codebase metrics (per ASSESSMENT_CURRENCY_REPORT)
2. **Owner** updates content, bumps version, updates "Last verified" header
3. **Approver** reviews changes via git diff
4. **Commit** with conventional commit message: `docs: update [doc-id] for vX.Y.Z`
5. **Verification** header updated to current date and codebase version

### 9.3 Bulk Metric Updates

When codebase metrics change significantly (new features, major version):
1. Run automated grep sweep for stale values (per STALE_DOCUMENTATION_REGISTER methodology)
2. Update all affected documents in a single batch commit
3. Update ASSESSMENT_CURRENCY_REPORT with current ground truth values

---

## 10. Related Documents

| Document | ID | Relevance |
|----------|-----|-----------|
| Information Security Policy | ISP-001 | Master security policy, references this guide |
| Assessment Currency Report | — | Tracks metric currency across all docs |
| Stale Documentation Register | — | Historical record of metric corrections |
| Data Retention Policy | — | Retention periods for documented information |
| Change Management Policy | — | Change control for document updates |

---

## 11. Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-02-24 | ClearCompliance Engineering | Initial version |
