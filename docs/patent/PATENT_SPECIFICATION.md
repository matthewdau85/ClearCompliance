# Australian Standard Patent — Complete Specification

> **IMPORTANT**: This document is a draft specification prepared for filing guidance.
> It must be reviewed by a registered Australian patent attorney before filing.
> A patent attorney can ensure claims are optimally drafted and prior art is properly addressed.

---

## Filing Checklist

| Document | Status | Notes |
|---|---|---|
| Patent Request (online via IP Australia) | To file | $400 online filing fee |
| Complete Specification (this document) | DRAFT | Requires attorney review |
| Abstract | Included below | 150 words max |
| Drawings description | Included below | 6 figures described |
| Request for Examination | File later | $550, up to 5 years from filing |
| Priority claim (if provisional filed first) | Optional | Provisional = $100, 12-month conversion window |

**Recommended approach**: File a provisional application first ($100) to secure priority date, then convert to standard within 12 months after attorney review.

---

## TITLE OF INVENTION

**Automated Multi-Source Tax Compliance Management System with Cryptographically-Verified Audit Trail and Real-Time Regulatory Obligation Computation**

---

## TECHNICAL FIELD

[0001] The present invention relates to computer-implemented systems for automated tax compliance management. More particularly, the invention relates to a system and method for ingesting financial data from multiple heterogeneous source systems, computing regulatory obligation states in real-time, maintaining a cryptographically-verified immutable audit trail, and generating regulatory lodgement forms with full source-entry traceability.

[0002] The invention has particular application in the field of Australian taxation compliance, including Pay As You Go Withholding (PAYGW), Goods and Services Tax (GST), Superannuation Guarantee, Fringe Benefits Tax (FBT), and Business Activity Statement (BAS) preparation and lodgement, though the principles are applicable to tax compliance management in any jurisdiction.

---

## BACKGROUND ART

[0003] Businesses operating in Australia are subject to multiple concurrent tax obligations administered by the Australian Taxation Office (ATO). These obligations include PAYGW (withholding tax from employee wages), GST (consumption tax on goods and services), Superannuation Guarantee (mandatory employer contributions to employee retirement funds), FBT (tax on non-cash employee benefits), and PAYG Instalments (prepayment of income tax). Each obligation has distinct calculation rules, reporting periods, lodgement deadlines, and regulatory forms.

[0004] The current state of the art for managing these obligations typically involves one or more of the following approaches:

[0005] First, manual processes where a bookkeeper or accountant extracts data from accounting software, payroll systems, and bank statements, manually calculates tax amounts, and manually prepares BAS forms for lodgement. This approach is error-prone, time-consuming, and provides no automated audit trail.

[0006] Second, single-source accounting software (such as Xero, MYOB, or QuickBooks) that can prepare BAS from transactions recorded within that single system. However, these systems do not reconcile data across multiple source systems (e.g., a business using one system for accounting and a different system for payroll), cannot detect anomalies across data sources, and do not provide cryptographically-verified evidence of compliance.

[0007] Third, specialised tax compliance services provided by tax agents who manually aggregate data from multiple client systems. This approach is expensive, introduces delays, and creates a dependency on external parties.

[0008] A significant technical problem with existing approaches is the lack of data integrity verification across the compliance lifecycle. When tax amounts are calculated from source data, there is no cryptographic proof linking the final regulatory form (e.g., a BAS) back to the individual source transactions. If a source transaction is later modified or deleted, there is no automated mechanism to detect the tampering or its impact on previously lodged regulatory forms.

[0009] Another technical problem is multi-source data reconciliation. Businesses commonly use different software systems for different functions (e.g., Xero for accounting, KeyPay for payroll, Basiq for bank feeds). Each system uses different data schemas, APIs, authentication methods, and update frequencies. There is no existing system that normalises data from all these sources into a unified compliance state while maintaining provenance tracking for each data element.

[0010] A further technical problem is the detection of compliance anomalies. When a business processes hundreds or thousands of transactions per period, statistical anomalies (such as unusually high withholding rates or GST amounts that deviate significantly from historical patterns) are invisible to manual review. Existing systems do not apply statistical analysis to compliance data streams.

[0011] Yet another technical problem is multi-tenant data isolation in shared-infrastructure compliance systems. When multiple organisations use a single deployment of compliance software, preventing cross-tenant data leakage requires more than application-level access control. A technical mechanism is needed to enforce data isolation at the database query level, independent of application logic.

