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
| Drawings description | Included below | 8 figures described |
| Request for Examination | File later | $550, up to 5 years from filing |
| Priority claim (if provisional filed first) | Optional | Provisional = $100, 12-month conversion window |

**Recommended approach**: File a provisional application first ($100) to secure priority date, then convert to standard within 12 months after attorney review.

---

## TITLE OF INVENTION

**Automated Multi-Source Tax Compliance Management System with Cryptographically-Verified Audit Trail, Real-Time Regulatory Obligation Computation, and Automated Trust-Funded Payment Pipeline**

---

## TECHNICAL FIELD

[0001] The present invention relates to computer-implemented systems for automated tax compliance management. More particularly, the invention relates to a system and method for ingesting financial data from multiple heterogeneous source systems, computing regulatory obligation states in real-time, maintaining a cryptographically-verified immutable audit trail, generating regulatory lodgment forms with full source-entry traceability, and automating tax payment through a trust-funded payment pipeline with multiple routing methods.

[0002] The invention has particular application in the field of Australian taxation compliance, including Pay As You Go Withholding (PAYGW), Goods and Services Tax (GST), Superannuation Guarantee, Fringe Benefits Tax (FBT), PAYG Instalments, Fuel Tax Credits (FTC), Wine Equalisation Tax (WET), Luxury Car Tax (LCT), Payroll Tax, and Business Activity Statement (BAS) preparation and lodgment, though the principles are applicable to tax compliance management in any jurisdiction.

---

## BACKGROUND ART

[0003] Businesses operating in Australia are subject to multiple concurrent tax obligations administered by the Australian Taxation Office (ATO). These obligations include PAYGW (withholding tax from employee wages), GST (consumption tax on goods and services), Superannuation Guarantee (mandatory employer contributions to employee retirement funds), FBT (tax on non-cash employee benefits), PAYG Instalments (prepayment of income tax), Fuel Tax Credits, Wine Equalisation Tax, Luxury Car Tax, and state-administered Payroll Tax. Each obligation has distinct calculation rules, reporting periods, lodgment deadlines, and regulatory forms.

[0004] The current state of the art for managing these obligations typically involves one or more of the following approaches:

[0005] First, manual processes where a bookkeeper or accountant extracts data from accounting software, payroll systems, and bank statements, manually calculates tax amounts, and manually prepares BAS forms for lodgment. This approach is error-prone, time-consuming, and provides no automated audit trail.

[0006] Second, single-source accounting software (such as Xero, MYOB, or QuickBooks) that can prepare BAS from transactions recorded within that single system. However, these systems do not reconcile data across multiple source systems (e.g., a business using one system for accounting and a different system for payroll), cannot detect anomalies across data sources, and do not provide cryptographically-verified evidence of compliance.

[0007] Third, specialised tax compliance services provided by tax agents who manually aggregate data from multiple client systems. This approach is expensive, introduces delays, and creates a dependency on external parties.

[0008] A significant technical problem with existing approaches is the lack of data integrity verification across the compliance lifecycle. When tax amounts are calculated from source data, there is no cryptographic proof linking the final regulatory form (e.g., a BAS) back to the individual source transactions. If a source transaction is later modified or deleted, there is no automated mechanism to detect the tampering or its impact on previously lodged regulatory forms.

[0009] Another technical problem is multi-source data reconciliation. Businesses commonly use different software systems for different functions (e.g., Xero for accounting, KeyPay for payroll, Basiq for bank feeds). Each system uses different data schemas, APIs, authentication methods, and update frequencies. There is no existing system that normalises data from all these sources into a unified compliance state while maintaining provenance tracking for each data element.

[0010] A further technical problem is the detection of compliance anomalies. When a business processes hundreds or thousands of transactions per period, statistical anomalies (such as unusually high withholding rates or GST amounts that deviate significantly from historical patterns) are invisible to manual review. Existing systems do not apply statistical analysis to compliance data streams.

[0011] Yet another technical problem is multi-tenant data isolation in shared-infrastructure compliance systems. When multiple organisations use a single deployment of compliance software, preventing cross-tenant data leakage requires more than application-level access control. A technical mechanism is needed to enforce data isolation at the database query level, independent of application logic.

[0012] A still further technical problem is the gap between BAS lodgment and tax payment. After a regulatory form is prepared and lodged, the actual transfer of funds to the tax authority is typically a separate manual process. This creates a risk of late payment, underpayment, or cash flow mismanagement. No existing SME-accessible platform automates the end-to-end flow from regulatory form lodgment to verified tax payment through a trust-funded mechanism.

---

## SUMMARY OF INVENTION

### Technical Problem

[0013] There exists a need for a computer-implemented system that solves the technical problems of: (a) normalising and reconciling financial data from multiple heterogeneous source systems with different data schemas and APIs; (b) computing regulatory obligation states in real-time across multiple concurrent tax types; (c) maintaining a cryptographically-verified, immutable audit trail linking regulatory forms to individual source transactions; (d) detecting statistical anomalies in compliance data streams; (e) enforcing multi-tenant data isolation at the database query level in shared-infrastructure deployments; and (f) automating the end-to-end flow from regulatory form lodgment through trust-funded tax payment with multi-method routing and reconciliation.

### Solution

[0014] According to a first aspect of the invention, there is provided a computer-implemented tax compliance management system comprising:

[0015] (a) a data ingestion module configured to receive financial transaction data from a plurality of heterogeneous external source systems via respective connector interfaces, each connector interface implementing a normalisation layer that transforms source-specific data schemas into a unified transaction schema, and each imported transaction being assigned an idempotency key derived from the source system identifier and external transaction identifier to prevent duplicate ingestion;

[0016] (b) an immutable ledger subsystem configured to store normalised financial transactions as append-only ledger entries, wherein each ledger entry is associated with a temporal period and an account, and wherein the ledger subsystem enforces immutability through database middleware that intercepts and rejects any update or delete operation on ledger entry records;

