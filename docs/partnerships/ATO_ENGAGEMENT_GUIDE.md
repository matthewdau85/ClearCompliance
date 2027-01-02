> **CONTROL NOTICE — REQUIRES CURRENT ATO SOURCE REVALIDATION (30 November 2026).** This guide contains historical statements that may overstate the ATO registration, SBR, Product Register, certification and production access sequence. Do not rely on it as the current process or submit it to the ATO without review. The current applicant/entity and end-to-end pathway are controlled in [docs/ato-dsp-pack/README.md](../ato-dsp-pack/README.md).

> [!WARNING]
> **HISTORICAL GUIDANCE — RECHECK BEFORE USE.**
>
> This document contains outdated or overbroad statements about DSP registration, API access, Product Register status, certification and ATO requirements. In particular, a general product-register listing must not be treated as proof of DSP OSF approval or production authorisation, and the former company application must not be treated as the current sole-trader application.
>
> The current applicant is intended to be Matthew Nicholas Donovan as sole trader under ABN 88 530 452 016. The prior ticket DSPPT-53522 was lodged under The Elite Vending Bros Pty Ltd and was cancelled. The DPO advised on 26 November 2026 that portal access should now work and directed a new registration ticket to be raised.
>
> Use docs/dsp/00-ATO-DSP-MASTER-PACK.md and the linked current ATO primary sources for the actual process. This historical guide must not be submitted as an ATO compliance statement.
>
> ---
>
# ATO Engagement Guide for ClearCompliance

> **Document type:** Strategic & regulatory guidance
> **Last updated:** 30 November 2026
> **Status:** Internal draft — official ATO source check completed; legal and product-specific review still required
> **Audience:** Founders, legal counsel, product & engineering leads

---

## Table of Contents

> **Current product status (30 November 2026):** The proposed applicant is a sole trader; legal name, ABN, business name, IP owner and authority to apply must be verified. No DSP registration, EVTE Product ID, production credentials, whitelist or Product Register listing has been confirmed. SBR endpoints are disabled in the current build. This guide is a planning document, not an ATO approval, legal opinion or proof of compliance.

