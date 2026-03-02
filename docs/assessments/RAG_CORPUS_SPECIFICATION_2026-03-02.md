# APGMS RAG KNOWLEDGE CORPUS — DEFINITIVE INGESTION SPECIFICATION

**Document ID:** KCS-APGMS-2026-001
**Date:** 2 March 2026
**Author:** Regulatory Knowledge Architect
**Purpose:** Build specification for the APGMS RAG knowledge corpus ingestion pipeline
**Scope:** Explanation and citation support for a deterministic PAYGW, GST, Super, FBT, and Penalty calculation engine

---

## SECTION 1 — CORPUS DESIGN PRINCIPLES

### Governing Rules

**P1 — Authority Hierarchy.** Every ingested document must belong to a defined tier of legal authority. RAG retrieval must prefer higher-tier sources. The hierarchy for Australian tax law is:

| Tier | Authority Class | Binding Force |
|------|----------------|---------------|
| 1 | Primary legislation (Acts of Parliament) | Binding on all parties |
| 2 | Subordinate legislation (Regulations, Legislative Instruments, Schedules) | Binding; has force of law |
| 3 | ATO public rulings (Taxation Rulings, Taxation Determinations) | Binding on ATO (s 357-60 TAA 1953) |
| 4 | ATO Practical Compliance Guidelines (PCGs) | Not binding; represent ATO safe harbour |
| 5 | ATO Interpretive Decisions (ATOIDs) | Not binding; indicate ATO view on specific facts |
| 6 | Case law (Federal Court, AAT, High Court) | Binding (per jurisdictional hierarchy) |
| 7 | ATO factsheets, guides, NAT publications | Not binding; explanatory only |
| 8 | TPB guidance, professional body publications | Not binding; industry practice |

**P2 — RAG Is Explanation Only.** The corpus supports citation and explanation of deterministic outputs. RAG must never override, modify, or substitute for the calculation engine. If a document contradicts the engine output, RAG must cite the document and flag the discrepancy — not change the number.

**P3 — Currency Requirement.** Every document must carry a version date. The retrieval system must be able to select the version effective at the time the calculation was performed, not the current version. Historical versions must be retained.

**P4 — Provenance Chain.** Every ingested document must record: source URL, download date, document version/date, SHA-256 checksum at ingestion time. This enables a regulator to verify what the system relied upon.

**P5 — No Inferred Authority.** Documents must not be ingested from unofficial sources (blogs, forums, secondary commentary) unless tagged as `INFORMATIONAL_ONLY` and never returned as primary citations.

**P6 — Chunking Boundary Integrity.** Legislative sections, ruling paragraphs, and schedule entries must be chunked at semantic boundaries (per-section, per-paragraph, per-schedule-item). Cross-references between chunks must be preserved as metadata.

**P7 — No Duplication Across Phases.** Each document class appears in exactly one phase. Phase 2 builds on Phase 1; Phase 3 builds on Phase 2.

**P8 — Exclusion Default.** Any document not on this list is excluded until explicitly added by a corpus review. Unknown documents must not enter the corpus.

---

## SECTION 2 — PHASE 1 DOCUMENT LIST (Core Explanation Corpus)

Minimum corpus for correct explanation of standard PAYGW, GST, Super, FBT, and penalty calculations.