[0017] (c) a compliance computation engine configured to compute, in real-time, regulatory obligation states for a plurality of tax types from the ledger entries associated with a given temporal period, wherein the computation engine uses a plugin architecture that loads jurisdiction-specific and year-specific tax calculation rules, rates, and thresholds;

[0018] (d) a hash-chained audit subsystem configured to record every data mutation as an audit event, wherein each audit event includes a SHA-256 cryptographic hash computed from the event payload concatenated with the hash of the immediately preceding audit event, thereby forming a tamper-evident hash chain, and wherein a verification function can traverse the chain to detect any modification to historical audit events;

[0019] (e) an anomaly detection module configured to apply statistical analysis to compliance data, including z-score analysis on tax withholding rates and GST amounts across temporal periods, to identify transactions or periods that deviate significantly from historical patterns;

[0020] (f) a regulatory form generation module configured to generate jurisdiction-specific regulatory forms (including but not limited to Business Activity Statements) from the computed compliance state, wherein each field of the generated form is linked to the specific ledger entries from which it was derived, providing full source-entry traceability;

[0021] (g) an evidence pack generation module configured to produce a digitally-signed archive for a locked temporal period, comprising a period metadata record, a complete ledger snapshot, the associated hash-chained audit events, and a manifest containing individual file checksums and an Ed25519 digital signature computed over the manifest, suitable for regulatory audit purposes and independently verifiable without platform access;

[0022] (h) a tenant isolation subsystem configured to enforce data isolation at the database query level by automatically injecting a tenant identifier into every database query via asynchronous execution context propagation, independent of application-level access control, wherein the subsystem enforces isolation on a defined set of 30 database tables;

[0023] (i) a trust account sub-ledger module configured to maintain a segregated ledger tracking funds reserved for tax payment obligations, enabling pre-allocation of funds against computed tax liabilities, balance queries, and fund transfers; and

[0024] (j) an automated payment pipeline subsystem configured to, upon lodgment of a regulatory form, automatically initiate payment of the tax liability from the trust account to the tax authority via a priority-ordered routing mechanism supporting multiple payment methods, the pipeline comprising a balance verification step, a time-limited trust hold, a gateway submission step, and settlement confirmation with reconciliation.

### Advantageous Effects

[0025] The system of the present invention provides the following technical advantages over the prior art:

[0026] First, the multi-source data ingestion with idempotency-keyed deduplication ensures that financial data from any number of heterogeneous source systems is accurately consolidated without duplication, even in the presence of network failures or retry conditions.

[0027] Second, the hash-chained audit trail provides cryptographic proof of data integrity throughout the compliance lifecycle. Any modification to a historical audit event breaks the hash chain, which is detectable by the verification function. This provides a level of tamper-evidence that is not available in conventional accounting software.

[0028] Third, the plugin-based compliance computation engine allows tax calculation rules to be updated independently of the core system, enabling rapid adaptation to legislative changes without requiring system-wide updates.

[0029] Fourth, the source-entry traceability in regulatory form generation provides a direct, verifiable link from each field of a regulatory form back to the individual transactions from which it was derived, enabling automated audit reconstruction.

[0030] Fifth, the anomaly detection module identifies compliance irregularities that would be invisible to manual review, reducing the risk of inadvertent non-compliance.

[0031] Sixth, the database-level tenant isolation eliminates the class of cross-tenant data leakage vulnerabilities that arise from application-level access control errors, providing a stronger isolation guarantee for shared-infrastructure deployments.

[0032] Seventh, the trust account sub-ledger enables funds to be reserved for tax obligations before the regulatory form is even prepared, eliminating the common cash flow problem where tax liabilities are discovered only at BAS preparation time.

[0033] Eighth, the automated payment pipeline closes the gap between regulatory form lodgment and actual tax payment, removing the risk of manual payment errors, late payments, or forgotten payments. The multi-method routing ensures payment can proceed via the most appropriate channel for each organisation.

---

## BRIEF DESCRIPTION OF DRAWINGS

[0034] The invention will be described with reference to the following drawings:

[0035] **Figure 1** is a system architecture diagram showing the major components of the tax compliance management system and their interconnections.

[0036] **Figure 2** is a data flow diagram showing the path of a financial transaction from an external source system through the data ingestion module, normalisation layer, ledger subsystem, and compliance computation engine.

[0037] **Figure 3** is a diagram showing the structure of the hash-chained audit trail, illustrating how each audit event references the hash of the preceding event.

[0038] **Figure 4** is a flowchart showing the regulatory form generation process, illustrating how ledger entries are aggregated into BAS fields with source-entry traceability.

[0039] **Figure 5** is a diagram showing the multi-tenant isolation mechanism, illustrating how the tenant identifier is propagated through asynchronous execution context and injected into database queries.

[0040] **Figure 6** is a diagram showing the evidence pack generation process, illustrating the composition of the archive and the Ed25519 signing of the manifest.

[0041] **Figure 7** is a data flow diagram showing the automated payment pipeline, illustrating the flow from BAS lodgment event through trust hold creation, ATO payment routing, gateway submission, and settlement reconciliation.

[0042] **Figure 8** is a diagram showing the trust account sub-ledger structure, illustrating the relationship between the main ledger, trust account balances, trust holds, and outbound payments.

[0042a] **Figure 9** is a state machine diagram showing the regulatory form lifecycle, illustrating the eight states (GENERATED, DRAFT, NEEDS_REVIEW, LODGED, PAID, FINALISED, CANCELLED, SUPERSEDED), permissible transitions, guard conditions, and side effects including domain event emission and terminal state exclusion from active selection interfaces.

[0042b] **Figure 10** is a diagram showing the adaptive user experience module, illustrating how the guided mode and professional mode transform the same underlying compliance data into different presentation-layer renderings based on the organisation's user experience mode setting.

---

## DESCRIPTION OF EMBODIMENTS

### System Architecture

[0043] Referring to Figure 1, the tax compliance management system 100 comprises a server system including one or more processors, memory, and persistent storage, configured to execute the following modules:

[0044] A data ingestion module 110, an immutable ledger subsystem 120, a compliance computation engine 130, a hash-chained audit subsystem 140, an anomaly detection module 150, a regulatory form generation module 160 with penalty estimation function 161, an evidence pack generation module 170, a tenant isolation subsystem 180, a reconciliation module 190, a trust account sub-ledger module 300, an automated payment pipeline subsystem 400, an AI-assisted compliance module 500, and an adaptive user experience module 600.

[0045] The system 100 communicates with a plurality of external source systems 200 via connector interfaces 210. Each connector interface 210 is specific to a particular type of external source system, including but not limited to: bank feed systems 201 (via Open Banking APIs), accounting software systems 202 (via OAuth 2.0-authenticated REST APIs), payroll systems 203 (via API key-authenticated REST APIs), regulatory authority portals 204 (via machine credential-authenticated SBR endpoints), and payment gateway systems 205 (via authenticated payment APIs).

### Data Ingestion Module

[0046] The data ingestion module 110 receives financial transaction data from external source systems 200 via connector interfaces 210. Each connector interface 210 implements a normalisation layer 211 that transforms the source-specific data schema into a unified transaction schema.

[0047] The unified transaction schema comprises: an external identifier (unique within the source system), a transaction date, an amount in integer cents (avoiding floating-point precision errors), a description, an optional balance, a category indicator, and source-specific metadata.

[0048] Upon receiving a batch of transactions from a connector interface 210, the data ingestion module 110 performs the following operations for each transaction:

[0049] (a) Computes an idempotency key by concatenating the connector integration identifier with the external transaction identifier, in the form "connector:{integrationId}:{externalId}". This key uniquely identifies the transaction across the entire system.

[0050] (b) Checks the idempotency key against existing ledger entries. If a matching key exists, the transaction is skipped (deduplicated).

[0051] (c) Resolves the internal account by consulting an account mapping table 212 that maps external account identifiers to internal account identifiers.

[0052] (d) Determines the ledger entry type by analysing the transaction category. A category-to-entry-type mapping function classifies transactions as payroll gross, PAYGW withheld, GST collected, GST paid, funding allocated, or adjustment based on keyword analysis of the category field.

[0053] (e) Identifies the appropriate temporal period by matching the transaction date to open periods. Only periods in an OPEN state accept new ledger entries.

[0054] (f) Creates an immutable ledger entry in the ledger subsystem 120 with the normalised data, idempotency key, and full source provenance metadata.

[0055] The data ingestion module 110 records synchronisation metrics for each batch operation, including: the count of transactions fetched from the source, the count imported, the count skipped (duplicates), the count failed, and the elapsed duration. These metrics are persisted in a synchronisation log for operational monitoring.

### Immutable Ledger Subsystem

[0056] The immutable ledger subsystem 120 stores financial transactions as append-only ledger entries. Each ledger entry comprises: a unique identifier, an organisation identifier, an account identifier, a period identifier, an entry type (from a defined enumeration), an amount in integer cents, a description, source metadata, an idempotency key, and a posted-at timestamp.

[0057] Immutability is enforced by a database middleware layer 121 that intercepts all database operations directed at the ledger entry table. The middleware 121 permits CREATE operations and READ operations but rejects UPDATE and DELETE operations by throwing an immutability violation error. This enforcement operates at the database driver level, independent of application logic, ensuring that no code path can modify or remove a ledger entry once posted.

[0058] Account balances are computed deterministically by summing all ledger entries for a given account and period, ordered by creation timestamp and identifier (to ensure deterministic ordering of entries with identical timestamps). This computation is performed on demand rather than stored, eliminating the class of consistency errors that arise from cached or pre-computed balances.

### Compliance Computation Engine

[0059] The compliance computation engine 130 computes regulatory obligation states from ledger entries using a plugin architecture 131. Each plugin 132 encapsulates the tax calculation rules, rates, and thresholds for a specific jurisdiction and financial year.

[0060] In one embodiment directed at Australian taxation, the plugin architecture supports the following tax calculation types across five financial years (2020-21 through 2024-25), each year encapsulating the legislated rates applicable for that year:

[0061] (a) PAYGW (Pay As You Go Withholding): calculated using coefficient tables published by the ATO as NAT 1004 Schedule 1. The plugin stores the tax-free threshold, scale-specific bracket boundaries, coefficients (a) and constants (b) for each bracket, and applies the formula: Tax = a x WeeklyEquivalent - b. Multiple scales are supported (no tax-free threshold, tax-free threshold claimed, foreign resident, working holiday maker).

[0062] (b) GST (Goods and Services Tax): calculated at the standard rate (currently 10%) with support for GST-inclusive and GST-exclusive computations, exemption categories, and the registration threshold.

[0063] (c) Superannuation Guarantee: calculated at the legislated rate (currently 11.5%, increasing to 12% from 1 July 2025) with a maximum contribution base cap.

[0064] (d) FBT (Fringe Benefits Tax): calculated at the legislated rate (currently 47%) with Type 1 and Type 2 gross-up factors.

[0065] (e) Medicare Levy: calculated at 2% with shade-in thresholds for low-income earners and surcharge tiers for taxpayers without private health insurance.

[0066] (f) PAYG Instalments: calculated using either the amount-based or rate-based method with GDP uplift factor.

[0067] (g) Fuel Tax Credits (FTC): calculated using cents-per-litre rates published by the ATO, varying by fuel type, usage, and effective date.

[0068] (h) Wine Equalisation Tax (WET): calculated at the legislated ad valorem rate on the wholesale value of wine, with producer rebate provisions.

[0069] (i) Luxury Car Tax (LCT): calculated on the GST-inclusive value exceeding the luxury car tax threshold, at the legislated rate, with separate thresholds for fuel-efficient vehicles.

[0070] (j) Payroll Tax: calculated per state/territory with jurisdiction-specific rates, thresholds, and exemption categories.