---

## SUMMARY OF INVENTION

### Technical Problem

[0012] There exists a need for a computer-implemented system that solves the technical problems of: (a) normalising and reconciling financial data from multiple heterogeneous source systems with different data schemas and APIs; (b) computing regulatory obligation states in real-time across multiple concurrent tax types; (c) maintaining a cryptographically-verified, immutable audit trail linking regulatory forms to individual source transactions; (d) detecting statistical anomalies in compliance data streams; and (e) enforcing multi-tenant data isolation at the database query level in shared-infrastructure deployments.

### Solution

[0013] According to a first aspect of the invention, there is provided a computer-implemented tax compliance management system comprising:

[0014] (a) a data ingestion module configured to receive financial transaction data from a plurality of heterogeneous external source systems via respective connector interfaces, each connector interface implementing a normalisation layer that transforms source-specific data schemas into a unified transaction schema, and each imported transaction being assigned an idempotency key derived from the source system identifier and external transaction identifier to prevent duplicate ingestion;

[0015] (b) an immutable ledger subsystem configured to store normalised financial transactions as append-only ledger entries, wherein each ledger entry is associated with a temporal period and an account, and wherein the ledger subsystem enforces immutability through database middleware that intercepts and rejects any update or delete operation on ledger entry records;

[0016] (c) a compliance computation engine configured to compute, in real-time, regulatory obligation states for a plurality of tax types from the ledger entries associated with a given temporal period, wherein the computation engine uses a plugin architecture that loads jurisdiction-specific and year-specific tax calculation rules, rates, and thresholds;

[0017] (d) a hash-chained audit subsystem configured to record every data mutation as an audit event, wherein each audit event includes a cryptographic hash computed from the event payload concatenated with the hash of the immediately preceding audit event, thereby forming a tamper-evident hash chain, and wherein a verification function can traverse the chain to detect any modification to historical audit events;

[0018] (e) an anomaly detection module configured to apply statistical analysis to compliance data, including z-score analysis on tax withholding rates and GST amounts across temporal periods, to identify transactions or periods that deviate significantly from historical patterns;

[0019] (f) a regulatory form generation module configured to generate jurisdiction-specific regulatory forms (including but not limited to Business Activity Statements) from the computed compliance state, wherein each field of the generated form is linked to the specific ledger entries from which it was derived, providing full source-entry traceability;

[0020] (g) an evidence pack generation module configured to produce a cryptographically-signed archive for a locked temporal period, comprising a period metadata record, a complete ledger snapshot, the associated hash-chained audit events, and a manifest containing individual file checksums and a digital signature, suitable for regulatory audit purposes; and

[0021] (h) a tenant isolation subsystem configured to enforce data isolation at the database query level by automatically injecting a tenant identifier into every database query via asynchronous execution context propagation, independent of application-level access control.

### Advantageous Effects

[0022] The system of the present invention provides the following technical advantages over the prior art:

[0023] First, the multi-source data ingestion with idempotency-keyed deduplication ensures that financial data from any number of heterogeneous source systems is accurately consolidated without duplication, even in the presence of network failures or retry conditions.

[0024] Second, the hash-chained audit trail provides cryptographic proof of data integrity throughout the compliance lifecycle. Any modification to a historical audit event breaks the hash chain, which is detectable by the verification function. This provides a level of tamper-evidence that is not available in conventional accounting software.

[0025] Third, the plugin-based compliance computation engine allows tax calculation rules to be updated independently of the core system, enabling rapid adaptation to legislative changes without requiring system-wide updates.

[0026] Fourth, the source-entry traceability in regulatory form generation provides a direct, verifiable link from each field of a regulatory form back to the individual transactions from which it was derived, enabling automated audit reconstruction.

[0027] Fifth, the anomaly detection module identifies compliance irregularities that would be invisible to manual review, reducing the risk of inadvertent non-compliance.

[0028] Sixth, the database-level tenant isolation eliminates the class of cross-tenant data leakage vulnerabilities that arise from application-level access control errors, providing a stronger isolation guarantee for shared-infrastructure deployments.

---

## BRIEF DESCRIPTION OF DRAWINGS

[0029] The invention will be described with reference to the following drawings:

[0030] **Figure 1** is a system architecture diagram showing the major components of the tax compliance management system and their interconnections.