| # | Document Type | Example | Authority | Why Needed | Mandatory | Priority | Update Frequency | Risk if Missing |
|---|--------------|---------|-----------|------------|-----------|----------|-----------------|-----------------|
| 1.01 | **Taxation Administration Act 1953 — Schedule 1** (full text) | TAA 1953 Sch 1 (Div 10-16) | Federal Register of Legislation (FRL) | Primary law for PAYGW withholding obligations. Div 12 (salary/wages), Div 14 (non-cash benefits), Div 16 (payer obligations). Every PAYGW citation traces here. | YES | 1 | Biannual (legislative amendments typically July) | Cannot cite authority for any PAYGW calculation |
| 1.02 | **A New Tax System (Goods and Services Tax) Act 1999** (full text) | GST Act 1999 (Div 7, 9, 11, 17, 27, 29, 33, 35, 38, 40) | FRL | Primary law for GST. Division 9 (taxable supplies), Div 11 (input tax credits), Div 17 (BAS), Div 29 (accounting basis), Div 38 (GST-free supplies), Div 40 (input taxed). | YES | 1 | Biannual | Cannot cite authority for any GST calculation |
| 1.03 | **Superannuation Guarantee (Administration) Act 1992** (full text) | SGAA 1992 (s 19, 23, 31) | FRL | Primary law for SG rate, max contribution base, quarterly payment deadlines, SGC penalty calculation. | YES | 1 | Annual (SG rate changes in July) | Cannot cite authority for super calculations |
| 1.04 | **Fringe Benefits Tax Assessment Act 1986** (selected Divisions) | FBTAA 1986 (Div 2, 3, 4, 5) | FRL | Primary law for FBT rate, gross-up factors (Type 1/Type 2), FBT year (1 April - 31 March). | YES | 1 | Annual (rate confirmed in Budget) | Cannot cite authority for FBT calculations |
| 1.05 | **Income Tax Rates Act 1986** (current schedules) | ITRA 1986 Sch 7 | FRL | Individual income tax rate thresholds used by PAYGW coefficient formula derivation. | YES | 1 | Annual (July or as amended by Budget) | Cannot explain why PAYGW brackets exist |
| 1.06 | **ATO NAT 1004 — Schedule 1: Statement of Formulas for Calculating PAYGW** | NAT 1004 (2025-26 edition) | ATO | Coefficient tables (y = ax - b), pay period conversion rules, rounding rules, STSL loading. This is the document the deterministic engine implements. | YES | 1 | Annual (published before 1 July) | Cannot explain the coefficient formula or cite the source of a and b values |
| 1.07 | **ATO NAT 1004 — Schedule 8: STSL Component Rates** | NAT 1004 Sch 8 (2025-26) | ATO | HELP/SFSS/TSL repayment thresholds and marginal rates used for STSL withholding component. | YES | 1 | Annual | Cannot explain STSL withholding calculations |
| 1.08 | **ATO NAT 3539 — Tax Tables (Weekly, Fortnightly, Monthly)** | NAT 3539 (2025-26) | ATO | Pre-computed lookup tables derived from NAT 1004 formulas. Used for cross-verification of coefficient formula outputs. | YES | 2 | Annual | Cannot cross-verify formula outputs against ATO lookup tables |
| 1.09 | **Taxation Administration Act 1953 — Part IIA (GIC/SIC)** | TAA 1953 s 8AAB (GIC), s 8AAA (SIC) | FRL | Statutory basis for General Interest Charge and Shortfall Interest Charge. GIC rate = base rate + 7%. SIC rate = base rate + 3%. | YES | 2 | Quarterly (rate changes with RBA cash rate) | Cannot explain penalty interest calculations |
| 1.10 | **ATO GIC/SIC Rate Table** (current and historical) | ATO "General interest charge (GIC) rates" page | ATO | Published quarterly rates. Each rate has an effective date range. Required for penalty calculations. | YES | 2 | Quarterly | Cannot cite correct GIC/SIC rate for a given period |
| 1.11 | **Superannuation Guarantee Ruling SGR 2009/2** | SGR 2009/2 | ATO | Defines "ordinary time earnings" (OTE) — the base for SG calculation. Critical for explaining what salary components attract SG. | YES | 2 | Rarely amended (check annually) | Cannot explain what earnings attract super |
| 1.12 | **GST Ruling GSTR 2000/17** | GSTR 2000/17 | ATO | Tax period rules — when GST liability arises. Monthly vs quarterly reporting thresholds. | YES | 2 | Rarely amended | Cannot explain GST reporting period rules |
| 1.13 | **GST Ruling GSTR 2006/9** | GSTR 2006/9 | ATO | Supply and acquisition — when to report. Cash vs accrual accounting basis impact on BAS timing. | YES | 2 | Rarely amended | Cannot explain cash vs accrual GST reporting |
| 1.14 | **ATO BAS Instructions** (current financial year) | "How to complete your business activity statement" | ATO | Field-by-field guide for BAS labels (1A, 1B, G1-G20, W1-W5, T1-T9, 5A-5B, 6A-6B, 7, 7A-7D, 8A-8B, 9). | YES | 1 | Annual | Cannot explain what each BAS field represents |
| 1.15 | **Taxation Administration Act 1953 — Division 269 (Administrative Penalties)** | TAA 1953 s 284-5 to s 284-90 | FRL | Penalty framework: base penalty amounts, safe harbour provisions, voluntary disclosure reductions. | YES | 3 | Biannual | Cannot explain penalty amounts or safe harbour |
| 1.16 | **A New Tax System (Goods and Services Tax) Regulations 2019** | GSTR 2019 | FRL | Regulations supporting the GST Act — procedural requirements, prescribed forms, specific thresholds. | YES | 3 | As amended | Cannot cite GST regulatory requirements |
| 1.17 | **ATO — Superannuation Guarantee Charge Statement** (Form NAT 9599) | NAT 9599 | ATO | Explains SGC calculation, shortfall components (SG shortfall + nominal interest + administration fee). | YES | 3 | Annual | Cannot explain SGC components |
| 1.18 | **Income Tax Assessment Act 1997 — Division 61** (Medicare Levy) | ITAA 1997 Div 61 | FRL | Medicare levy rate (2%), surcharge thresholds, exemptions. Used by PAYGW coefficient derivation. | YES | 3 | Annual (thresholds indexed) | Cannot explain Medicare levy component of PAYGW |
| 1.19 | **Higher Education Support Act 2003 — Chapter 4** (HELP repayments) | HESA 2003 s 154-1 to s 154-25 | FRL | HELP repayment thresholds and rates. Statutory basis for STSL withholding. | YES | 3 | Annual (thresholds indexed) | Cannot cite authority for HELP repayment amounts |
| 1.20 | **ATO — Key Superannuation Rates and Thresholds** (current FY) | ATO "Super guarantee percentage" page | ATO | Published SG rate, max contribution base, low-income threshold. Quick reference for explanation. | YES | 2 | Annual | Cannot cite current SG rate authoritatively |