[0071] The plugin architecture 131 maintains a registry of plugins indexed by jurisdiction and effective date range. When a tax calculation is requested, the engine 130 selects the plugin 132 whose effective date range encompasses the requested calculation date. This enables the system to correctly compute tax amounts for historical periods using the rates that were in effect at that time, and to seamlessly transition to new rates when legislative changes take effect. Each plugin includes an integrity checksum over its embedded rate tables, verifiable against the ATO-published source material.

### Hash-Chained Audit Subsystem

[0072] The hash-chained audit subsystem 140 records every data mutation in the system as an audit event. Each audit event comprises: an organisation identifier, an entity type identifier, an entity identifier, an action type (CREATE, UPDATE, DELETE, or ACCESS), an actor user identifier, a request correlation identifier, a changes payload (recording old and new values for each modified field), metadata, a reference to the hash of the preceding audit event (previousHash), and the computed hash of the current event (currentHash).

[0073] The currentHash is computed by: (a) constructing a canonical JSON representation of the audit event payload (with deterministic key ordering and no whitespace); (b) concatenating this representation with the previousHash value; and (c) computing the SHA-256 hash of the concatenated string.

[0074] This construction forms a hash chain where each event cryptographically depends on all preceding events. Any modification to a historical audit event will change its hash, which will not match the previousHash reference in the subsequent event, thereby breaking the chain.

[0075] The audit subsystem 140 provides a verification function that traverses the entire hash chain for an organisation, recomputing each hash from the stored event payload and comparing it to the stored currentHash. If any mismatch is detected, the verification function reports the position and nature of the chain break, indicating potential tampering.

[0076] Like ledger entries, audit events are protected by the database middleware layer 121, which rejects UPDATE and DELETE operations on audit event records.

### Anomaly Detection Module

[0077] The anomaly detection module 150 applies statistical analysis to compliance data to identify irregular patterns. In one embodiment, the module implements z-score analysis on tax withholding rates and GST amounts across temporal periods.

[0078] For a given metric (e.g., effective PAYGW withholding rate per period), the module: (a) collects the metric value for all available historical periods; (b) computes the mean and standard deviation of the historical values; (c) computes the z-score for each period as (value - mean) / standardDeviation; and (d) flags any period where the absolute z-score exceeds a configurable threshold (default: 2.0 for WARNING, 3.0 for CRITICAL) as anomalous.

[0079] The module requires a minimum number of data points (default: 3 periods) before analysis is meaningful. When insufficient data is available, the module reports that anomaly detection is not yet available rather than producing unreliable results.

[0080] The module also implements linear regression forecasting on historical locked periods to predict expected values for future periods. Significant deviations between predicted and actual values trigger forecast deviation alerts.

### Regulatory Form Generation Module

[0081] The regulatory form generation module 160 generates jurisdiction-specific regulatory forms from the computed compliance state. In the Australian embodiment, the module generates Business Activity Statements (BAS) with the following process:

[0082] (a) The module receives a reference to a locked temporal period (only locked periods may generate regulatory forms, as locking signifies that the data has been reconciled and verified).

[0083] (b) For each BAS field (e.g., W1 for total salary/wages, W2 for amounts withheld, 1A for GST on sales, 1B for GST on purchases), the module aggregates the relevant ledger entries by entry type.

[0084] (c) Each BAS field value is stored alongside an array of the specific ledger entry identifiers from which it was derived. This source-entry mapping enables full traceability: for any value on a regulatory form, the system can identify the exact transactions that contributed to it.

[0085] (d) The module computes derived fields (such as Label 9, the total amount payable, which equals GST payable plus total PAYGW) from the aggregated values.

[0086] (e) The module supports manual adjustment overrides on 14 BAS fields (G2-G4, G7, G9-G10, G13, G15, G18, 5A/5B/6A/6B, 7C), enabling accountant corrections while preserving the audit trail of both original computed values and applied adjustments.

[0087] (f) The generated form transitions through a defined state machine comprising eight states: GENERATED (auto-created with preloaded data when a user selects a period with no existing form), DRAFT (user has reviewed or edited fields), NEEDS_REVIEW (calculations complete, awaiting sign-off), LODGED (submitted to the regulatory authority), PAID (payment confirmed), FINALISED (regulatory authority confirmation received), CANCELLED (voided pre-lodgment), and SUPERSEDED (replaced by an amended form). Each state transition is recorded in the audit subsystem 140 and is subject to guard conditions enforced by a state machine validator. The auto-generation from GENERATED state uses serialisable transaction isolation to prevent race conditions when multiple concurrent sessions select the same period.

[0087a] (f.1) The regulatory form generation module further comprises a penalty estimation function 161 that computes estimated late lodgment penalties and interest charges based on jurisdiction-specific penalty configuration data loaded from the active tax calculation plugin. The penalty estimation function calculates: (i) failure-to-lodge penalties as a function of 28-day overdue periods up to a jurisdictional maximum; (ii) general interest charges as daily-compounded interest on the unpaid tax amount using the jurisdictional GIC rate; and (iii) a severity classification (within-deadline, approaching-deadline, or overdue) based on the number of days remaining until or past the lodgment deadline. The penalty estimates are presented alongside the regulatory form to communicate the financial consequences of delayed lodgment.

[0088] (g) Upon transition to the LODGED state, the module emits a BAS_LODGED domain event that is consumed by the automated payment pipeline subsystem 400 to initiate payment. Terminal states (PAID, FINALISED, CANCELLED, SUPERSEDED) cause the form to be excluded from active selection interfaces, ensuring users are presented only with actionable forms.

### Evidence Pack Generation Module

[0089] The evidence pack generation module 170 produces a digitally-signed archive for a locked temporal period, suitable for regulatory audit purposes. The archive comprises:

[0090] (a) A period metadata record containing the period identifier, type, date boundaries, status, and version.

[0091] (b) A complete ledger snapshot containing all ledger entries for the period with computed account balances.

[0092] (c) The hash-chained audit events associated with the period.

[0093] (d) Run metadata recording the generator version, generation timestamp, and environment identifier.