[0031] **Figure 2** is a data flow diagram showing the path of a financial transaction from an external source system through the data ingestion module, normalisation layer, ledger subsystem, and compliance computation engine.

[0032] **Figure 3** is a diagram showing the structure of the hash-chained audit trail, illustrating how each audit event references the hash of the preceding event.

[0033] **Figure 4** is a flowchart showing the regulatory form generation process, illustrating how ledger entries are aggregated into BAS fields with source-entry traceability.

[0034] **Figure 5** is a diagram showing the multi-tenant isolation mechanism, illustrating how the tenant identifier is propagated through asynchronous execution context and injected into database queries.

[0035] **Figure 6** is a diagram showing the evidence pack generation process, illustrating the composition of the archive and the cryptographic signing of the manifest.

---

## DESCRIPTION OF EMBODIMENTS

### System Architecture

[0036] Referring to Figure 1, the tax compliance management system 100 comprises a server system including one or more processors, memory, and persistent storage, configured to execute the following modules:

[0037] A data ingestion module 110, an immutable ledger subsystem 120, a compliance computation engine 130, a hash-chained audit subsystem 140, an anomaly detection module 150, a regulatory form generation module 160, an evidence pack generation module 170, and a tenant isolation subsystem 180.

[0038] The system 100 communicates with a plurality of external source systems 200 via connector interfaces 210. Each connector interface 210 is specific to a particular type of external source system, including but not limited to: bank feed systems 201 (via Open Banking APIs), accounting software systems 202 (via OAuth 2.0-authenticated REST APIs), payroll systems 203 (via API key-authenticated REST APIs), and regulatory authority portals 204 (via machine credential-authenticated SBR endpoints).

### Data Ingestion Module

[0039] The data ingestion module 110 receives financial transaction data from external source systems 200 via connector interfaces 210. Each connector interface 210 implements a normalisation layer 211 that transforms the source-specific data schema into a unified transaction schema.

[0040] The unified transaction schema comprises: an external identifier (unique within the source system), a transaction date, an amount in integer cents (avoiding floating-point precision errors), a description, an optional balance, a category indicator, and source-specific metadata.

[0041] Upon receiving a batch of transactions from a connector interface 210, the data ingestion module 110 performs the following operations for each transaction:

[0042] (a) Computes an idempotency key by concatenating the connector integration identifier with the external transaction identifier, in the form "connector:{integrationId}:{externalId}". This key uniquely identifies the transaction across the entire system.

[0043] (b) Checks the idempotency key against existing ledger entries. If a matching key exists, the transaction is skipped (deduplicated).

[0044] (c) Resolves the internal account by consulting an account mapping table 212 that maps external account identifiers to internal account identifiers.

[0045] (d) Determines the ledger entry type by analysing the transaction category. A category-to-entry-type mapping function classifies transactions as payroll gross, PAYGW withheld, GST collected, GST paid, funding allocated, or adjustment based on keyword analysis of the category field.

[0046] (e) Identifies the appropriate temporal period by matching the transaction date to open periods. Only periods in an OPEN state accept new ledger entries.

[0047] (f) Creates an immutable ledger entry in the ledger subsystem 120 with the normalised data, idempotency key, and full source provenance metadata.

[0048] The data ingestion module 110 records synchronisation metrics for each batch operation, including: the count of transactions fetched from the source, the count imported, the count skipped (duplicates), the count failed, and the elapsed duration. These metrics are persisted in a synchronisation log for operational monitoring.

### Immutable Ledger Subsystem

[0049] The immutable ledger subsystem 120 stores financial transactions as append-only ledger entries. Each ledger entry comprises: a unique identifier, an organisation identifier, an account identifier, a period identifier, an entry type (from a defined enumeration), an amount in integer cents, a description, source metadata, an idempotency key, and a posted-at timestamp.

[0050] Immutability is enforced by a database middleware layer 121 that intercepts all database operations directed at the ledger entry table. The middleware 121 permits CREATE operations and READ operations but rejects UPDATE and DELETE operations by throwing an immutability violation error. This enforcement operates at the database driver level, independent of application logic, ensuring that no code path can modify or remove a ledger entry once posted.

[0051] Account balances are computed deterministically by summing all ledger entries for a given account and period, ordered by creation timestamp and identifier (to ensure deterministic ordering of entries with identical timestamps). This computation is performed on demand rather than stored, eliminating the class of consistency errors that arise from cached or pre-computed balances.