---

## SECTION 3 — PHASE 2 DOCUMENT LIST (Edge Case + Interpretive Corpus)

| # | Document Type | Example | Authority | Why Needed | Mandatory | Priority | Update Frequency | Risk if Missing |
|---|--------------|---------|-----------|------------|-----------|----------|-----------------|-----------------|
| 2.01 | **Taxation Ruling TR 93/11** | TR 93/11 | ATO | Meaning of "employee" for PAYGW purposes. Critical for worker classification disputes. | YES | 4 | Rarely amended | Cannot explain employee vs contractor distinction |
| 2.02 | **Taxation Ruling TR 2005/16** | TR 2005/16 | ATO | Income tax: Pay As You Go — withholding from salary, wages, commissions, bonuses, and allowances. | YES | 4 | Rarely amended | Cannot explain withholding on non-standard payments |
| 2.03 | **GST Ruling GSTR 2012/2** | GSTR 2012/2 | ATO | GST treatment of financial supplies. Input taxed supply rules for businesses with mixed supplies. | YES | 4 | Rarely amended | Cannot explain input-taxed supply categorisation |
| 2.04 | **GST Ruling GSTR 2001/8** | GSTR 2001/8 | ATO | GST-free supplies under Division 38 (health, education, exports, food). | YES | 4 | Rarely amended | Cannot explain GST-free supply categories |
| 2.05 | **GST Ruling GSTR 2003/14** | GSTR 2003/14 | ATO | Making adjustments under Division 19 (change in creditable purpose, bad debts). | YES | 4 | Rarely amended | Cannot explain BAS adjustment entries |
| 2.06 | **FBT Ruling FBTR 2022/1** (or current equivalent) | FBTR 2022/1 | ATO | Car fringe benefits — operating cost method vs statutory formula. | Optional | 5 | Rarely amended | Cannot explain car benefit calculations |
| 2.07 | **Practical Compliance Guideline PCG 2017/1** | PCG 2017/1 | ATO | ATO compliance approach to taxable payments reporting. Safe harbour positions. | Optional | 5 | As updated | Cannot cite ATO safe harbour for reporting |
| 2.08 | **ATO Interpretive Decisions (ATOIDs) — PAYGW category** | ATOID 2009/141, ATOID 2004/1226 | ATO | Fact-specific ATO positions on PAYGW issues (allowances, overtime, leave loading). | Optional | 5 | Ongoing (~50/year relevant) | Cannot cite ATO position on specific PAYGW scenarios |
| 2.09 | **ATO Interpretive Decisions (ATOIDs) — GST category** | ATOID 2007/203, ATOID 2003/1076 | ATO | Fact-specific ATO positions on GST classification, mixed supplies, going concern. | Optional | 5 | Ongoing | Cannot cite ATO position on specific GST scenarios |
| 2.10 | **Superannuation Industry (Supervision) Act 1993 — s 10 (definitions)** | SIS Act 1993 s 10 | FRL | Definitions of "complying superannuation fund", "choice of fund". Required for explaining where SG contributions must be directed. | YES | 5 | As amended | Cannot explain valid super fund requirements |
| 2.11 | **Superannuation (Government Co-contribution for Low Income Earners) Act 2003** | s 5-10 | FRL | Low-income super contribution thresholds affecting SG explanation for certain employees. | Optional | 6 | Annual (threshold indexed) | Cannot explain super co-contribution interactions |
| 2.12 | **Taxation Determination TD 2024/3** (or current PAYGW TD) | TD 2024/3 | ATO | Specific determinations on withholding amounts for current financial year. | YES | 4 | Annual | Cannot cite current-year specific determinations |
| 2.13 | **ATO Practice Statement PS LA 2011/12** | PS LA 2011/12 | ATO (Law Administration) | Remission of GIC and SIC. Explains when and how penalties are remitted — critical for penalty explanation. | YES | 4 | As amended | Cannot explain penalty remission factors |
| 2.14 | **ATO Practice Statement PS LA 2012/5** | PS LA 2012/5 | ATO (Law Administration) | Administration of shortfall penalty. Safe harbour, voluntary disclosure, reasonable care. | YES | 4 | As amended | Cannot explain penalty reduction provisions |
| 2.15 | **ATO GST Registration Thresholds** (current) | ATO "GST registration" page | ATO | $75,000 turnover threshold (general), $150,000 (non-profit), $0 (taxi/limousine). | YES | 4 | As amended | Cannot explain GST registration obligation |
| 2.16 | **Taxation Administration (Fringe Benefits Tax) Regulations 2018** | FBTAA Regs 2018 | FRL | FBT Type 1 and Type 2 gross-up factor formulas. Prescribed record-keeping requirements. | YES | 5 | As amended | Cannot cite FBT regulatory detail |
| 2.17 | **ATO — Varying PAYG Instalments** | ATO "Varying your PAYG instalments" guide | ATO | PAYG instalment variation requests — rate method vs amount method, GDP uplift factor. | YES | 5 | Annual | Cannot explain PAYGI variation process |
| 2.18 | **Income Tax Assessment Act 1997 — Division 293** | ITAA 1997 Div 293 | FRL | Additional 15% super tax for high-income earners (>$250,000). | Optional | 6 | As amended | Cannot explain high-income super obligations |
| 2.19 | **ATO — Withholding Schedules for Working Holiday Makers** | NAT 75331 | ATO | Schedule 15 — flat 15% (first $45,000) then marginal rates. Required for Scale 5 explanation. | YES | 5 | Annual | Cannot explain working holiday maker withholding |
| 2.20 | **ATO — Foreign Resident Withholding Schedule** | NAT 1004 Scale 3 | ATO | No tax-free threshold, flat rates. Required for Scale 3 explanation. | YES | 5 | Annual | Cannot explain foreign resident withholding |
| 2.21 | **Fuel Tax Act 2006** (selected sections) | FTA 2006 s 41-5 to s 41-25 | FRL | Fuel tax credit entitlements, eligible fuel, rates per litre. | Optional | 6 | Biannual (rates change Feb + Aug) | Cannot explain FTC calculations |
| 2.22 | **ATO Fuel Tax Credit Rates** (current) | ATO "Fuel tax credit rates" page | ATO | Published rates per litre by fuel type and activity. | Optional | 6 | Biannual | Cannot cite current FTC rates |
| 2.23 | **Wine Equalisation Tax provisions** (A New Tax System (Wine Equalisation Tax) Act 1999) | WET Act 1999 | FRL | WET rate (29%), producer rebate. | Optional | 6 | Rarely amended | Cannot explain WET calculations |
| 2.24 | **Luxury Car Tax provisions** (A New Tax System (Luxury Car Tax) Act 1999) | LCT Act 1999 | FRL | LCT rate (33%), threshold (indexed annually). | Optional | 6 | Annual (threshold indexed) | Cannot explain LCT calculations |