[0094] (e) A manifest containing: the SHA-256 checksum of each component file, the file sizes, and an Ed25519 digital signature computed over the manifest contents using a configurable signing key pair.

[0095] The Ed25519 signature algorithm is chosen for its deterministic signature generation (no random nonce, eliminating a class of implementation vulnerabilities), fast verification, and compact 64-byte signatures.

[0096] The evidence pack can be exported as a JSON structure or as a ZIP archive containing individual component files. A verification endpoint accepts an evidence pack and recomputes all checksums and the Ed25519 signature to confirm integrity. Critically, verification can be performed independently without platform access — a standalone command-line verification tool accepts an evidence pack and a public key and produces a pass/fail verification result. This enables regulators to verify evidence pack integrity on their own systems without any dependency on the originating platform.

### Trust Account Sub-Ledger Module

[0097] Referring to Figure 8, the trust account sub-ledger module 300 maintains a segregated ledger that tracks funds reserved for tax payment obligations. Each organisation may configure a trust account with routing details (BSB, account number, account name) separate from its operating account.

[0098] The trust account sub-ledger module 300 comprises:

[0099] (a) A balance tracking subsystem 310 that maintains the current trust account balance for each organisation, computed from the sum of all funding and payment transactions. The balance is denominated in integer cents to avoid floating-point errors.

[0100] (b) A fund allocation function 320 that accepts deposits into the trust account and creates corresponding FUNDING_ALLOCATED ledger entries in the immutable ledger subsystem 120. Each funding event is recorded with source attribution (manual deposit, PayTo collection, or AI-initiated pre-funding).

[0101] (c) A balance enquiry function 330 that provides real-time trust account balance, including any amounts subject to active trust holds (see automated payment pipeline subsystem 400).

[0102] (d) A trust summary function 340 that computes the total expected tax liability from the compliance computation engine 130 for open periods, compares it to the current trust balance, and reports the surplus or deficit.

[0103] The trust account sub-ledger module 300 operates entirely within the immutable ledger framework — every fund movement creates a ledger entry and an audit event, maintaining full traceability.

### Automated Payment Pipeline Subsystem

[0104] Referring to Figure 7, the automated payment pipeline subsystem 400 manages the end-to-end flow from regulatory form lodgment to tax payment settlement. The subsystem is triggered by BAS_LODGED domain events emitted by the regulatory form generation module 160.

[0105] Upon receiving a BAS_LODGED event, the payment pipeline 400 performs the following sequence:

[0106] (a) **Balance verification** (step 410): The pipeline queries the trust account sub-ledger module 300 to verify that the trust account balance is sufficient to cover the total amount payable as stated on the lodged BAS. If the balance is insufficient, the payment is queued with a PENDING status and an alert is raised.

[0107] (b) **Trust hold creation** (step 420): The pipeline creates a time-limited trust hold 421 on the required amount. The trust hold 421 has a configurable expiry period (default: 72 hours). While the hold is active, the held amount is excluded from the available balance for other operations, preventing double-spending. The hold is recorded as both a ledger entry and an audit event.

[0108] (c) **Payment routing** (step 430): The pipeline selects the optimal payment method for the tax authority using a priority-ordered routing mechanism 431. In the Australian embodiment, the routing priority is:

[0109] (i) PayTo (New Payments Platform mandate-based real-time payment), if the organisation has an active PayTo agreement 432 with the tax authority;

[0110] (ii) BPAY (bill payment network), if the organisation has configured an ATO BPAY biller code and customer reference number;

[0111] (iii) NPP (New Payments Platform direct credit), if the organisation has configured an ATO NPP payee identifier; and

[0112] (iv) EFT (electronic funds transfer) as the fallback method.

[0113] (d) **Gateway submission** (step 440): The pipeline submits the payment to the selected payment gateway 205 via a gateway interface 441. The gateway interface 441 implements a port-adapter pattern (hexagonal architecture), allowing different payment gateway implementations to be substituted without modifying the pipeline logic. Each submission creates a payment event record 442 with a gateway-assigned reference.

[0114] (e) **Settlement confirmation** (step 450): The pipeline monitors the payment status via the gateway interface 441. Upon confirmed settlement, the trust hold 421 is released, the trust account balance is debited by the payment amount, a PAYMENT_SETTLED ledger entry is created, and the BAS status transitions to PAID. If the payment fails, the trust hold is released and the payment may be retried.

[0115] (f) **Retry mechanism** (step 460): Failed payments are retried with exponential backoff (default intervals: 5 minutes, 20 minutes, 80 minutes) up to a configurable maximum retry count (default: 3). Each retry attempt is recorded as a payment event.

[0116] (g) **Reconciliation** (step 470): A reconciliation function compares payment records against gateway settlement confirmations on a scheduled basis (default: daily) and on demand. Unmatched payments are flagged for manual review.

[0117] The automated payment pipeline subsystem 400 also supports PayTo agreement management 432, comprising:

[0118] (a) Agreement creation: initiating a PayTo mandate with the tax authority specifying payment terms and authority.

[0119] (b) Agreement lifecycle management: tracking agreement status through PENDING, ACTIVE, SUSPENDED, and REVOKED states.

[0120] (c) Mandate-based payment: executing payments against active agreements without requiring per-payment authorisation.

### AI-Assisted Compliance Module

[0121] The AI-assisted compliance module 500 provides machine-learning and natural-language capabilities that augment the deterministic compliance computation engine 130. All AI features degrade gracefully when external API access is unavailable, falling back to rule-based heuristics.

[0122] The module comprises:

[0123] (a) A natural language search function 510 that accepts free-text queries about an organisation's compliance data and translates them into structured database queries. The function sends the query along with period and account context to a large language model API, receives structured filter parameters, and executes the corresponding ledger entry query. A keyword-based fallback operates when the external API is unavailable.