### Compliance Computation Engine

[0052] The compliance computation engine 130 computes regulatory obligation states from ledger entries using a plugin architecture 131. Each plugin 132 encapsulates the tax calculation rules, rates, and thresholds for a specific jurisdiction and financial year.

[0053] In one embodiment directed at Australian taxation, the plugin architecture supports the following tax calculation types:

[0054] (a) PAYGW (Pay As You Go Withholding): calculated using coefficient tables published by the ATO as NAT 1004 Schedule 1. The plugin stores the tax-free threshold, scale-specific bracket boundaries, coefficients (a) and constants (b) for each bracket, and applies the formula: Tax = a x WeeklyEquivalent - b. Multiple scales are supported (no tax-free threshold, tax-free threshold claimed, foreign resident, working holiday maker).

[0055] (b) GST (Goods and Services Tax): calculated at the standard rate (currently 10%) with support for GST-inclusive and GST-exclusive computations, exemption categories, and the registration threshold.

[0056] (c) Superannuation Guarantee: calculated at the legislated rate (currently 11.5%, increasing to 12% from 1 July 2025) with a maximum contribution base cap.

[0057] (d) FBT (Fringe Benefits Tax): calculated at the legislated rate (currently 47%) with Type 1 and Type 2 gross-up factors.

[0058] (e) Medicare Levy: calculated at 2% with shade-in thresholds for low-income earners and surcharge tiers for taxpayers without private health insurance.

[0059] (f) PAYG Instalments: calculated using either the amount-based or rate-based method with GDP uplift factor.

[0060] The plugin architecture 131 maintains a registry of plugins indexed by jurisdiction and effective date range. When a tax calculation is requested, the engine 130 selects the plugin 132 whose effective date range encompasses the requested calculation date. This enables the system to correctly compute tax amounts for historical periods using the rates that were in effect at that time, and to seamlessly transition to new rates when legislative changes take effect.

### Hash-Chained Audit Subsystem

[0061] The hash-chained audit subsystem 140 records every data mutation in the system as an audit event. Each audit event comprises: an organisation identifier, an entity type identifier, an entity identifier, an action type (CREATE, UPDATE, DELETE, or ACCESS), an actor user identifier, a request correlation identifier, a changes payload (recording old and new values for each modified field), metadata, a reference to the hash of the preceding audit event (previousHash), and the computed hash of the current event (currentHash).

[0062] The currentHash is computed by: (a) constructing a canonical JSON representation of the audit event payload (with deterministic key ordering and no whitespace); (b) concatenating this representation with the previousHash value; and (c) computing the SHA-256 hash of the concatenated string.

[0063] This construction forms a hash chain where each event cryptographically depends on all preceding events. Any modification to a historical audit event will change its hash, which will not match the previousHash reference in the subsequent event, thereby breaking the chain.

[0064] The audit subsystem 140 provides a verification function that traverses the entire hash chain for an organisation, recomputing each hash from the stored event payload and comparing it to the stored currentHash. If any mismatch is detected, the verification function reports the position and nature of the chain break, indicating potential tampering.

[0065] Like ledger entries, audit events are protected by the database middleware layer 121, which rejects UPDATE and DELETE operations on audit event records.

### Anomaly Detection Module

[0066] The anomaly detection module 150 applies statistical analysis to compliance data to identify irregular patterns. In one embodiment, the module implements z-score analysis on tax withholding rates and GST amounts across temporal periods.

[0067] For a given metric (e.g., effective PAYGW withholding rate per period), the module: (a) collects the metric value for all available historical periods; (b) computes the mean and standard deviation of the historical values; (c) computes the z-score for each period as (value - mean) / standardDeviation; and (d) flags any period where the absolute z-score exceeds a configurable threshold (default: 2.0) as anomalous.

[0068] The module requires a minimum number of data points (default: 3 periods) before analysis is meaningful. When insufficient data is available, the module reports that anomaly detection is not yet available rather than producing unreliable results.

[0069] The module also implements linear regression forecasting on historical locked periods to predict expected values for future periods. Significant deviations between predicted and actual values trigger forecast deviation alerts.

### Regulatory Form Generation Module

[0070] The regulatory form generation module 160 generates jurisdiction-specific regulatory forms from the computed compliance state. In the Australian embodiment, the module generates Business Activity Statements (BAS) with the following process:

[0071] (a) The module receives a reference to a locked temporal period (only locked periods may generate regulatory forms, as locking signifies that the data has been reconciled and verified).

[0072] (b) For each BAS field (e.g., W1 for total salary/wages, W2 for amounts withheld, 1A for GST on sales, 1B for GST on purchases), the module aggregates the relevant ledger entries by entry type.

[0073] (c) Each BAS field value is stored alongside an array of the specific ledger entry identifiers from which it was derived. This source-entry mapping enables full traceability: for any value on a regulatory form, the system can identify the exact transactions that contributed to it.

[0074] (d) The module computes derived fields (such as Label 9, the total amount payable, which equals GST payable plus total PAYGW) from the aggregated values.

[0075] (e) The generated form transitions through a defined state machine: DRAFT (generated but not yet lodged), LODGED (submitted to the regulatory authority), and PAID (payment confirmed). Each state transition is recorded in the audit subsystem 140.

### Evidence Pack Generation Module

[0076] The evidence pack generation module 170 produces a cryptographically-signed archive for a locked temporal period, suitable for regulatory audit purposes. The archive comprises:

[0077] (a) A period metadata record containing the period identifier, type, date boundaries, status, and version.

[0078] (b) A complete ledger snapshot containing all ledger entries for the period with computed account balances.

[0079] (c) The hash-chained audit events associated with the period.

[0080] (d) Run metadata recording the generator version, generation timestamp, and environment identifier.

[0081] (e) A manifest containing: the SHA-256 checksum of each component file, the file sizes, and a digital signature computed over the manifest contents using a configurable signing key.

[0082] The evidence pack can be exported as a JSON structure or as a ZIP archive containing individual component files. A verification endpoint accepts an evidence pack and recomputes all checksums and the signature to confirm integrity.

### Tenant Isolation Subsystem

[0083] The tenant isolation subsystem 180 enforces data isolation in multi-tenant deployments. The subsystem operates at the database query level using asynchronous execution context propagation.

[0084] When a request is received by the system, an authentication middleware 181 identifies the requesting organisation and stores the organisation identifier in an asynchronous local storage context 182. This context is propagated automatically through all asynchronous operations spawned by the request, without explicit parameter passing.

[0085] A database middleware layer 183 intercepts every database query directed at tenant-scoped tables (in one embodiment, 24 tables are tenant-scoped). For CREATE operations, the middleware automatically sets the organisation identifier field to the value from the asynchronous context. For READ, UPDATE, and DELETE operations, the middleware injects an additional filter condition restricting results to the organisation identifier from the asynchronous context.

[0086] This mechanism ensures that: (a) no application code can accidentally query data belonging to another tenant; (b) no application code can create records without a tenant association; and (c) the isolation enforcement is independent of application logic, operating at the database driver level.

### Reconciliation

[0087] The system includes a reconciliation module 190 that verifies data integrity by comparing expected tax amounts (computed from source data through the compliance computation engine 130) against actual ledger balances. A variance metric is computed for each tax account, and a configurable threshold (default: 1%) determines whether the period is eligible for locking. Periods with unresolved variances above the threshold cannot be locked, preventing the generation of potentially incorrect regulatory forms.

### Industrial Applicability

[0088] The system of the present invention is applicable to any business or organisation subject to multiple concurrent tax obligations, and to any tax agent, BAS agent, or accounting firm managing compliance for multiple clients. The multi-tenant architecture enables deployment as a software-as-a-service (SaaS) platform or as a single-tenant desktop application with an embedded database.

### Reference Signs List

| Sign | Component |
|---|---|
| 100 | Tax compliance management system |
| 110 | Data ingestion module |
| 120 | Immutable ledger subsystem |
| 121 | Database immutability middleware |
| 130 | Compliance computation engine |
| 131 | Plugin architecture |
| 132 | Tax calculation plugin |
| 140 | Hash-chained audit subsystem |
| 150 | Anomaly detection module |
| 160 | Regulatory form generation module |
| 170 | Evidence pack generation module |
| 180 | Tenant isolation subsystem |
| 181 | Authentication middleware |
| 182 | Asynchronous local storage context |
| 183 | Database tenant isolation middleware |
| 190 | Reconciliation module |
| 200 | External source systems |
| 201 | Bank feed systems |
| 202 | Accounting software systems |
| 203 | Payroll systems |
| 204 | Regulatory authority portals |
| 210 | Connector interfaces |
| 211 | Normalisation layer |
| 212 | Account mapping table |