---

## SECTION 4 — PHASE 3 DOCUMENT LIST (Enterprise / Litigation Grade Corpus)

| # | Document Type | Example | Authority | Why Needed | Mandatory | Priority | Update Frequency | Risk if Missing |
|---|--------------|---------|-----------|------------|-----------|----------|-----------------|-----------------|
| 3.01 | **All published Taxation Rulings (TRs)** — PAYGW, GST, Super, FBT relevant | TR index (~200 current rulings across all topics) | ATO | Complete binding ATO position on every ruled topic. Required for enterprise-grade citation. | YES | 7 | Rolling (~10-20 new/amended per year) | Cannot cite binding ATO position on non-standard scenarios |
| 3.02 | **All published Taxation Determinations (TDs)** — relevant categories | TD index (~500 current determinations) | ATO | Specific determinations on annual rates, thresholds, and narrow interpretive questions. | YES | 7 | Rolling | Cannot cite specific rate determinations |
| 3.03 | **All published Practical Compliance Guidelines (PCGs)** | PCG index (~60 current) | ATO | Full safe harbour coverage. Enterprises often rely on PCGs for compliance positions. | YES | 7 | Rolling | Cannot cite ATO safe harbour positions |
| 3.04 | **Complete ATOID database** — PAYGW, GST, Super, FBT | ~3,000 archived + ~500 current | ATO | Comprehensive fact-specific ATO positions. Enables explanation of edge cases by analogy. | Optional | 8 | Rolling | Edge case explanations lack ATO precedent |
| 3.05 | **Federal Court of Australia decisions** — tax division | FCT v [Taxpayer] decisions | Federal Court | Binding judicial interpretations of statutory provisions. Required when ATO rulings are contested. | Optional | 8 | Ongoing | Cannot cite judicial authority when ATO position is disputed |
| 3.06 | **Administrative Appeals Tribunal decisions** — tax division | [Taxpayer] and Commissioner of Taxation | AAT | First-instance merits review decisions. Large body of interpretive guidance on factual applications. | Optional | 9 | Ongoing | Cannot cite tribunal precedent |
| 3.07 | **High Court of Australia decisions** — tax cases | Commissioner of Taxation v [Party] | High Court | Supreme judicial authority. Critical cases: FCT v Bamford, Sagittarius Holdings, Qantas Airways. | Optional | 9 | Rare (~1-3 tax cases/year) | Cannot cite highest authority |
| 3.08 | **Explanatory Memoranda** to tax Bills | EM to Treasury Laws Amendment Bills | Parliament | Parliamentary intent behind legislative amendments. Used to resolve statutory ambiguity. | Optional | 8 | Per-Bill | Cannot explain legislative intent |
| 3.09 | **ATO Taxpayer Alerts (TAs)** | TA 2024/1, TA 2023/2 | ATO | ATO warnings about aggressive positions. Useful for flagging risky interpretations. | Optional | 8 | Rolling (~5-10/year) | Cannot warn about aggressive positions |
| 3.10 | **ATO Law Companion Rulings (LCRs)** | LCR 2019/1 | ATO | Explain new legislation shortly after enactment. Bridge between legislative text and practical application. | YES | 7 | Per-legislation | Cannot explain newly enacted provisions |
| 3.11 | **ATO Guides — Employer obligations series** | "Guide for employers", "PAYGW for employers" | ATO | Plain-language employer guides. Useful for generating user-facing explanations. | Optional | 8 | Annual | Explanations may be overly technical |
| 3.12 | **ATO QC (Quick Reference) Codes database** | QC numbers on ato.gov.au pages | ATO | Enables linking explanations to specific ATO web content by QC reference number. | Optional | 9 | Ongoing | Cannot provide stable ATO web references |
| 3.13 | **Treasury Laws Amendment Acts** (recent 5 years) | TLAA (2024) No. 1, 2, 3 etc. | FRL | Actual text of amendments to primary legislation. Required when explanation must cite the amending provision. | Optional | 8 | Per-session of Parliament | Cannot trace authority for recent changes |
| 3.14 | **ATO Annual Report** (current + prior year) | ATO Annual Report 2024-25 | ATO | ATO compliance priorities, data on audit activity, focus areas. Context for enterprise risk assessment. | Optional | 9 | Annual | No context on ATO compliance focus |
| 3.15 | **ATO Compliance Programme Document** | "Our compliance program" | ATO | Published ATO compliance priorities for the current year. | Optional | 9 | Annual | Cannot flag ATO audit focus areas |
| 3.16 | **SBR/STP Technical Specifications** | SBR2 specification, STP Phase 2 specification | ATO Digital Partnership Office | Message schemas, validation rules, business rules for electronic lodgment. | Optional | 8 | As amended | Cannot explain STP/SBR lodgment requirements |
| 3.17 | **RBA Cash Rate Announcements** (current + historical) | RBA "Cash rate target" page | RBA | Used to calculate GIC rate (base + 7%) and SIC rate (base + 3%). Required for penalty calculations. | YES | 7 | 8 times/year (RBA meeting schedule) | Cannot calculate or verify GIC/SIC rates |
| 3.18 | **ATO Minute/Direction** — internal administrative instruments | Commissioner's Directions | ATO | Administrative instruments directing ATO conduct. Relevant for understanding ATO procedural positions. | Optional | 9 | As issued | Cannot cite ATO administrative positions |
| 3.19 | **Fair Work Act 2009 — Part 2-2** (relevant to SG only) | FW Act 2009 s 61-65 | FRL | National Employment Standards affecting ordinary hours, which affects OTE determination for SG. | Optional | 8 | As amended | Cannot fully explain OTE/ordinary hours interaction |
| 3.20 | **Privacy Act 1988 — APPs 1-13** | Privacy Act 1988 Sch 1 | FRL | Australian Privacy Principles. Required for explaining data handling obligations in compliance explanations. | Optional | 9 | As amended | Cannot explain privacy obligations in compliance context |

