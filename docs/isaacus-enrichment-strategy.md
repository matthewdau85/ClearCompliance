# Isaacus Enrichment Integration Strategy for APGMS

**Prepared for:** APGMS Founder
**Date:** March 2026
**Classification:** Strategic — Internal

---

## Executive Summary

APGMS already has strong deterministic tax calculation, hash-chained audit trails, and SHA-256-verified plugin integrity. What it lacks is a **machine-readable link between its internal rules and the legislative source documents those rules implement**.

Today, your plugin system hard-codes tax coefficients (NAT 1004), GST rates, super guarantee percentages, and statutory dates. A human author manually reads ATO publications, transcribes values into TypeScript, and generates SHA-256 checksums. If the ATO updates a schedule, your `atoMonitorService` detects the HTML change — but a human still must read the document, identify what changed, and manually update the plugin.

Isaacus Kanon 2 Enricher closes this gap. It converts raw legislative and regulatory documents into a structured knowledge graph of sections, entities, citations, cross-references, defined terms, and dates — with **zero hallucination risk** (it classifies tokens; it cannot generate text that wasn't in the input). This creates a verifiable chain from your internal rules back to the exact section and paragraph of the source legislation.

This document identifies seven concrete use cases, recommends an MVP, and proposes a long-term strategic vision.

---

## Use Case 1: Legislative Source Linking for Tax Plugins

### Title
Automated legislative provenance for plugin coefficient tables

### Problem Solved
Each APGMS plugin (e.g., `au-2025`) contains coefficient tables, rates, and thresholds transcribed from ATO publications (NAT 1004, NAT 3539, etc.) and legislation (ITAA 1997, SGAA 1992, FBTAA 1986). Today, the only traceability is the comment at the top of the file: `"ATO NAT 1004 coefficient formula"`. An auditor asking "which exact section of which exact version of which document produced coefficient `a=0.3277` in bracket 4 of Scale 2?" cannot get a machine-verifiable answer.

### How Isaacus Enrichment Would Work
1. Ingest ATO NAT 1004 (Schedule 1 — Statement of formulas for calculating amounts to be withheld) through Kanon 2 Enricher.
2. Enricher outputs ILGS graph: hierarchical segments (Part → Division → Schedule → Table → Row), extracted entities (coefficient values, dollar thresholds), cross-references to ITAA 1997 sections, and defined terms ("tax-free threshold", "study and training support loan").
3. Each coefficient bracket in your plugin maps to a specific `segment.id` in the enriched graph.
4. Store the mapping: `{ pluginId: "au-2025", tableId: "SCALE2_2025", coefficientIndex: 3, source: { documentId: "NAT-1004-2025", segmentId: "schedule-1.table-2.row-4", extractedAt: "2026-03-04T..." } }`.

### Integration into APGMS Architecture
- New model `LegislativeSource` in `schema.prisma`: `documentId`, `documentTitle`, `enrichedGraphHash` (SHA-256 of ILGS output), `enrichedAt`, `rawDocumentHash`.
- New model `RuleProvenance` linking `pluginId` + `tableId` + `coefficientIndex` → `LegislativeSource.segmentId`.
- New service `legislativeSourceService.ts` that calls Isaacus API, stores results, and generates provenance links.
- Evidence packs gain a new file: `legislative_provenance.json` listing every rule → source segment mapping.

### Implementation Complexity
**Medium** — requires ILGS graph storage schema, mapping logic, and evidence pack extension. No changes to tax calculation.

### Estimated Business Value
**Very High** — this is the single most differentiating capability for a compliance platform. No competitor offers machine-verifiable legislative provenance for every tax coefficient. Transforms audit defense from "trust us, we read the ATO document" to "here is the exact segment, here is the SHA-256 of the source, here is the extracted value."

### Risks and Limitations
- NAT 1004 is published as HTML/PDF. You need to extract clean text before sending to Isaacus. The `atoMonitorService` already fetches these pages — extend it to retain the raw content.
- Coefficient values inside tables may require post-processing after enrichment to match to plugin values (Isaacus extracts entities but doesn't understand they are tax coefficients without domain-specific context).
- ILGS segment IDs are per-enrichment-run; you need to store and version them alongside document versions.

---

## Use Case 2: ATO Change Detection with Structural Diff

### Title
Enrichment-powered regulatory change analysis

### Problem Solved
Your `atoMonitorService` today does a crude HTML hash comparison: if the hash changes, it fires an alert. But it cannot tell you *what* changed — was it a coefficient value, a threshold, a date, or just a formatting tweak? A human must manually compare the old and new documents.

### How Isaacus Enrichment Would Work
1. When `atoMonitorService` detects a hash change on a monitored URL, fetch both the cached previous content and the new content.
2. Enrich both versions through Kanon 2 Enricher → two ILGS graphs.
3. Diff the graphs structurally: new/removed/modified segments, changed entity values, updated cross-references, altered defined terms.
4. Generate a structured change report: "In NAT 1004 Schedule 1 Table 2, Row 4 coefficient `a` changed from `0.3277` to `0.3350`. Cross-reference to ITAA 1997 s15-2 unchanged."

### Integration into APGMS Architecture
- Extend `AtoMonitorEvent` model with `enrichedDiff` (JSONB) storing the structural diff.
- New service function `enrichAndDiffMonitorChange(monitorId, oldContent, newContent)`.
- Alert generation can now be specific: "PAYGW Scale 2 bracket 4 coefficient changed" instead of "NAT 1004 page content changed."
- Feed structured diff into `alertGeneratorService` to create targeted compliance alerts.

### Implementation Complexity
**Medium** — ILGS graph diffing needs a purpose-built comparator, but the graph structure is well-defined (segments have IDs, entities have types and values).

### Estimated Business Value
**High** — reduces human review time from hours to minutes when ATO publishes updates. Prevents missed changes that could cause incorrect withholding calculations.

### Risks and Limitations
- ATO pages contain non-regulatory content (navigation, disclaimers) that must be filtered before enrichment.
- Structural changes to the page layout (not content) may produce noise in the diff.
- Requires caching raw content on each check, increasing storage.

---

## Use Case 3: Evidence Pack Legislative Annexure

### Title
Machine-verified legislative annexures for evidence packs

### Problem Solved
Your evidence packs currently contain five files: manifest, period metadata, ledger snapshot, audit chain, and run metadata. They prove *what* the platform calculated and *that* it was internally consistent. They do not prove *why* the calculation is correct — i.e., that the rules applied match current legislation.

### How Isaacus Enrichment Would Work
1. During evidence pack generation (`EvidenceService.generateEvidencePack`), resolve the active plugin for the period.
2. For each tax type used in the period's ledger entries, look up the `RuleProvenance` records (from Use Case 1).
3. Include the enriched ILGS segments as a `legislative_annexure.json` file: for each rule applied, the exact source segment text, its structural location in the document hierarchy, the document's SHA-256 hash, and the enrichment timestamp.
4. Add `legislative_annexure.json` to the manifest with its own SHA-256 checksum.

### Integration into APGMS Architecture
- Extend `EvidenceService` to include a 6th file in the pack.
- Extend `verifyEvidencePack()` with Check 8: verify legislative annexure checksums and segment references resolve to stored enriched documents.
- Add `legislativeAnnexure` field to `EvidencePackContents` interface.

### Implementation Complexity
**Low-Medium** — mostly wiring, since Use Case 1 provides the data. The evidence pack system is already extensible.

### Estimated Business Value
**Very High** — transforms evidence packs from "internally consistent calculation records" into "self-contained compliance proofs with legislative backing." This is the kind of artifact a regulator can independently verify.

### Risks and Limitations
- Pack size increases. Consider making annexures optional or summary-only for ZIP downloads.
- Legislative source documents are Crown copyright; confirm fair dealing for compliance use.

---

## Use Case 4: Compliance Chatbot with Legislative Grounding

### Title
Isaacus-enriched context for ClearBot compliance responses

### Problem Solved
Your `aiService.ts` chatbot (`ClearBot`) answers compliance questions using organisational data (periods, balances, alerts) as context, but has no access to the actual legislative text. When a user asks "what's the HELP repayment threshold for 2025-26?", Claude answers from its training data — which may be stale or wrong. There is no way to cite the source.

### How Isaacus Enrichment Would Work
1. Pre-enrich key regulatory documents (NAT 1004, FBTAA 1986 relevant divisions, SGAA 1992 Part 3, GST Act Division 9, etc.) and store the ILGS graphs.
2. When a user asks a compliance question, use Isaacus embeddings (`kanon-2-embedder` with `task: "retrieval/query"`) to find the most relevant enriched segments.
3. Include those segments — with their structural hierarchy and legislative context — in the Claude system prompt alongside the existing org data.
4. Claude can now cite specific sections: "Per ITAA 1997 Schedule 1 Part 2-6 Table 2 Row 4, the coefficient for weekly earnings between $932 and $1,957 is a=0.3277, b=261.6702."

### Integration into APGMS Architecture
- New table `EnrichedSegment` storing segment text, hierarchy path, source document reference, and embedding vector.
- Modify `aiService.chat()` to query relevant segments via embedding similarity before constructing the system prompt.
- This is the RAG architecture — but using Isaacus embeddings (legal-domain-optimized) rather than generic embeddings, and structured ILGS segments rather than naive text chunks.

### Implementation Complexity
**Medium-High** — requires pgvector extension, embedding pipeline, retrieval logic, and prompt engineering.

### Estimated Business Value
**High** — eliminates the chatbot's biggest weakness (potential hallucination of legislative details) and adds verifiable citations. Users gain confidence that ClearBot is answering from source law, not training data.

### Risks and Limitations
- Requires maintaining an up-to-date corpus of enriched documents.
- Embedding retrieval may return irrelevant segments for ambiguous queries; needs relevance threshold tuning.
- Adds latency (enrichment → embedding → retrieval → Claude call).

---

## Use Case 5: Automated Plugin Validation Against Source Documents

### Title
Cross-verification of plugin values against enriched source documents

### Problem Solved
When a new tax year plugin is authored (e.g., `au-2026`), the values must be manually verified against ATO publications. Today this is a human review process. A transcription error in a coefficient (e.g., `0.3277` entered as `0.3377`) would pass SHA-256 checksum verification (checksums verify internal consistency, not correctness against source) and produce silently wrong withholding calculations.

### How Isaacus Enrichment Would Work
1. Enrich the authoritative ATO source document for the new financial year.
2. Extract all numeric entities from the relevant table segments (coefficients, thresholds, rates).
3. Compare extracted values against the corresponding plugin data programmatically.
4. Flag any mismatches: "Plugin `au-2026` Scale 2 bracket 4 has `a=0.3377` but NAT 1004 2026 Schedule 1 Table 2 Row 4 contains `0.3277`."

### Integration into APGMS Architecture
- New CLI command or service method: `validatePluginAgainstSource(pluginId, enrichedDocumentId)`.
- Runs as part of the plugin authoring workflow (pre-registration gate).
- Could be integrated into CI/CD: block plugin deployment if source validation fails.

### Implementation Complexity
**Medium** — requires mapping between ILGS entities (numeric values in table segments) and plugin data structure fields. The mapping is domain-specific and must be hand-built for each document type (NAT 1004 tables, super guarantee rate page, etc.).

### Estimated Business Value
**High** — prevents the most dangerous class of error: silent miscalculation due to transcription mistakes. This is a compliance-critical safety net.

### Risks and Limitations
- Isaacus extracts entities as they appear in text; numeric values inside HTML tables may need additional parsing.
- Document format changes (ATO redesigns the page) break the mapping — requires maintenance.
- Does not eliminate the need for human review, but reduces it to exception handling.

---

## Use Case 6: Statutory Date Extraction and Deadline Verification

### Title
Automated extraction and verification of BAS lodgement and payment dates

### Problem Solved
Each plugin contains `statutoryDates` listing compliance deadlines (BAS due dates, STP finalisation dates, super payment deadlines, FBT return dates). These are manually transcribed from ATO publications. Incorrect dates cause missed deadlines, penalties, and GIC charges.

### How Isaacus Enrichment Would Work
1. Enrich ATO's "BAS lodgment and payment dates" page and other deadline publications.
2. Isaacus extracts all date entities with their context (what the date is for, which period it applies to).
3. Cross-reference extracted dates against plugin `statutoryDates` array.
4. Flag discrepancies: "Plugin lists Q2 2025-26 BAS due date as 28 Feb 2026 but ATO page states 28 Feb 2026 — MATCH" or "Plugin lists FBT return due date as 21 May but ATO states 25 May — MISMATCH."

### Integration into APGMS Architecture
- Extension of the plugin validation workflow (Use Case 5).
- Feeds into `obligationService` to ensure obligation due dates are correct.
- Can trigger automated alerts when ATO changes deadline pages.

### Implementation Complexity
**Low** — date extraction is a core Isaacus capability (14 date types including effective, expiry, payment). Matching against a flat array of statutory dates is straightforward.

### Estimated Business Value
**Medium** — prevents missed deadline errors. Lower value than coefficient validation because deadline errors are more easily caught by other means (calendar systems, ATO reminders).

### Risks and Limitations
- ATO sometimes announces date extensions via media releases rather than updating the official page. Isaacus processes documents, not press releases (unless you ingest those too).

---

## Use Case 7: Cross-Reference Graph for Regulatory Impact Analysis

### Title
Legislative cross-reference mapping for regulatory change impact assessment

### Problem Solved
Australian tax law is deeply interconnected. A change to ITAA 1997 Division 12 (PAYGW) may affect Division 293 (high-income super), and a GST Act amendment may have flow-on effects to wine equalisation tax or luxury car tax. Today, understanding the blast radius of a legislative change requires expert human analysis.

### How Isaacus Enrichment Would Work
1. Enrich all primary legislation relevant to APGMS's 9 tax types (ITAA 1936/1997, GST Act, SGAA 1992, FBTAA 1986, Fuel Tax Act 2006, WET provisions, LCT provisions).
2. Isaacus extracts cross-references and citations between these documents, building a citation graph.
3. When a change is detected (via Use Case 2) in one document, traverse the citation graph to identify all downstream documents and sections that reference the changed provision.
4. Generate an impact assessment: "Change to ITAA 1997 s12-35 is cited by 4 other sections and 2 ATO rulings. Potentially affects PAYGW and PAYGI calculations."

### Integration into APGMS Architecture
- New `LegislativeCitationGraph` stored as edges in the database (or a graph DB if scale demands).
- `impactAnalysisService.ts` traverses the graph on demand.
- Feeds into the ATO monitor alert system: change alerts now include impact scope.

### Implementation Complexity
**High** — requires ingesting and enriching a large corpus of legislation, building and maintaining the citation graph, and developing traversal/impact logic. This is a multi-month project.

### Estimated Business Value
**Very High (Strategic)** — positions APGMS as a regulatory intelligence platform, not just a calculation engine. This capability is what large accounting firms pay significant consulting fees for.

### Risks and Limitations
- Australian legislation corpus is large. Enrichment API costs scale with volume.
- Citation graph maintenance requires re-enrichment when source documents change.
- Cross-references in Australian legislation use inconsistent formatting (the Isaacus enricher handles this, but edge cases will exist).

---

## Recommended MVP: Use Case 1 + 3 (Partial)

### Scope
**Legislative Source Linking for a Single Document (NAT 1004) + Evidence Pack Annexure**

### Why This MVP

1. **NAT 1004 is the highest-value single document** — it contains all PAYGW coefficient tables, which are the core of APGMS's most complex calculation.
2. **It proves the integration end-to-end** — from raw ATO document → Isaacus enrichment → ILGS graph → plugin provenance mapping → evidence pack annexure.
3. **It requires no changes to tax calculation logic** — zero risk of breaking deterministic calculations.
4. **It produces a tangible artifact** — an evidence pack with legislative backing that you can show to a regulator or prospective customer.
5. **It fits the existing architecture** — the plugin system, evidence pack system, and ATO monitor already exist. You are adding a new dimension of data, not redesigning anything.

### MVP Implementation Plan (< 2 Weeks)

**Week 1:**

| Day | Task |
|-----|------|
| 1 | Install `isaacus` npm package. Create `IsaacusService` in `apps/api-gateway/src/services/`. Implement `enrichDocument(text)` calling Kanon 2 Enricher API. Write tests with a sample ATO paragraph. |
| 2 | Add Prisma models: `LegislativeDocument` (id, title, url, rawHash, enrichedGraphJson, enrichedAt) and `RuleProvenance` (id, pluginId, tableId, fieldPath, documentId, segmentPath, extractedValue, verifiedAt). Run migration. |
| 3 | Fetch NAT 1004 content (extend `atoMonitorService` to retain raw text, or fetch separately). Send through Isaacus enrichment. Store ILGS graph. |
| 4 | Build segment-to-coefficient mapping logic: walk ILGS graph to locate table segments, extract coefficient values, match to `au-2025` plugin's `coefficientTables`. Populate `RuleProvenance` records. |
| 5 | Write verification tests: for each `RuleProvenance` record, assert that the extracted value matches the plugin value. |

**Week 2:**

| Day | Task |
|-----|------|
| 1 | Extend `EvidenceManifest` type with optional `legislative_annexure.json`. Extend `EvidenceService.generateEvidencePack` to include annexure when provenance data exists. |
| 2 | Extend `verifyEvidencePack` with Check 8: validate annexure checksums and segment references. |
| 3 | Add API route: `GET /legislative-sources` (list documents), `GET /legislative-sources/:id/provenance` (list rule mappings). |
| 4 | Integration testing: generate an evidence pack for a locked period, verify it includes the legislative annexure, run full verification. |
| 5 | Documentation, cleanup, demo preparation. |

### MVP Deliverables
- `IsaacusService` with `enrichDocument()` and `mapToPluginProvenance()` methods
- Two new Prisma models with migration
- Evidence packs that include legislative backing for PAYGW calculations
- Verification extended to validate legislative annexure integrity
- API endpoints for browsing legislative sources and provenance

---

## Long-Term Strategic Use Case: The Legislative Compliance Graph

### Vision

Combine Use Cases 1, 2, 4, 5, and 7 into a **continuously maintained legislative knowledge graph** that:

1. **Ingests** all ATO publications, schedules, rulings, and relevant primary legislation on a scheduled basis.
2. **Enriches** every document through Isaacus Kanon 2 into ILGS graphs.
3. **Links** every APGMS rule, calculation, and threshold to its exact legislative source with machine-verifiable provenance.
4. **Detects** regulatory changes automatically, diffs them structurally, and assesses impact across the full graph.
5. **Validates** every new plugin release against the source graph before deployment.
6. **Grounds** the ClearBot chatbot in retrieved legislative segments with citations.
7. **Generates** evidence packs that are self-contained compliance proofs with full legislative backing.

### What This Transforms

APGMS moves from being a **calculation engine that happens to be correct** to a **compliance platform that can prove it is correct, explain why it is correct, and detect when correctness is at risk** — all with machine-verifiable evidence.

This is not a feature. It is a category-defining capability. No existing Australian tax compliance platform offers machine-verified legislative traceability. The closest analogues are what Big Four firms build internally for regulatory change management — and they do it manually with teams of lawyers.

### Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                        Legislative Corpus                           │
│  ATO Publications ─── Primary Legislation ─── Rulings ─── Guides   │
└──────────────────────┬──────────────────────────────────────────────┘
                       │ Fetch + Cache
                       ▼
┌─────────────────────────────────────────────────────────────────────┐
│                    Isaacus Enrichment Layer                          │
│  Kanon 2 Enricher → ILGS Graphs (segments, entities, citations)     │
│  Kanon 2 Embedder → Legal-domain vectors for retrieval              │
└──────────────────────┬──────────────────────────────────────────────┘
                       │ Store + Index
                       ▼
┌─────────────────────────────────────────────────────────────────────┐
│                  Legislative Knowledge Graph                         │
│                                                                      │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────────┐       │
│  │  Documents    │───▶│  Segments    │───▶│  Entities        │       │
│  │  (versioned)  │    │  (hierarchy) │    │  (values, dates) │       │
│  └──────────────┘    └──────┬───────┘    └──────────────────┘       │
│                             │ citations                              │
│                             ▼                                        │
│                      ┌──────────────┐                                │
│                      │  Cross-Refs  │                                │
│                      │  (graph)     │                                │
│                      └──────────────┘                                │
└──────────────────────┬──────────────────────────────────────────────┘
                       │ Provenance Links
                       ▼
┌─────────────────────────────────────────────────────────────────────┐
│                       APGMS Core Platform                            │
│                                                                      │
│  Plugin System ◄──── RuleProvenance ────► Legislative Graph          │
│       │                                        │                     │
│       ▼                                        ▼                     │
│  Tax Calculators    Evidence Packs        ClearBot (RAG)             │
│  (deterministic)    (with annexures)      (grounded answers)         │
│       │                                        │                     │
│       ▼                                        ▼                     │
│  Ledger Entries     Regulatory Alerts     Cited Responses            │
│                     (structural diffs)                               │
└─────────────────────────────────────────────────────────────────────┘
```

### Estimated Timeline
- **Months 1-2:** MVP (Use Cases 1 + 3) — NAT 1004 enrichment, provenance, evidence annexure
- **Months 3-4:** Use Case 2 — Structural diff for ATO monitor change detection
- **Months 4-5:** Use Case 5 — Plugin validation against enriched sources
- **Months 5-7:** Use Case 4 — ClearBot RAG with legal-domain embeddings
- **Months 7-10:** Use Case 7 — Full cross-reference citation graph

---

## How Isaacus Enrichment Strengthens Three Core Capabilities

### 1. Regulatory Evidence Packs

| Current State | With Isaacus |
|---|---|
| Evidence packs prove internal consistency (checksums, hash chains, rootHash) | Evidence packs additionally prove **legislative correctness** — each applied rule links to the exact source document segment |
| Auditor must trust that APGMS implemented the rules correctly | Auditor can independently verify: "plugin coefficient X matches segment Y of document Z" |
| Five-file structure (manifest, period, ledger, audit, metadata) | Six-file structure adds `legislative_annexure.json` with provenance chain |
| Signature covers calculation integrity | Signature covers calculation integrity **and** legislative basis |

**Net effect:** Evidence packs become self-contained compliance proofs. A regulator with the evidence pack and the source ATO document can independently verify the entire chain without needing access to the APGMS platform.

### 2. Rule Traceability

| Current State | With Isaacus |
|---|---|
| Plugin comments reference source documents by name ("ATO NAT 1004") | Every coefficient, rate, and threshold links to a specific structural segment in a specific version of the source document |
| Traceability is human-readable only | Traceability is machine-verifiable: segment hash, document hash, extraction timestamp |
| No versioned tracking of source-to-rule mapping | `RuleProvenance` model maintains full history: which source version produced which plugin values |
| Plugin checksum verifies internal consistency | Plugin checksum verifies consistency **and** provenance records verify correctness against source |

**Net effect:** The question "why does APGMS withhold $X from a $Y gross pay?" is answerable with a machine-verifiable chain: payment → ledger entry → PAYGW calculator → plugin coefficient → provenance record → ILGS segment → source document.

### 3. Compliance Automation

| Current State | With Isaacus |
|---|---|
| ATO monitor detects page changes via HTML hash diff | ATO monitor detects changes **and** identifies exactly what changed structurally |
| Human must read changed document and manually update plugin | System highlights specific value changes and flags affected plugin fields |
| Plugin authoring is fully manual | Plugin values can be cross-validated against enriched source before registration |
| Chatbot answers from Claude's training data (potentially stale) | Chatbot answers from retrieved legislative segments (current, citable) |
| Compliance deadlines are statically configured | Deadlines can be extracted from source documents and cross-checked |

**Net effect:** The regulatory update lifecycle moves from "detect change → human reads → human updates → human verifies" to "detect change → structural diff → automated impact analysis → human validates flagged items only." Human review becomes exception-based rather than exhaustive.

---

## Cost and Risk Assessment

### Isaacus API Costs
- Pricing is token-based (similar model to LLM APIs but significantly cheaper due to smaller model size).
- NAT 1004 is ~15,000 words. At Isaacus pricing, enrichment of the full document would cost cents per run.
- For the MVP (one document, enriched on ATO page change — perhaps monthly), API costs are negligible.
- For the strategic vision (full legislative corpus), budget for periodic re-enrichment of ~50-100 documents.

### Technical Risks
1. **ILGS schema stability** — ILGS v1 just released. Schema changes in future versions could require migration. Mitigate: store raw ILGS output alongside your derived provenance records.
2. **Table extraction quality** — ATO publications format coefficient tables as HTML tables or PDFs. Isaacus enrichment quality on tabular data needs validation during MVP. Mitigate: build specific test assertions for known coefficient values.
3. **Document access** — some ATO publications require authenticated access or are only available as PDF. Isaacus accepts text input; you need a reliable text extraction pipeline for PDFs. Mitigate: use your existing `atoMonitorService` for HTML sources; add PDF text extraction for non-HTML sources.

### Compliance Risks
- **AI in the critical path:** Isaacus enrichment is used for **verification and provenance**, never for **calculation**. Tax calculations remain deterministic in your plugin system. Isaacus outputs are evidence artifacts, not calculation inputs. This preserves your core principle.
- **False confidence:** An enrichment that incorrectly maps a coefficient to the wrong segment could create misleading provenance. Mitigate: always include the extracted value in the provenance record so mismatches are detectable.

---

## Recommendation

**Adopt Isaacus. Start with the MVP.**

The alignment between Isaacus's capabilities and APGMS's architectural needs is unusually strong:

- APGMS needs legislative traceability → Isaacus produces structured legislative graphs
- APGMS needs verifiable provenance → Isaacus outputs are deterministic (no hallucination) and hashable
- APGMS already monitors ATO pages → Isaacus adds structural understanding to raw change detection
- APGMS has a compliance chatbot → Isaacus provides legal-domain embeddings and retrieval-ready segments
- APGMS values integrity → Isaacus's SHA-256-hashable ILGS output fits naturally into your existing checksum-verified architecture

The MVP is low-risk (no calculation changes, no breaking changes, additive only), low-cost (one API call per document update), and high-signal (produces a tangible evidence pack artifact you can demonstrate).

The strategic vision — a continuously maintained legislative knowledge graph — is what separates a tax calculation tool from a compliance intelligence platform.

---

## Sources

- [Introducing Kanon 2 Enricher — Isaacus](https://isaacus.com/blog/kanon-2-enricher)
- [Isaacus — The industry standard in legal AI](https://isaacus.com/)
- [Enrichment — Isaacus Docs](https://docs.isaacus.com/capabilities/enrichment)
- [Quickstart — Isaacus Docs](https://docs.isaacus.com/quickstart)
- [Isaacus Beta Program](https://isaacus.com/beta)
- [Hacker News Discussion: Kanon 2 Enricher](https://news.ycombinator.com/item?id=47229931)
- [Isaacus Legal Graph Schema (ILGS) — CC BY 4.0](https://github.com/isaacus-dev)