---

## CLAIMS

**1.** A computer-implemented tax compliance management system comprising:

a server system including at least one processor, memory, and persistent storage;

a data ingestion module executed by the processor, configured to receive financial transaction data from a plurality of heterogeneous external source systems via respective connector interfaces, each connector interface comprising a normalisation layer that transforms a source-specific data schema into a unified transaction schema, and configured to assign each imported transaction an idempotency key derived from a source system identifier and an external transaction identifier;

an immutable ledger subsystem configured to store normalised financial transactions as append-only ledger entries, wherein a database middleware layer intercepts and rejects update and delete operations directed at ledger entry records;

a compliance computation engine configured to compute regulatory obligation states for a plurality of tax types from ledger entries associated with a temporal period, comprising a plugin architecture that loads jurisdiction-specific and year-specific tax calculation rules, rates, and thresholds;

a hash-chained audit subsystem configured to record data mutations as audit events, wherein each audit event includes a cryptographic hash computed from the event payload concatenated with the hash of the immediately preceding audit event, forming a tamper-evident hash chain; and

a regulatory form generation module configured to generate jurisdiction-specific regulatory forms from the computed compliance state, wherein each field of a generated form is linked to specific ledger entry identifiers from which it was derived.

**2.** The system of claim 1, wherein the data ingestion module is further configured to check each idempotency key against existing ledger entries and skip transactions with matching keys, thereby preventing duplicate ingestion.

**3.** The system of claim 1, further comprising an anomaly detection module configured to apply z-score analysis to compliance metrics across temporal periods and flag periods where the absolute z-score exceeds a configurable threshold.

**4.** The system of claim 3, wherein the anomaly detection module is further configured to apply linear regression forecasting on historical locked periods to predict expected values for future periods.

**5.** The system of claim 1, further comprising an evidence pack generation module configured to produce a cryptographically-signed archive for a locked temporal period, the archive comprising a period metadata record, a complete ledger snapshot, associated hash-chained audit events, and a manifest containing individual file checksums and a digital signature.

**6.** The system of claim 1, further comprising a tenant isolation subsystem configured to enforce data isolation at the database query level by:

storing an organisation identifier in an asynchronous local storage context upon request authentication;

propagating the context through all asynchronous operations spawned by the request; and

intercepting database queries via a database middleware layer to automatically inject the organisation identifier as a filter condition.

**7.** The system of claim 1, wherein the compliance computation engine further comprises a reconciliation function configured to compare expected tax amounts computed from source data against actual ledger balances, compute a variance metric for each tax account, and prevent locking of temporal periods where the variance exceeds a configurable threshold.

**8.** The system of claim 1, wherein the hash-chained audit subsystem further comprises a verification function configured to traverse the hash chain for an organisation, recompute each hash from stored event payloads, and report any position where a recomputed hash does not match the stored hash.

**9.** The system of claim 1, wherein amounts in the unified transaction schema and ledger entries are represented as integer cents, avoiding floating-point precision errors in financial calculations.

**10.** The system of claim 1, wherein the regulatory form generation module is configured to generate Australian Business Activity Statements comprising fields derived from ledger entry types including payroll gross amounts, PAYGW withheld amounts, GST collected amounts, and GST paid amounts, with each field value accompanied by an array of contributing ledger entry identifiers.

**11.** The system of claim 1, wherein the regulatory form generation module enforces a state machine comprising DRAFT, LODGED, and PAID states, wherein each state transition is recorded as an audit event in the hash-chained audit subsystem.

**12.** The system of claim 5, wherein the evidence pack generation module computes a root hash of the locked temporal period by hashing the concatenation of all ledger entries and computed balances, and includes the root hash in the signed manifest.

**13.** The system of claim 1, wherein the plugin architecture maintains a registry of tax calculation plugins indexed by jurisdiction identifier and effective date range, and selects the plugin whose effective date range encompasses a requested calculation date.

**14.** A computer-implemented method of managing tax compliance, the method comprising:

receiving financial transaction data from a plurality of heterogeneous external source systems via respective connector interfaces, each connector interface normalising source-specific data into a unified transaction schema;

assigning each transaction an idempotency key and checking for duplicate keys to prevent duplicate ingestion;