---

## SECTION 5 — DOCUMENTS THAT MUST NEVER BE INGESTED

| Document Type | Reason for Exclusion |
|--------------|---------------------|
| **Blog posts, LinkedIn articles, accounting firm newsletters** | Unofficial commentary. Creates citation liability — system could cite non-authoritative source as authority. |
| **ATO community forum responses** | Not ATO positions. Community-contributed. Could contain incorrect advice. |
| **Wikipedia articles on Australian tax** | Tertiary source. Unreliable for citation. |
| **Textbook excerpts** (CCH, Thomson Reuters tax handbooks) | Copyright restrictions. Also secondary commentary, not primary authority. |
| **Draft legislation (Exposure Drafts)** | Not enacted. Citing draft law as authority is a material error. May be ingested with `DRAFT_ONLY` tag if needed for forward-looking analysis, but must never be returned as current authority. |
| **Withdrawn or superseded ATO rulings** | If a ruling is formally withdrawn, citing it is incorrect. Superseded rulings must be tagged `SUPERSEDED` and only returned when explaining historical positions. |
| **ATO private rulings issued to other taxpayers** | Confidential, fact-specific, not binding on anyone except the applicant. Ingesting would be misleading. |
| **Media reports about tax law changes** | Journalistic interpretation. Not authoritative. May contain errors. |
| **Social media content** (Twitter/X, Reddit, accounting forums) | Unverifiable, unattributed, potentially incorrect. |
| **AI-generated tax summaries** (from other LLMs) | Circular — ingesting AI output to feed AI creates citation laundering. No provenance chain. |
| **International tax treaties** (unless specifically relevant to a supported regime) | Out of scope. Could contaminate retrieval with non-Australian authority. |
| **State/territory legislation** (payroll tax, stamp duty, land tax) | APGMS covers federal tax only. State legislation would produce incorrect citations. |