[0124] (b) A smart categorisation function 520 that classifies incoming financial transactions by analysing the transaction description and amount. The function returns a recommended entry type, account assignment, and confidence score. A keyword-matching fallback classifies transactions based on category keywords (payroll, super, GST, ATO) when the external API is unavailable.

[0125] (c) A compliance chatbot 530 that provides a conversational interface to an organisation's compliance data. The chatbot gathers context from the organisation's periods, accounts, alerts, BAS records, recent ledger entries, and account balances, and uses this context to ground responses from a large language model. Conversation history (up to 20 messages per session) is persisted for continuity. A pattern-matched keyword response system provides fallback when the external API is unavailable.

### Tenant Isolation Subsystem

[0126] The tenant isolation subsystem 180 enforces data isolation in multi-tenant deployments. The subsystem operates at the database query level using asynchronous execution context propagation.

[0127] When a request is received by the system, an authentication middleware 181 identifies the requesting organisation and stores the organisation identifier in an asynchronous local storage context 182. This context is propagated automatically through all asynchronous operations spawned by the request, without explicit parameter passing.

[0128] A database middleware layer 183 intercepts every database query directed at tenant-scoped tables. In one embodiment, 30 tables are tenant-scoped, including: accounts, ledger entries, periods, obligations, alerts, incidents, audit logs, BAS records, connectors, connector integrations, synchronisation logs, allocations, reconciliation results, users, invitations, organisation settings, PayTo agreements, PayTo payments, outbound payments, payment events, trust holds, learning progress, learning certificates, AI anomaly alerts, AI chat messages, and related entities. For CREATE operations, the middleware automatically sets the organisation identifier field to the value from the asynchronous context. For READ, UPDATE, and DELETE operations, the middleware injects an additional filter condition restricting results to the organisation identifier from the asynchronous context.

[0129] This mechanism ensures that: (a) no application code can accidentally query data belonging to another tenant; (b) no application code can create records without a tenant association; and (c) the isolation enforcement is independent of application logic, operating at the database driver level.

### Reconciliation Module

[0130] The system includes a reconciliation module 190 that verifies data integrity by comparing expected tax amounts (computed from source data through the compliance computation engine 130) against actual ledger balances. A variance metric is computed for each tax account, and a configurable threshold (default: 1% relative tolerance, $5 absolute tolerance) determines whether the period is eligible for locking. Periods with unresolved variances above the threshold cannot be locked, preventing the generation of potentially incorrect regulatory forms.

### Adaptive User Experience Module

[0131a] The adaptive user experience module 600 adjusts the presentation layer of the system based on a user experience mode associated with each organisation. The module supports at least two modes: a guided mode 610 designed for non-specialist users (e.g., small business owners) and a professional mode 620 designed for specialist users (e.g., tax agents, BAS agents, accountants).

[0131b] In guided mode 610, the module: (a) replaces technical terminology with plain-language equivalents (e.g., rendering "PAYGW" as "tax from wages", rendering "GST" as "Goods & Services Tax", rendering "LODGED" as "sent to ATO"); (b) collapses the navigation interface from the full set of application sections to a reduced set of essential sections; (c) hides regulatory form field codes (e.g., W1, G1) by default while providing a toggle to reveal them; and (d) presents compliance warnings using consequence-focused language rather than regulatory terminology.

[0131c] In professional mode 620, the module presents the full technical interface including all regulatory field codes, the complete navigation structure, and industry-standard terminology familiar to tax professionals.

[0131d] The user experience mode is selected during an onboarding workflow and stored as an organisation-level setting, allowing the presentation to be changed at any time without affecting the underlying data or computation logic. The adaptive module operates exclusively at the presentation layer — all data storage, computation, and audit trail mechanisms are identical regardless of mode.

### Penalty Estimation Function

[0131e] The penalty estimation function 161 of the regulatory form generation module 160 computes estimated financial consequences of late or non-lodgment of regulatory forms. The function receives as input: (i) the number of days overdue (positive) or days remaining (negative) until the lodgment deadline; (ii) the total tax payable amount from the regulatory form; and (iii) the penalty configuration from the active jurisdiction-specific tax calculation plugin.

[0131f] The function computes: (a) a failure-to-lodge penalty as the product of the penalty unit value and the number of 28-day periods (or parts thereof) elapsed since the deadline, capped at a jurisdictional maximum (currently 5 periods in the Australian embodiment); (b) a general interest charge as the compound interest on the unpaid tax amount, computed daily using the formula: GIC = principal × ((1 + dailyRate)^days − 1), where the daily rate is the annual GIC rate divided by 365; and (c) the total estimated penalty as the sum of the failure-to-lodge penalty and the general interest charge.

[0131g] The function classifies the result into severity states: a within-deadline state when the deadline has not passed, an approaching-deadline state when fewer than 14 days remain, and an overdue state when the deadline has passed. The severity state controls the visual presentation of the penalty information in the user interface, ranging from informational (within-deadline) to warning (approaching) to critical (overdue).

### Industrial Applicability

[0132] The system of the present invention is applicable to any business or organisation subject to multiple concurrent tax obligations, and to any tax agent, BAS agent, or accounting firm managing compliance for multiple clients. The multi-tenant architecture enables deployment as a software-as-a-service (SaaS) platform, as a single-tenant desktop application with an embedded database, or as a mobile application.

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
| 205 | Payment gateway systems |
| 210 | Connector interfaces |
| 211 | Normalisation layer |
| 212 | Account mapping table |
| 300 | Trust account sub-ledger module |
| 310 | Balance tracking subsystem |
| 320 | Fund allocation function |
| 330 | Balance enquiry function |
| 340 | Trust summary function |
| 400 | Automated payment pipeline subsystem |
| 410 | Balance verification step |
| 420 | Trust hold creation step |
| 421 | Trust hold |
| 430 | Payment routing step |
| 431 | Priority-ordered routing mechanism |
| 432 | PayTo agreement management |
| 440 | Gateway submission step |
| 441 | Gateway interface (port-adapter) |
| 442 | Payment event record |
| 450 | Settlement confirmation step |
| 460 | Retry mechanism |
| 470 | Reconciliation function |
| 500 | AI-assisted compliance module |
| 510 | Natural language search function |
| 520 | Smart categorisation function |
| 530 | Compliance chatbot |
| 600 | Adaptive user experience module |
| 610 | Guided mode |
| 620 | Professional mode |
| 161 | Penalty estimation function |