1. [ATO Digital Service Provider (DSP) Program](#1-ato-digital-service-provider-dsp-program)
2. [ATO Product Register](#2-ato-product-register)
3. [Standard Business Reporting (SBR)](#3-standard-business-reporting-sbr)
4. [ATO API / Gateway Access](#4-ato-api--gateway-access)
5. [What You CANNOT Do](#5-what-you-cannot-do)
6. [Tax Agent Services Act 2009 (TASA) Considerations](#6-tax-agent-services-act-2009-tasa-considerations)
7. [Practical Engagement Paths](#7-practical-engagement-paths)
8. [ATO Liaison Officers & Contact Points](#8-ato-liaison-officers--contact-points)
9. [Regulatory Bodies to Consider](#9-regulatory-bodies-to-consider)
10. [Key Legislation Reference Table](#10-key-legislation-reference-table)

---

## 1. ATO Digital Service Provider (DSP) Program

### What It Is

The ATO Digital Service Provider (DSP) program is the formal registration pathway for software vendors who want to connect their products to ATO systems. The ATO uses this program to ensure that software interacting with its infrastructure meets security, data-integrity, and technical standards.

The DSP OSF applies to products or services that perform a functional role in the supply chain for transmitting taxation, accounting, payroll, business registry or superannuation data through ATO digital services. This includes products that read, store, modify or route relevant data connected directly to ATO services or indirectly through an SSP or gateway, and some products that produce CSV files. Confirm the exact scope for this product with the DPO; do not assume every tax-related application is automatically in scope.

### Requirements

| Requirement | Detail |
|---|---|
| **DSP Registration** | Register via Online Services for DSPs at [softwaredevelopers.ato.gov.au](https://softwaredevelopers.ato.gov.au/getting_started). Requires a myID digital identity and appropriate RAM authorisation for Online services for DSPs. |
| **Operational Security Framework (OSF)** | Complete and submit the DSP OSF Security Questionnaire with supporting evidence. Covers encryption, access control, vulnerability management, incident response, and data handling. |
| **Transport security** | Verify the current TLS version, transition dates and endpoint requirements in the live ATO DSP specifications before implementation. Historical transition dates are not proof of deployed compliance. |
| **Conformance Testing** | Pass testing in the External Vendor Testing Environment (EVTE) for each product/service you register. |
| **Terms and Conditions** | Accept ATO's DSP terms before whitelisting for production access. |

### ClearCompliance Relevance

Given the current architecture and intended tax/accounting/payroll data functions, ClearCompliance is likely to fall within DSP OSF scope if it performs a functional role in the ATO digital-services supply chain. Confirm the exact product/service scope with the DPO. Any ATO transmission requires the applicable registration and approvals. The current build has no confirmed DSP registration, EVTE Product ID, production credentials or whitelist, and all SBR routes are disabled.

If and when approved, the product may seek to:

- Lodge BAS (Activity Statements) electronically via SBR
- Submit STP Phase 2 payroll events
- Interact with any ATO digital wholesale service

The current product can prepare and record BAS information for manual lodgment. Prototype XML-generation code is not evidence of SBR conformance. ClearCompliance cannot transmit to the ATO; SBR functionality is disabled.

### Legal Status

The ATO provides a Digital Partnership Office (DPO) to support software developers. Whether a particular service is in scope and which requirements apply must be confirmed with the DPO and assessed by specialist counsel. Registration does not resolve TASA/TPB questions.

### How to Apply

1. Go to [softwaredevelopers.ato.gov.au](https://softwaredevelopers.ato.gov.au/getting_started)
2. Log in with myGovID
3. Complete the DSP registration form
4. Request EVTE access for the services you need (STP, Activity Statements, etc.)
5. Complete the OSF Questionnaire
6. Begin conformance testing in EVTE

### DO / DON'T

| DO | DON'T |
|---|---|
| Register as a DSP before attempting any ATO integration | Attempt to connect to ATO production systems without registration |
| Complete the OSF Questionnaire thoroughly with evidence | Submit the questionnaire with gaps --- DPO will reject it |
| Upgrade to TLS 1.3 before attempting any ATO connection | Use TLS 1.2 (deprecated for ATO connections from 31 Jan 2026) |
| Keep your Product ID confidential and secure | Share your EVT or production Product IDs publicly |

---

## 2. ATO Product Register

### What It Is

The ATO describes the Product Register as a randomised list of commercially available software products that have met DSP OSF security requirements and are authorised to use ATO digital wholesale services. The ATO expressly states it does not recommend or endorse listed products and does not guarantee the accuracy of vendor-supplied descriptions. The register is available at [softwaredevelopers.ato.gov.au/product-register](https://softwaredevelopers.ato.gov.au/product-register).

### Benefits of Being Listed

- **Transparency:** users can check whether a product is listed and authorised for relevant ATO digital wholesale services; listing is not a recommendation or suitability guarantee.
- **Visibility:** a listing can make product information discoverable; do not imply the ATO validates vendor descriptions.
- **Competitive parity:** Competitors like Xero, MYOB, and QuickBooks are all listed. Not being listed is a significant disadvantage.
- **Production access:** requires completion of the applicable DSP, OSF, product/service testing, terms and whitelisting stages. Product Register listing is not a substitute for those steps.

### Requirements

| Requirement | Detail |
|---|---|
| Active DSP registration | Must be a registered DSP first |
| OSF compliance | Completed questionnaire and approved by DPO |
| Conformance testing passed | Product-specific testing in EVTE completed |
| Production verification | Successful transactions in the production environment |
| Commercial availability | Product must be commercially available (not internal-only) |

### ClearCompliance Relevance

Prototype SBR/XML code exists but has not been demonstrated through EVTE or production verification. SBR endpoints are disabled in the current build. Product Register listing is a future outcome only after the applicable DSP registration, OSF, product/service testing, production verification and whitelist stages are completed. No go-live date or eligibility is assumed.

### DO / DON'T

| DO | DON'T |
|---|---|
| Aim for Product Register listing as a key go-to-market milestone | Launch lodgment features without being on the register |
| Use your register listing in marketing materials | Overstate what the listing means (see Section 5) |
| Keep your product information on the register current | Let your listing become stale or inaccurate |

---

## 3. Standard Business Reporting (SBR)

### What It Is

Standard Business Reporting (SBR) is the Australian Government's standard for electronic business-to-government reporting. Introduced in 2010, it defines the data formats (XBRL taxonomy), transport protocols (ebMS3/AS4), and security mechanisms for transmitting tax, super, and registry data to government agencies.

SBR is not optional for electronic lodgment --- it is the **only** channel for software-based BAS and STP submission to the ATO.

### Technical Architecture

| Layer | Technology | Detail |
|---|---|---|
| **Data format** | XBRL (eXtensible Business Reporting Language) | Structured taxonomy defined by SBR.gov.au |
| **Message body** | SBR XML | Reuses existing XBRL message body across SBR1 and SBR2 |
| **Transport (SBR2)** | ebMS3 / AS4 | Current platform; replaced SBR1 SOAP-based wrapping |
| **Authentication** | myGovID + RAM / M2M credentials | See Section 4 |
| **Encryption** | TLS 1.3 (mandatory from 31 Jan 2026) | End-to-end transport security |

### How ClearCompliance Connects

ClearCompliance already has:

- **SBR XML generation** for Activity Statements (BAS)
- **SbrSubmission model** in the database (tracking submission status)
- **9 tax types** across 5 tax year plugins (PAYGW, GST, SUPER, FBT, PAYGI, FTC, WET, LCT, Medicare Levy)
- **BAS calculation engine** with manual override support (14 fields: G2-G4, G7, G9-G10, G13, G15, G18, 5A/5B/6A/6B, 7C)

What remains to be implemented:

- ebMS3/AS4 transport layer (message wrapping and delivery)
- M2M credential integration (machine-to-machine authentication via RAM)
- Extended Conformance Testing in EVTE
- Production verification

### Legal Framework

SBR operates under multiple pieces of legislation:

| Legislation | Relevance |
|---|---|
| **Tax Administration Act 1953** (Cth) | Governs electronic lodgment of tax returns and activity statements. Part IVC covers objections and review. Schedule 1, Division 388 covers approved forms and electronic lodgment. |
| **A New Tax System (Goods and Services Tax) Act 1999** (Cth) | Defines GST obligations reported through Activity Statements. Division 31 covers net amounts; Division 33 covers attribution rules. |
| **Superannuation Guarantee (Administration) Act 1992** (Cth) | Super guarantee charge reported via STP. |
| **Income Tax Assessment Act 1997** (Cth) | PAYG withholding and instalment obligations. |
| **Taxation Administration Regulations 2017** (Cth) | Prescribes approved electronic lodgment methods. |

### What You Can and Cannot Do Without Registration

| Without DSP Registration | With DSP Registration |
|---|---|
| Generate SBR-compliant XML locally | Transmit XML to ATO systems |
| Calculate BAS amounts and display to users | Lodge BAS electronically |
| Prepare STP payroll events | Submit STP events to ATO |
| Export data for manual lodgment via ATO portal | Full automated lodgment workflow |
| Validate XML against SBR taxonomy | Receive ATO acknowledgments and responses |

### DO / DON'T

| DO | DON'T |
|---|---|
| Build to the current SBR2 (ebMS3/AS4) specification | Build to the legacy SBR1 SOAP specification (deprecated) |
| Use the official SBR taxonomy from [sbr.gov.au](https://www.sbr.gov.au) | Invent your own XML schema for ATO submission |
| Validate all XML against the taxonomy before transmission | Send malformed XML to EVTE (wastes testing cycles) |
| Reference the Activity Statements Business Implementation Guide | Guess at field mappings or label meanings |

---

## 4. ATO API / Gateway Access

### Modern Architecture

The ATO offers digital wholesale services through several channels:

| Service Type | Technology | Use Case |
|---|---|---|
| **SBR2 (ebMS3/AS4)** | XML over ebMS3 | Activity Statements, STP, tax returns |
| **Cloud Software Authentication & Authorisation (CAA)** | OAuth 2.0 style flow | Cloud-based software accessing ATO on behalf of users |
| **Machine-to-Machine (M2M)** | Certificate-based | Server-to-server without user interaction |
| **Online Services for DSPs** | Web portal | DSP management, support tickets, file transfer |

There is no pure REST/JSON API for lodgment. All lodgment services use SBR2 with XML payloads. The ATO's modernisation efforts (AS 2025 and beyond) are focused on improving the transport layer (ebMS3/AS4) while retaining SBR XBRL message bodies.

### Developer Portal Access

**Primary portal:** [softwaredevelopers.ato.gov.au](https://softwaredevelopers.ato.gov.au)

This portal provides:

- Technical specifications and Business Implementation Guides (BIGs)
- SBR taxonomy downloads
- EVTE access management
- OSF questionnaire submission
- Product registration and certification
- DSP service desk (support tickets)
- SBR transaction performance statistics

### Sandbox / Test Environments

| Environment | Purpose | Access |
|---|---|---|
| **EVTE (External Vendor Testing Environment)** | Conformance testing, development, and integration testing | Provided after DSP registration; unique EVT Product ID issued |
| **EVTE for M2M** | Testing machine credential authentication | Request via DPO@ato.gov.au with subject "Register for M2M testing in EVTE" |
| **Production Verification** | Final validation with real ATO systems using test data | Granted after EVTE conformance pass |

EVTE is available alongside the OSF process --- you can build and test while completing the security questionnaire.

### Production Credentials Process

1. **Register as DSP** and receive EVT Product ID
2. **Complete conformance testing** in EVTE (service-specific test scenarios)
3. **Pass Extended Conformance Testing (ECT)** where applicable (e.g., STP Phase 2)
4. **Submit OSF Questionnaire** with evidence
5. **DPO review and approval** (may request additional information)
6. **Production Product ID issued** and whitelisted for live transactions
7. **Product listed on ATO Product Register** (for commercial products)

### Authentication for Cloud Software

For cloud-based SaaS products like ClearCompliance, the **Cloud Software Authentication and Authorisation (CAA)** model applies:

- End users authenticate via **myGovID** (linked to their business via **RAM**)
- ClearCompliance acts as a **relying party**, requesting authorisation to act on behalf of the business
- **M2M credentials** are used for server-to-server communications (e.g., batch STP submissions)
- M2M credentials are installed from RAM and embedded in the SBR-enabled software

### DO / DON'T

| DO | DON'T |
|---|---|
| Build to SBR2 (ebMS3/AS4) from the start | Build to SBR1 SOAP (legacy, being phased out) |
| Implement CAA for cloud-based user authentication | Roll your own ATO authentication mechanism |
| Test thoroughly in EVTE before requesting production access | Rush to production without adequate EVTE testing |
| Monitor [softwaredevelopers.ato.gov.au/Whats-new](https://softwaredevelopers.ato.gov.au/Whats-new) for API changes | Assume ATO APIs are static --- they evolve annually |

---

## 5. What You CANNOT Do

This section is critical for marketing, sales, and product teams. Violations can result in regulatory action, reputational damage, or legal liability.

### 5.1 Cannot Claim ATO Endorsement or Certification

> **Law:** Australian Consumer Law (Schedule 2, Competition and Consumer Act 2010), ss 18, 29

The ATO states that it does not approve, accredit or endorse specific products. It confirms compliance with the requirements for using ATO digital wholesale services. Specific product/service conformance or certification steps may apply. A Product Register listing does **not** mean the ATO recommends the product or validates the vendor's description.

| NEVER Say | Instead Say |
|---|---|
| "ATO-certified software" | "Listed on the ATO Product Register" — only after the actual listing is confirmed |
| "ATO-endorsed" | "Meets applicable DSP OSF requirements" — only after the requirements are actually met and confirmed |
| "Recommended by the ATO" | "Authorised to transact with ATO digital services" |
| "Official ATO partner" | "Registered Digital Service Provider" — only after DSP registration is confirmed |

The ATO Product Register describes itself as a randomised list and expressly disclaims recommendation or endorsement.

### 5.2 Cannot Lodge on Behalf of Clients Without Tax Agent Registration

> **Law:** Tax Agent Services Act 2009 (Cth), ss 50-5, 50-10

Whether a workflow is a tax agent service or BAS service depends on the statutory definitions, the nature of the service and applicable exceptions. Do not rely on a disclaimer or user click-through. Obtain specialist TPB/TASA advice on the actual product and commercial workflow before offering personalised advice, representation or lodgment.

ClearCompliance is a **software tool** used by registered practitioners. It does not itself lodge "on behalf of" anyone --- it provides the mechanism through which a registered agent or the taxpayer themselves submits their data.

### 5.3 Cannot Provide Tax Advice

> **Law:** Tax Agent Services Act 2009 (Cth), s 90-5

Providing tax advice for a fee is a tax agent service. This includes:

- Advising a client on how to structure their affairs to minimise tax
- Recommending specific deductions or GST treatment
- Interpreting tax law as it applies to a client's specific circumstances

ClearCompliance **can** provide:

- **General tax information** (e.g., "GST is 10% on taxable supplies")
- **Educational content** (which ClearLearn does --- 5 built-in courses)
- **Calculations based on user-entered data** (this is not advice; it is arithmetic)
- **Regulatory references** (e.g., linking to ATO guidance on PAYGW rates)

The distinction is between **general information** (legal) and **personalised advice** (requires registration).

### 5.4 Cannot Use ATO Logos Without Permission

> **Law:** Trade Marks Act 1995 (Cth); ATO's own logo usage policy

The ATO coat of arms, logo, and branding are protected. You cannot use them on your website, marketing materials, or product without explicit written permission from the ATO.

### 5.5 Summary: Red Lines

| Activity | Legal? | Authority |
|---|---|---|
| Software that calculates BAS amounts | Yes | No restriction on calculations |
| Software that generates SBR XML | Yes | No restriction on data formatting |
| Transmitting to ATO as a registered DSP | Yes | DSP program |
| Claiming to be "ATO-certified" | **No** | ACL ss 18, 29 |
| Lodging BAS on behalf of a client (for fee) without TPB registration | **No** | TASA 2009 s 50-5 |
| Providing personalised tax advice without TPB registration | **No** | TASA 2009 s 90-5 |
| Using ATO logo without permission | **No** | Trade Marks Act 1995 |
| Providing general tax education (e.g., ClearLearn courses) | Yes | TPB(I) 09/2011 confirms |

---

## 6. Tax Agent Services Act 2009 (TASA) Considerations

### ClearCompliance's Position

ClearCompliance is a **software tool**, not a tax agent. This is an important legal distinction.

The Tax Practitioners Board (TPB) has published **TPB(I) 09/2011** ("Digital service providers and the Tax Agent Services Act 2009"), which directly addresses this situation. Available at: [tpb.gov.au/software-providers-and-tax-agent-services-act-2009](https://www.tpb.gov.au/software-providers-and-tax-agent-services-act-2009-tpb-information-sheet-tpbi-092011)

### Key Principles from TPB(I) 09/2011

1. **Software that performs tax calculations is not, by itself, a tax agent service.** The software is a tool. The person using the tool and applying it to a client's circumstances is providing the service.

2. **General training about software use is not a tax agent service.** ClearLearn courses teaching how PAYGW works or how to prepare a BAS are general education, not personalised advice.

3. **User manuals, help documentation, and generic information materials are not tax agent services.** Our documentation is safe.

4. **Data transmission services (e.g., STP, SBR) are not tax agent services.** Sending data to the ATO on behalf of a user who has authorised the transmission is a technology service, not a tax service.

5. **However:** If a DSP "configures and customises a software system to deliver a specific tax outcome for their client" where the client relies on it, that **can** constitute a tax agent service.

### What This Means for ClearCompliance

| Our Feature | TASA Status | Reasoning |
|---|---|---|
| BAS calculation engine | Not a tax agent service | Performs arithmetic on user-entered data |
| BAS XML generation | Not a tax agent service | Data formatting |
| STP event submission | Not a tax agent service | Data transmission |
| ClearLearn courses | Not a tax agent service | General educational content |
| AI anomaly detection | Not a tax agent service | Statistical analysis, not advice |
| AI BAS forecasting | Not a tax agent service | Mathematical projection, not advice |
| Compliance chatbot | **Requires care** | Must provide general information, not personalised advice; disclosures needed |
| Custom client tax configuration | **Could be** if we do it for the client | If the client self-configures, it is fine |

### No TASA Registration Required for Software Providers

Software providers do **not** need to register with the TPB as tax agents. The TPB(I) 09/2011 information sheet explicitly addresses this. However, if ClearCompliance were to offer consulting, implementation, or advisory services that crossed the line into personalised tax guidance, those specific services would require registration.

### Marketing Guardrails

| DO | DON'T |
|---|---|
| "ClearCompliance helps your accountant prepare your BAS" | "ClearCompliance prepares your BAS for you" |
| "Designed for registered tax and BAS agents" | "Replaces your tax agent" |
| "Automates BAS calculations based on your data" | "Tells you how much tax you owe" (implies advice) |
| "Educational courses on tax compliance" | "Tax advice built into the platform" |
| Include disclaimers: "This is general information only. Consult a registered tax agent for advice specific to your circumstances." | Omit disclaimers on AI-generated content |

---

## 7. Practical Engagement Paths

### Recommended Sequence

This is the recommended order of operations for ClearCompliance's ATO engagement:

#### Phase 1: Foundation (Months 1-2)

| Step | Action | Resource |
|---|---|---|
| 1 | **Register as a DSP** via Online Services for DSPs | [softwaredevelopers.ato.gov.au](https://softwaredevelopers.ato.gov.au/getting_started) |
| 2 | **Request EVTE access** for Activity Statements and STP | DPO@ato.gov.au |
| 3 | **Begin OSF Questionnaire** --- gather evidence for security controls | [OSF Requirements](https://softwaredevelopers.ato.gov.au/operational_framework) |
| 4 | **Join DSPANZ** (Association of Digital Service Providers Australia New Zealand) | [dspanz.org/connect/membership](https://www.dspanz.org/connect/membership/) |

#### Phase 2: Technical Integration (Months 2-6)

| Step | Action | Resource |
|---|---|---|
| 5 | **Implement ebMS3/AS4 transport** for SBR2 | [SBR Developer Tools](https://www.sbr.gov.au/digital-service-providers/developer-tools/australian-taxation-office-ato/activity-statements) |
| 6 | **Implement M2M authentication** (machine credentials via RAM) | [M2M Guide](https://softwaredevelopers.ato.gov.au/M2M) |
| 7 | **Implement Cloud Authentication & Authorisation (CAA)** for end-user auth | [CAA Guide](https://softwaredevelopers.ato.gov.au/Cloud_Software_Authentication_and_Authorisation) |
| 8 | **Run conformance testing** in EVTE for BAS lodgment | [EVTE Services](https://softwaredevelopers.ato.gov.au/Software_services_features_available_EVTE) |
| 9 | **Run Extended Conformance Testing (ECT)** for STP Phase 2 | [STP Registration](https://softwaredevelopers.ato.gov.au/STP_ProductRegistration) |

#### Phase 3: Production & Listing (Months 6-8)

| Step | Action | Resource |
|---|---|---|
| 10 | **Submit completed OSF Questionnaire** with evidence | Online Services for DSPs portal |
| 11 | **Complete production verification** | Coordinated with DPO |
| 12 | **Confirm Product Register listing** | Only after ATO confirms applicable requirements and the product is actually listed |

#### Phase 4: Ongoing Engagement (Continuous)

| Step | Action | Resource |
|---|---|---|
| 13 | **Attend ATO's annual DSP Tax Time event** (typically September) | [Event info](https://softwaredevelopers.ato.gov.au/industry-engagements/ATOSwDtaxpractitioners) |
| 14 | **Join Digital Service Provider Architecture Reference Group (DARG)** | [DARG info](https://softwaredevelopers.ato.gov.au/DARG20250403) |
| 15 | **Monitor ATO "What's New" for DSPs** | [What's New](https://softwaredevelopers.ato.gov.au/Whats-new) |
| 16 | **Register for DPO communications** | DPO@ato.gov.au |
| 17 | **Consider partnership with established DSPs** as an integration partner (e.g., Xero, MYOB, Reckon) | Direct outreach |

### Partnership with Established DSPs

Rather than building every ATO integration from scratch, ClearCompliance could partner with established DSPs:

- **As a Sending Service Provider (SSP) client:** Use an existing SSP's transport infrastructure to send SBR messages, reducing the need to implement ebMS3/AS4 directly.
- **As an integration partner:** Integrate with Xero, MYOB, or Reckon's APIs for data exchange, and leverage their existing ATO connections for lodgment.
- **As a complementary product:** Position ClearCompliance as a compliance layer that sits on top of existing accounting software, rather than replacing it.

---

## 8. ATO Liaison Officers & Contact Points

### Primary Contacts

| Team | Purpose | Contact |
|---|---|---|
| **Digital Partnership Office (DPO)** | Primary point of contact for all DSP queries --- registration, OSF, conformance testing, technical support | **Email:** DPO@ato.gov.au |
| | | **Phone:** 1300 139 052 |
| **SBR Enquiries** | Technical SBR development and testing questions | Via Online Services for DSPs service desk |
| **Online Services for DSPs** | 24/7 portal for submitting requests, file transfers, product management | [softwaredevelopers.ato.gov.au/OnlineservicesforDSPs](https://softwaredevelopers.ato.gov.au/OnlineservicesforDSPs) |

### What the DPO Can Help With

- Guiding you through the DSP registration process
- Explaining OSF requirements and helping complete the questionnaire
- Providing EVTE access and test scenarios
- Triaging technical issues during conformance testing
- Connecting you with specialist ATO technical teams
- Invitations to DSP information sessions and consultation groups

### What the DPO Cannot Help With

- End-user tax queries (direct users to ato.gov.au or 13 28 61)
- Software-specific bugs or implementation questions
- Tax law interpretation (direct to TPB or private tax advisors)
- Issues with your own software architecture

### Industry Body

| Organisation | Purpose | Contact |
|---|---|---|
| **DSPANZ** (Association of Digital Service Providers Australia New Zealand) | Industry representation, policy influence, consultation with ATO, networking | [dspanz.org](https://www.dspanz.org/) |

DSPANZ membership provides:

- Direct input into ATO policy consultations
- Access to co-design sessions for new digital services
- Networking with other DSPs (including competitors, which provides market intelligence)
- Representation at government forums
- Best practice guidance (including the Add-on Security Standard)

---

## 9. Regulatory Bodies to Consider

ClearCompliance interacts with multiple regulatory frameworks. Here is a comprehensive map:

### 9.1 Tax Practitioners Board (TPB)

| Aspect | Detail |
|---|---|
| **What they regulate** | Registration and conduct of tax agents, BAS agents, and tax (financial) advisers |
| **Relevance to ClearCompliance** | Software providers are NOT regulated by TPB, but must not cross into providing tax agent services (see Section 6) |
| **Key guidance** | [TPB(I) 09/2011](https://www.tpb.gov.au/software-providers-and-tax-agent-services-act-2009-tpb-information-sheet-tpbi-092011) --- explicitly addresses DSPs |
| **Legislation** | Tax Agent Services Act 2009 (Cth); Tax Agent Services Regulations 2022 (Cth) |
| **Action required** | None for registration. Review marketing materials against TPB(I) 09/2011 to ensure no inadvertent "tax agent service" claims. |
| **Contact** | [tpb.gov.au](https://www.tpb.gov.au/) |

### 9.2 Australian Securities and Investments Commission (ASIC)

| Aspect | Detail |
|---|---|
| **What they regulate** | Financial products, financial services, financial advice, managed investment schemes, credit |
| **Relevance to ClearCompliance** | Potentially relevant if ClearCompliance handles financial products, provides financial advice, or processes payments as a financial service |
| **Key consideration** | Trust account functionality, PayTo payment processing, and outbound payment automation may touch ASIC obligations depending on how they are structured |
| **Legislation** | Corporations Act 2001 (Cth), Part 7.6 (licensing); Australian Securities and Investments Commission Act 2001 (Cth) |
| **Action required** | Obtain legal advice on whether trust account and payment features require an Australian Financial Services Licence (AFSL) or fall within an exemption |
| **Contact** | [asic.gov.au](https://asic.gov.au/) |

### 9.3 Australian Prudential Regulation Authority (APRA)

| Aspect | Detail |
|---|---|
| **What they regulate** | Banks, insurance companies, superannuation funds, credit unions |
| **Relevance to ClearCompliance** | Only relevant if ClearCompliance holds funds on deposit, acts as a financial institution, or manages superannuation contributions directly |
| **Current assessment** | ClearCompliance does NOT hold client funds (trust accounts are held at the client's bank). PayTo payments are processed through payment gateways, not directly. **APRA regulation is unlikely to apply.** |
| **Legislation** | Banking Act 1959 (Cth); Superannuation Industry (Supervision) Act 1993 (Cth) |
| **Action required** | Monitor if product scope expands into fund-holding or custodial services |
| **Contact** | [apra.gov.au](https://apra.gov.au/) |

### 9.4 Office of the Australian Information Commissioner (OAIC)

| Aspect | Detail |
|---|---|
| **What they regulate** | Privacy, freedom of information, data handling under the Australian Privacy Principles (APPs) |
| **Relevance to ClearCompliance** | **Directly relevant.** ClearCompliance handles personal information (employee payroll data via STP), financial data, and taxpayer information. |
| **Key obligations** | APP 1 (open and transparent management), APP 6 (use and disclosure), APP 8 (cross-border disclosure), APP 11 (security of personal information), APP 12 (access to personal information) |
| **Legislation** | Privacy Act 1988 (Cth); Australian Privacy Principles (Schedule 1) |
| **Notifiable Data Breaches** | Mandatory notification under Part IIIC of the Privacy Act if a data breach is likely to result in serious harm. ClearCompliance **must** have a data breach response plan. |
| **Action required** | Ensure privacy policy covers all APPs. Implement data breach response plan. Review cross-border data flows (especially if using cloud providers with overseas infrastructure). |
| **Contact** | [oaic.gov.au](https://www.oaic.gov.au/) |

### 9.5 Australian Competition and Consumer Commission (ACCC)

| Aspect | Detail |
|---|---|
| **What they regulate** | Competition law, consumer protection, product safety |
| **Relevance to ClearCompliance** | Marketing claims must comply with the Australian Consumer Law. Particularly relevant for claims about ATO integration, accuracy of calculations, and compliance guarantees. |
| **Key risk** | Misleading or deceptive conduct (ACL s 18) if marketing overstates capabilities or implies ATO endorsement |
| **Legislation** | Competition and Consumer Act 2010 (Cth), Schedule 2 (Australian Consumer Law) |
| **Action required** | Legal review of all marketing materials, especially claims about "compliance", "accuracy", and "ATO" integration |
| **Contact** | [accc.gov.au](https://www.accc.gov.au/) |

### Regulatory Summary Matrix

| Regulator | Registration Required? | Ongoing Obligation? | Priority |
|---|---|---|---|
| ATO (DSP Program) | Yes | Annual OSF review, conformance | **Critical** |
| TPB | No (software provider) | Marketing compliance | **High** |
| OAIC | No (but must comply) | Privacy Act, APPs, NDB scheme | **High** |
| ACCC | No | Consumer law compliance | **Medium** |
| ASIC | Possibly (legal advice needed) | If AFSL required | **Medium** |
| APRA | No (current scope) | Only if scope changes | **Low** |

---

## 10. Key Legislation Reference Table

| Legislation | Abbreviation | Relevance | Key Sections |
|---|---|---|---|
| Tax Administration Act 1953 (Cth) | TAA 1953 | Electronic lodgment, approved forms | Sch 1 Div 388 (approved forms), Sch 1 Div 390 (electronic lodgment) |
| A New Tax System (Goods and Services Tax) Act 1999 (Cth) | GST Act | GST obligations, BAS reporting | Div 31 (net amounts), Div 33 (attribution) |
| Tax Agent Services Act 2009 (Cth) | TASA 2009 | Tax agent registration, scope of "tax agent service" | s 50-5 (who must register), s 90-5 (definition of tax agent service) |
| Income Tax Assessment Act 1997 (Cth) | ITAA 1997 | PAYG withholding, instalments | Div 12 (PAYGW), Div 45 (PAYGI) |
| Superannuation Guarantee (Administration) Act 1992 (Cth) | SGA Act | Super guarantee obligations, STP reporting | s 19 (charge percentage), s 23 (due dates) |
| Fringe Benefits Tax Assessment Act 1986 (Cth) | FBTAA 1986 | FBT calculations | s 5B (FBT year), s 66 (grossing up) |
| Privacy Act 1988 (Cth) | Privacy Act | Data handling, APPs, notifiable data breaches | Part IIIC (NDB scheme), Sch 1 (APPs) |
| Competition and Consumer Act 2010 (Cth) | CCA 2010 | Consumer protection, misleading conduct | Sch 2 s 18 (misleading conduct), s 29 (false representations) |
| Corporations Act 2001 (Cth) | Corps Act | Financial services licensing | Part 7.6 (AFSL requirements) |
| Trade Marks Act 1995 (Cth) | TM Act | ATO logo/branding protection | s 120 (infringement) |
| Taxation Administration Regulations 2017 (Cth) | TAA Regs | Approved electronic lodgment methods | Various |

---

## Appendix: Key URLs

| Resource | URL |
|---|---|
| ATO Software Developers Portal | https://softwaredevelopers.ato.gov.au |
| ATO Getting Started Guide | https://softwaredevelopers.ato.gov.au/getting_started |
| DSP Operational Security Framework | https://softwaredevelopers.ato.gov.au/operational_framework |
| ATO Product Register | https://softwaredevelopers.ato.gov.au/product-register |
| SBR Developer Resources | https://www.sbr.gov.au |
| Activity Statements (SBR) | https://www.sbr.gov.au/digital-service-providers/developer-tools/australian-taxation-office-ato/activity-statements |
| STP Product Registration | https://softwaredevelopers.ato.gov.au/STP_ProductRegistration |
| M2M Authentication Guide | https://softwaredevelopers.ato.gov.au/M2M |
| Cloud Authentication & Authorisation | https://softwaredevelopers.ato.gov.au/Cloud_Software_Authentication_and_Authorisation |
| EVTE Services Available | https://softwaredevelopers.ato.gov.au/Software_services_features_available_EVTE |
| TLS 1.3 Requirements | https://www.ato.gov.au/online-services/ato-digital-wholesale-services/transport-layer-security-tls-version-1-3 |
| ATO What's New for DSPs | https://softwaredevelopers.ato.gov.au/Whats-new |
| DPO Contact | DPO@ato.gov.au / 1300 139 052 |
| TPB(I) 09/2011 (DSPs and TASA) | https://www.tpb.gov.au/software-providers-and-tax-agent-services-act-2009-tpb-information-sheet-tpbi-092011 |
| DSPANZ Membership | https://www.dspanz.org/connect/membership/ |
| Tax Agent Services Act 2009 | https://www.legislation.gov.au/Series/C2009A00013 |
| OAIC (Privacy) | https://www.oaic.gov.au/ |

---

## Disclaimer

This document is general information only and does not constitute legal advice. ClearCompliance should obtain independent legal advice before acting on any of the information in this document, particularly regarding TASA obligations, ASIC licensing requirements, and marketing claims. The regulatory landscape changes frequently --- this document should be reviewed and updated at least annually.