---

## SECTION 6 — INGESTION ORDER ROADMAP

### Batch 1 — Foundation (Week 1-2)

| Order | Documents | Rationale |
|-------|-----------|-----------|
| 1 | TAA 1953 Sch 1 (Div 10-16) | Primary PAYGW authority — explains every withholding calculation |
| 2 | ATO NAT 1004 (current year) + Schedule 8 | Direct source of coefficient tables — must match engine data |
| 3 | GST Act 1999 (Div 7, 9, 11, 17, 29, 38, 40) | Primary GST authority |
| 4 | SGAA 1992 (s 19, 23, 31) | Primary super authority |
| 5 | FBTAA 1986 (Div 2-5) | Primary FBT authority |
| 6 | ITRA 1986 (schedules) | Tax rate thresholds |
| 7 | ATO BAS Instructions (current FY) | Explains every BAS field |

### Batch 2 — Penalty and Rates (Week 2-3)

| Order | Documents | Rationale |
|-------|-----------|-----------|
| 8 | TAA 1953 Part IIA (GIC/SIC) | Penalty interest statutory basis |
| 9 | ATO GIC/SIC rate table (historical) | Rates for penalty calculations |
| 10 | TAA 1953 Div 269 (penalties) | Penalty framework |
| 11 | PS LA 2011/12 (GIC remission) | Penalty explanation |
| 12 | PS LA 2012/5 (shortfall penalty) | Penalty explanation |