---

## CLAIMS

**1.** A computer-implemented tax compliance management system comprising:

a server system including at least one processor, memory, and persistent storage;

a data ingestion module executed by the processor, configured to receive financial transaction data from a plurality of heterogeneous external source systems via respective connector interfaces, each connector interface comprising a normalisation layer that transforms a source-specific data schema into a unified transaction schema, and configured to assign each imported transaction an idempotency key derived from a source system identifier and an external transaction identifier;

an immutable ledger subsystem configured to store normalised financial transactions as append-only ledger entries, wherein a database middleware layer intercepts and rejects update and delete operations directed at ledger entry records;

a compliance computation engine configured to compute regulatory obligation states for a plurality of tax types from ledger entries associated with a temporal period, comprising a plugin architecture that loads jurisdiction-specific and year-specific tax calculation rules, rates, and thresholds;

a hash-chained audit subsystem configured to record data mutations as audit events, wherein each audit event includes a SHA-256 cryptographic hash computed from the event payload concatenated with the hash of the immediately preceding audit event, forming a tamper-evident hash chain; and

a regulatory form generation module configured to generate jurisdiction-specific regulatory forms from the computed compliance state, wherein each field of a generated form is linked to specific ledger entry identifiers from which it was derived.

**2.** The system of claim 1, wherein the data ingestion module is further configured to check each idempotency key against existing ledger entries and skip transactions with matching keys, thereby preventing duplicate ingestion.

**3.** The system of claim 1, further comprising an anomaly detection module configured to apply z-score analysis to compliance metrics across temporal periods and flag periods where the absolute z-score exceeds a configurable threshold.

**4.** The system of claim 3, wherein the anomaly detection module is further configured to apply linear regression forecasting on historical locked periods to predict expected values for future periods.

**5.** The system of claim 1, further comprising an evidence pack generation module configured to produce a digitally-signed archive for a locked temporal period, the archive comprising a period metadata record, a complete ledger snapshot, associated hash-chained audit events, and a manifest containing individual file checksums and an Ed25519 digital signature computed over the manifest contents.

**6.** The system of claim 5, wherein the evidence pack is independently verifiable without platform access by a standalone verification tool that accepts the evidence pack and a public key and recomputes all checksums and the Ed25519 signature.

**7.** The system of claim 1, further comprising a tenant isolation subsystem configured to enforce data isolation at the database query level by:

storing an organisation identifier in an asynchronous local storage context upon request authentication;

propagating the context through all asynchronous operations spawned by the request; and

intercepting database queries via a database middleware layer to automatically inject the organisation identifier as a filter condition.

**8.** The system of claim 1, wherein the compliance computation engine further comprises a reconciliation function configured to compare expected tax amounts computed from source data against actual ledger balances, compute a variance metric for each tax account, and prevent locking of temporal periods where the variance exceeds a configurable threshold.

**9.** The system of claim 1, wherein the hash-chained audit subsystem further comprises a verification function configured to traverse the hash chain for an organisation, recompute each hash from stored event payloads, and report any position where a recomputed hash does not match the stored hash.

**10.** The system of claim 1, wherein amounts in the unified transaction schema and ledger entries are represented as integer cents, avoiding floating-point precision errors in financial calculations.

**11.** The system of claim 1, wherein the regulatory form generation module is configured to generate Australian Business Activity Statements comprising fields derived from ledger entry types including payroll gross amounts, PAYGW withheld amounts, GST collected amounts, and GST paid amounts, with each field value accompanied by an array of contributing ledger entry identifiers.

**12.** The system of claim 1, wherein the regulatory form generation module enforces a state machine comprising at least the states GENERATED, DRAFT, NEEDS_REVIEW, LODGED, PAID, FINALISED, CANCELLED, and SUPERSEDED, wherein each state transition is subject to guard conditions and is recorded as an audit event in the hash-chained audit subsystem, wherein transition to the LODGED state emits a domain event consumable by other subsystems, and wherein terminal states cause the form to be excluded from active selection interfaces.

**13.** The system of claim 5, wherein the evidence pack generation module computes a root hash of the locked temporal period by hashing the concatenation of all ledger entries and computed balances, and includes the root hash in the signed manifest.

**14.** The system of claim 1, wherein the plugin architecture maintains a registry of tax calculation plugins indexed by jurisdiction identifier and effective date range, and selects the plugin whose effective date range encompasses a requested calculation date, and wherein each plugin includes an integrity checksum over its embedded rate tables.

**15.** The system of claim 1, further comprising a trust account sub-ledger module configured to:

maintain a segregated ledger tracking funds reserved for tax payment obligations;

accept deposits into the trust account and create corresponding immutable ledger entries;

provide real-time balance queries including amounts subject to active trust holds; and

compute the surplus or deficit between current trust balance and expected tax liabilities from the compliance computation engine.

**16.** The system of claim 15, further comprising an automated payment pipeline subsystem configured to, upon lodgment of a regulatory form:

verify that the trust account balance is sufficient to cover the amount payable;

create a time-limited trust hold on the required amount, the trust hold having a configurable expiry period;

select a payment method via a priority-ordered routing mechanism supporting a plurality of payment methods;

submit the payment to a payment gateway via a gateway interface implementing a port-adapter pattern; and

upon settlement confirmation, release the trust hold, debit the trust account balance, and transition the regulatory form to a PAID state.

**17.** The system of claim 16, wherein the priority-ordered routing mechanism selects from, in order of priority: PayTo mandate-based real-time payment, BPAY bill payment, NPP direct credit, and EFT electronic funds transfer.

**18.** The system of claim 16, wherein failed payments are retried with exponential backoff intervals up to a configurable maximum retry count, and wherein each retry attempt is recorded as a payment event.