storing normalised transactions as append-only ledger entries in an immutable ledger, wherein immutability is enforced by database middleware that rejects update and delete operations;

computing regulatory obligation states for a plurality of tax types using a plugin-based compliance computation engine that loads jurisdiction-specific rules;

recording each data mutation as an audit event in a hash chain, wherein each event includes a cryptographic hash dependent on all preceding events;

generating regulatory forms with source-entry traceability, wherein each form field is linked to the specific ledger entries from which it was derived; and

producing cryptographically-signed evidence archives for locked periods.

**15.** The method of claim 14, further comprising:

applying z-score analysis to compliance metrics across temporal periods to detect anomalies; and

applying linear regression forecasting to predict expected compliance values for future periods.

**16.** The method of claim 14, further comprising:

storing a tenant identifier in an asynchronous execution context upon request authentication; and

automatically injecting the tenant identifier into all database queries via database middleware, independent of application logic.

**17.** A non-transitory computer-readable storage medium storing instructions that, when executed by one or more processors, cause the processors to implement the system of claim 1.

**18.** The system of claim 6, wherein the tenant isolation subsystem is configured to enforce isolation on a defined set of database tables, and wherein tables not in the defined set are accessible without tenant filtering.

**19.** The system of claim 1, wherein the data ingestion module records synchronisation metrics for each batch operation including counts of transactions fetched, imported, skipped, and failed, and elapsed duration, and persists the metrics in a synchronisation log.

**20.** The system of claim 1, wherein the immutable ledger subsystem computes account balances deterministically by summing ledger entries ordered by creation timestamp and identifier, without maintaining pre-computed balance records.

---

## ABSTRACT

A computer-implemented tax compliance management system ingests financial data from multiple heterogeneous source systems via normalising connector interfaces with idempotency-keyed deduplication. Normalised transactions are stored as append-only ledger entries enforced by database middleware. A plugin-based compliance computation engine computes regulatory obligation states using jurisdiction-specific and year-specific tax rules. A hash-chained audit subsystem records every data mutation with cryptographic integrity, forming a tamper-evident chain verifiable by a traversal function. A regulatory form generation module produces jurisdiction-specific forms (such as Australian Business Activity Statements) with full source-entry traceability linking each form field to contributing ledger entries. An evidence pack module generates cryptographically-signed period archives for regulatory audit. A tenant isolation subsystem enforces database-level data isolation via asynchronous execution context propagation, independent of application logic.

---

## DRAWINGS

*Note: Formal drawings should be prepared by a patent illustrator in black and white line art format per IP Australia requirements. The descriptions above (Figures 1-6) specify what each drawing should depict.*

---

## APPENDIX — FILING INSTRUCTIONS

### Step 1: File Provisional Application (Recommended)

1. Go to https://www.ipaustralia.gov.au/patents/how-to-apply-for-a-standard-patent
2. File online via IP Australia portal
3. Include: Title + Description sections (claims optional for provisional)
4. Fee: $100
5. This secures your priority date

### Step 2: Engage Patent Attorney

Within the 12-month provisional window:
1. Have a registered patent attorney review and refine claims
2. Conduct a prior art search (attorney can arrange)
3. Prepare formal drawings
4. File the complete standard patent application ($400)

### Step 3: Request Examination

- Can be filed up to 5 years from filing date
- Fee: $550
- Processing time: ~12 months
- You have 12 months to respond to any examination reports

### Step 4: Acceptance and Grant

- Once accepted, published for 3-month opposition period
- If no opposition, patent is granted
- Total term: 20 years from filing date
- Annual renewal fees from year 5

### Estimated Costs

| Item | Cost |
|---|---|
| Provisional filing (online) | $100 |
| Patent attorney review + prior art search | $3,000 - $6,000 |
| Standard patent filing (online) | $400 |
| Request for examination | $550 |
| Attorney responses to examination reports | $1,500 - $4,000 |
| Acceptance fee (up to 20 claims) | $300 |
| **Total estimate** | **$5,850 - $11,350** |

### Key Legal Note

Under the Aristocrat Technologies v Commissioner of Patents decision ([2025] FCAFC 131), affirmed by the High Court in February 2026, computer-implemented inventions are patentable in Australia where the claimed invention, considered as a whole, produces an artificial state of affairs and a useful result. The claims in this specification are drafted to emphasise the technical system architecture and its practical outputs, consistent with this legal standard.