### Batch 3 — Key Rulings (Week 3-4)

| Order | Documents | Rationale |
|-------|-----------|-----------|
| 13 | SGR 2009/2 (OTE) | Core super ruling |
| 14 | GSTR 2000/17 (tax periods) | GST reporting rules |
| 15 | GSTR 2006/9 (supply timing) | GST recognition |
| 16 | TR 93/11 (employee definition) | Worker classification |
| 17 | TR 2005/16 (PAYGW on payments) | Withholding on specific payment types |
| 18 | ATO NAT 3539 (tax tables) | Cross-verification |

### Batch 4 — Supporting Legislation (Week 4-5)

| Order | Documents | Rationale |
|-------|-----------|-----------|
| 19 | ITAA 1997 Div 61 (Medicare Levy) | Medicare component |
| 20 | HESA 2003 Ch 4 (HELP) | STSL authority |
| 21 | GST Regulations 2019 | GST procedural detail |
| 22 | FBTAA Regulations 2018 | FBT detail |
| 23 | SIS Act 1993 s 10 | Super definitions |

### Batch 5 — Edge Case Rulings (Week 5-8)

| Order | Documents | Rationale |
|-------|-----------|-----------|
| 24-35 | Phase 2 ATO rulings (GSTR 2012/2, GSTR 2001/8, GSTR 2003/14, etc.) | Edge case coverage |
| 36-40 | Working holiday maker + foreign resident schedules | Scale 3 and 5 |
| 41-45 | FTC/WET/LCT legislation | Minor tax types |

### Batch 6 — Enterprise Grade (Week 8-16)

| Order | Documents | Rationale |
|-------|-----------|-----------|
| 46+ | Full TR/TD/PCG/LCR database | Complete binding authority |
| 60+ | ATOID database | Fact-specific authority |
| 70+ | Case law (Federal Court, AAT) | Judicial authority |
| 80+ | Explanatory Memoranda | Legislative intent |
| 90+ | RBA cash rate history | GIC/SIC rate verification |

---

## SECTION 7 — FAILURE MODES IF CORPUS IS INCOMPLETE

| Missing Category | Failure Mode | Severity | Example |
|-----------------|-------------|----------|---------|
| Primary legislation (Acts) | System cannot cite statutory authority for any calculation. Explanation says "the rate is 10%" but cannot say "per GST Act 1999 s 9-70". | CRITICAL | User asks "why is my GST 10%?" — system cannot cite the Act. |
| ATO NAT 1004 | System cannot explain coefficient formula. Cannot show where a and b values come from. | CRITICAL | User asks "why did you withhold $X?" — system has no formula reference. |
| BAS Instructions | System cannot explain BAS field labels. User sees "W2" and system cannot explain what it means. | HIGH | User asks "what does 1A mean on my BAS?" — no answer. |
| ATO Rulings (TRs) | System cannot cite binding ATO positions. Falls back to legislative text only, which is often ambiguous. | HIGH | User asks "does overtime count for super?" — system cannot cite SGR 2009/2. |
| GIC/SIC rate table | Penalty calculations cannot be explained. System says "GIC applies" but cannot state the rate. | HIGH | User asks "how much interest do I owe?" — cannot cite rate. |
| ATOIDs | Edge case queries return generic legislative citations instead of fact-specific ATO positions. | MEDIUM | User asks "is my car allowance subject to PAYGW?" — system gives generic answer. |
| Case law | System cannot resolve statutory ambiguity. Multiple interpretations possible with no judicial guidance. | MEDIUM | Conflicting ATO ruling and plain text reading — no court to cite. |
| Explanatory Memoranda | System cannot explain parliamentary intent when statute is ambiguous. | LOW | Obscure provision with unclear purpose — system cannot explain "why". |
| Withdrawn rulings (still ingested) | System cites authority that no longer represents ATO position. User relies on outdated guidance. | CRITICAL | Withdrawn TR cited as current authority — user applies incorrect position. |