**19.** The system of claim 16, further comprising PayTo agreement management configured to initiate payment mandates with a tax authority and track agreement status through PENDING, ACTIVE, SUSPENDED, and REVOKED states.

**20.** A computer-implemented method of managing tax compliance, the method comprising:

receiving financial transaction data from a plurality of heterogeneous external source systems via respective connector interfaces, each connector interface normalising source-specific data into a unified transaction schema;

assigning each transaction an idempotency key and checking for duplicate keys to prevent duplicate ingestion;

storing normalised transactions as append-only ledger entries in an immutable ledger, wherein immutability is enforced by database middleware that rejects update and delete operations;

computing regulatory obligation states for a plurality of tax types using a plugin-based compliance computation engine that loads jurisdiction-specific rules;

recording each data mutation as an audit event in a hash chain, wherein each event includes a SHA-256 cryptographic hash dependent on all preceding events;

generating regulatory forms with source-entry traceability, wherein each form field is linked to the specific ledger entries from which it was derived;

producing digitally-signed evidence archives for locked periods using Ed25519 signatures; and

upon lodgment of a regulatory form, automatically initiating payment from a trust account to a tax authority via a priority-ordered routing mechanism, comprising balance verification, trust hold creation, gateway submission, and settlement confirmation.

**21.** The method of claim 20, further comprising:

applying z-score analysis to compliance metrics across temporal periods to detect anomalies; and

applying linear regression forecasting to predict expected compliance values for future periods.

**22.** The method of claim 20, further comprising:

storing a tenant identifier in an asynchronous execution context upon request authentication; and

automatically injecting the tenant identifier into all database queries via database middleware, independent of application logic.

**23.** The system of claim 1, further comprising an AI-assisted compliance module comprising a natural language search function that translates free-text queries into structured database queries using a large language model with a keyword-based fallback, and a smart categorisation function that classifies financial transactions by entry type with a confidence score and a keyword-matching fallback.

**24.** The system of claim 1, wherein the regulatory form generation module supports manual adjustment overrides on individual form fields, wherein each adjustment is recorded as an audit event preserving both the original computed value and the applied adjustment.

**25.** A non-transitory computer-readable storage medium storing instructions that, when executed by one or more processors, cause the processors to implement the system of claim 1.

**26.** The system of claim 12, wherein the regulatory form generation module is further configured to automatically generate a regulatory form in the GENERATED state when a user selects a temporal period for which no non-terminal regulatory form exists, using serialisable transaction isolation to prevent duplicate form creation in concurrent access scenarios, and wherein the auto-generated form is pre-populated with data from existing ledger entries for the period.

**27.** The system of claim 1, further comprising a penalty estimation function configured to compute estimated late lodgment penalties and interest charges based on penalty configuration data from the active tax calculation plugin, the function computing: a failure-to-lodge penalty as a function of 28-day overdue periods up to a jurisdictional maximum; and a general interest charge as daily-compounded interest on the unpaid tax amount using the jurisdictional general interest charge rate.

**28.** The system of claim 27, wherein the penalty estimation function further classifies the estimate into a severity state selected from within-deadline, approaching-deadline, and overdue, based on the number of days remaining until or past the lodgment deadline, the severity state controlling visual presentation of penalty information.

**29.** The system of claim 1, further comprising an adaptive user experience module configured to adjust presentation-layer terminology, navigation structure, and information density based on a user experience mode associated with the organisation, comprising at least a guided mode that replaces technical regulatory terminology with plain-language equivalents and a professional mode that presents the full technical interface, wherein the adaptive module operates exclusively at the presentation layer without affecting data storage, computation, or audit trail mechanisms.

**30.** The method of claim 20, further comprising:

automatically generating a regulatory form when a user selects a temporal period for which no active form exists, using serialisable transaction isolation to prevent concurrent duplicate creation;

computing estimated late lodgment penalties and general interest charges using jurisdiction-specific penalty rates from the active tax calculation plugin; and

adaptively adjusting presentation-layer terminology based on an organisation-level user experience mode setting.

---

## ABSTRACT

A computer-implemented tax compliance management system ingests financial data from multiple heterogeneous source systems via normalising connector interfaces with idempotency-keyed deduplication. Normalised transactions are stored as append-only ledger entries enforced by database middleware. A plugin-based compliance computation engine computes regulatory obligation states using jurisdiction-specific and year-specific tax rules across nine tax types. A hash-chained audit subsystem records every data mutation with SHA-256 cryptographic integrity, forming a tamper-evident chain verifiable by a traversal function. A regulatory form generation module produces jurisdiction-specific forms with full source-entry traceability, enforcing an eight-state lifecycle with automatic form generation and penalty estimation. An evidence pack module generates Ed25519-signed period archives independently verifiable without platform access. A trust account sub-ledger maintains segregated tax payment funds. An automated payment pipeline routes payments via PayTo, BPAY, NPP, or EFT with trust holds, retry, and reconciliation. A tenant isolation subsystem enforces database-level data isolation via asynchronous execution context propagation. An adaptive user experience module adjusts presentation-layer terminology and navigation based on user expertise level.

---

## DRAWINGS

*Note: Formal drawings should be prepared by a patent illustrator in black and white line art format per IP Australia requirements. The descriptions above (Figures 1-8) specify what each drawing should depict.*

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
3. Prepare formal drawings (8 figures)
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
| Acceptance fee (up to 25 claims) | $300 |
| **Total estimate** | **$5,850 - $11,350** |

### Key Legal Note

Under the *Aristocrat Technologies Australia Pty Ltd v Commissioner of Patents* decision, computer-implemented inventions are patentable in Australia where the claimed invention, considered as a whole, produces an artificial state of affairs and a useful result. The claims in this specification are drafted to emphasise the technical system architecture and its practical outputs, consistent with this legal standard. The specific case citation and its current appellate status should be verified by a patent attorney at the time of filing, as this area of law continues to evolve.