---

## SECTION 8 — MINIMUM VIABLE CORPUS SIZE

### Minimum Number of Documents (Phase 1 only)

**20 documents** (items 1.01-1.20 above)

This covers:
- 5 primary Acts (TAA, GST, SGAA, FBTAA, ITRA)
- 3 ATO schedules/publications (NAT 1004, NAT 1004 Sch 8, NAT 3539)
- 3 key ATO rulings (SGR 2009/2, GSTR 2000/17, GSTR 2006/9)
- 2 penalty provisions (TAA Part IIA, Div 269)
- 2 ATO rate tables (GIC/SIC, SG rates)
- 1 BAS instruction guide
- 4 supporting legislation (ITAA Div 61, HESA Ch 4, GST Regs, Medicare)

### Recommended Number (Phase 1 + Phase 2)

**44 documents** (items 1.01-1.20 + 2.01-2.24)

Adds edge case coverage for non-standard payments, GST categories, FBT benefit types, working holiday makers, foreign residents, penalty remission, and minor tax types.

### Enterprise-Grade Number (Phase 1 + 2 + 3)

**~3,800 documents** (all phases)

Includes:
- ~200 current Taxation Rulings
- ~500 current Taxation Determinations
- ~60 current PCGs
- ~500 current ATOIDs
- ~50 LCRs
- ~2,000+ archived ATOIDs (for historical positions)
- ~100+ relevant court decisions
- ~50 Explanatory Memoranda
- ~100 ATO guides and factsheets
- ~20 legislative instruments

---

## SECTION 9 — FINAL READINESS CHECKLIST

### Phase 1 Readiness

- [ ] All 5 primary Acts ingested from Federal Register of Legislation (authoritative source)
- [ ] NAT 1004 (current FY) ingested with SHA-256 checksum recorded
- [ ] NAT 1004 Schedule 8 (current FY) ingested
- [ ] NAT 3539 tax tables (current FY) ingested for cross-verification
- [ ] BAS Instructions (current FY) ingested
- [ ] GIC/SIC rate table (current + last 5 years) ingested
- [ ] SGR 2009/2 ingested
- [ ] GSTR 2000/17 and GSTR 2006/9 ingested
- [ ] All documents carry version date and source URL
- [ ] All documents have SHA-256 checksum at ingestion time
- [ ] Chunking respects section boundaries (no mid-section splits)
- [ ] Cross-references between chunks preserved as metadata
- [ ] Authority tier tag assigned to every document (Tier 1-8)
- [ ] Retrieval ranking weights authority tier
- [ ] Historical version retention enabled (do not overwrite on update)
- [ ] No excluded document types present in corpus
- [ ] Withdrawal/supersession status checked for all ATO rulings

### Phase 2 Readiness

- [ ] All Phase 1 checks pass
- [ ] All Phase 2 documents ingested
- [ ] ATOID selection reviewed for relevance (not all 3000+ needed)
- [ ] Working holiday maker and foreign resident schedules ingested
- [ ] FTC/WET/LCT legislation ingested if those tax types are active
- [ ] Penalty remission practice statements ingested

### Phase 3 / Enterprise Readiness

- [ ] All Phase 1 and 2 checks pass
- [ ] Complete TR/TD/PCG/LCR database ingested
- [ ] ATOID database ingested with fact-pattern metadata
- [ ] Case law indexed by statutory provision referenced
- [ ] Explanatory Memoranda linked to corresponding legislation
- [ ] RBA cash rate history complete
- [ ] Automated update pipeline operational for all document classes
- [ ] Update SLAs defined and measured per document class
- [ ] Corpus staleness alerting operational (flag documents >90 days without currency check)
- [ ] Full provenance chain auditable for every document (source, date, checksum, ingestion date)

---

**End of Specification**
