# 03 — Product scope, ATO services and category determination

**Status:** Draft scope for DPO confirmation. No ATO service has been selected or approved by this document.

## 1. Product description for ATO engagement

**Product:** Aegis by ClearCompliance  
**Applicant:** Matthew Nicholas Donovan, proposed sole trader  
**Business model:** Intended commercial software-as-a-service (SaaS), with a multi-tenant environment. Actual hosting, operational control and supplier arrangements must be evidenced before the OSF questionnaire is submitted.  
**Target users:** Australian small and medium business owners, company directors, bookkeepers and accountants/tax practitioners.  
**Purpose:** Help users maintain tax/compliance records, calculate or estimate obligations, track deadlines and workflow states, reconcile source data, prepare draft reporting information and preserve evidence.

The product is not the ATO, is not an ATO agent, and does not itself confer tax-agent or BAS-agent authority. Any tax/BAS service requiring registration or professional judgement must be delivered by an appropriately registered professional or kept within lawful software/general-information boundaries.

## 2. Functionality maturity statement

| Function | Repository/product position | ATO transmission position |
|---|---|---|
| PAYGW, GST and related calculation modules | Code and test files exist; each calculation still requires current-source validation, regression evidence and professional review where appropriate | Calculation capability is not ATO transmission |
| BAS preparation/reconciliation | Service and data structures exist; complete end-to-end product workflow and accounting correctness require verification | Do not claim electronic BAS lodgment |
| STP employee/pay-event data structures and service logic | STP service code exists; this is not evidence of a complete, certified or production STP product | ATO connector documentation expressly states actual submission requires DSP credentials and ATO approval |
| ATO public-content monitoring | ATO page-change monitoring service checks public web pages for changes | This is not an ATO API integration and does not access taxpayer accounts |
| ATO connector framework | Connector types/interfaces exist; current code comments distinguish framework from actual submission | No production ATO connectivity evidenced |
| Third-party accounting/payroll/bank connectors | Registry and service scaffolding exists; provider-by-provider production status must be independently verified | Do not describe a mock connector as a live integration |
| Evidence packs and audit records | Features and architecture are present in the repository; completeness, immutability, retention and export tests remain to be evidenced | Internal evidence generation does not itself create ATO acceptance |
| AI-assisted workflows | Optional AI-related code exists; data flows and provider location require resolution | No ATO approval or permission for external AI processing is implied |

This table must be refreshed against the exact release candidate before the DPO submission and again before any customer pilot.

## 3. OSF scope test

The ATO states the DSP OSF applies to a product/service that performs a functional role in the supply chain for transmitting taxation, accounting, payroll, business registry or superannuation data through ATO digital services. Scope can include products that read, store, modify or route relevant data that connects directly to ATO services or indirectly through an SSP or gateway. The ATO also identifies commercial products producing CSV files as potentially in scope in the circumstances described on its scope page.

Aegis should be treated as **potentially in scope** and referred to the DPO because:
- it is intended to be a commercial product;
- it handles tax, accounting and payroll-related data;
- it is intended to prepare BAS and potentially STP-related information;
- it may later connect to ATO digital services;
- its proposed SaaS model is likely controlled by the provider;
- it may generate exports or files that could enter an ATO transmission supply chain.

Do not decide that the OSF is inapplicable merely because live ATO connectivity is not yet active. Obtain the DPO's written view on the current and planned product scope, including the treatment of commercial CSV/export functionality.

Official scope: https://softwaredevelopers.ato.gov.au/operational_framework/scope-dsp-operational-security-framework

## 4. ATO service discovery — candidate list

The following are candidates for DPO discussion, not requests already approved. The exact service action, version, service standard, risk rating and required authentication must be confirmed in the current ATO Service Registry and the relevant service artefacts.

| Candidate service/function | Product reason | Published risk guidance | Initial disposition |
|---|---|---|---|
| Activity Statement lodge / amend | Possible future electronic BAS/IAS lodgment | ATO API risk page gives lodging an activity statement as an example of **medium risk (rating 3)** | Core candidate; not enabled until DPO confirms scope, specification and conformance path |
| Activity Statement / lodgment status list | User may need to retrieve lodgment status or account data | Account/lodgment list examples are generally **medium risk (rating 3)** | Confirm exact action and API rating |
| STP Payroll Event | Potential future payroll reporting | ATO API risk page gives a payroll event as an example of **low risk (rating 2)** | Defer until payroll product scope and STP requirements are mature |
| ABR public data lookup | Entity verification and pre-fill of public business details | Public ABR data example is **no risk (rating 1)** | Consider separately; distinguish public ABR data from protected/non-public data |
| Account list / transaction list | Possible later ATO account visibility | Examples are **medium risk (rating 3)** | Not initial MVP; access only if justified by user journey |
| Payment plan service | Possible future workflow assistance | Example is **high risk (rating 4)** | Out of initial scope; requires separate risk, authority and DPO assessment |
| Personal/sensitive data retrieval or update | Not currently justified for initial product | ATO examples include **high risk (rating 4)** | Exclude from initial scope unless a separate approved business case exists |

ATO API risk reference: https://softwaredevelopers.ato.gov.au/APIriskratings

Risk ratings above are from ATO examples and must not be assumed to apply to every service version/action. Use the current Service Registry's service-action risk profile.

## 5. Category determination — do not self-assign

For a commercial product controlled by the DSP, the ATO currently describes Categories A, B and C:

| Category | Published trigger for DSP-controlled commercial product |
|---|---|
| A | Low-to-high-risk APIs with more than 10,000 unique client records, or an SSP solution |
| B | Medium-to-high-risk APIs with fewer than 10,000 unique client records |
| C | Low-risk APIs with fewer than 10,000 unique client records, or no-risk APIs regardless of record volume |

For a client-controlled commercial product, Category D may apply. Category E covers specified no-risk API and in-house developer scenarios. Aegis should not assume it falls in D or E because its intended model is commercial SaaS controlled by the provider.

### Inputs the DPO needs

- Product control model: DSP-controlled SaaS, client-controlled deployment, or mixed.
- Actual deployment and hosting architecture.
- Every requested ATO service action and current API risk rating.
- Forecast number of unique taxation, accounting, payroll, business registry and superannuation client records, including how the count is measured.
- Whether any service is operated as an SSP or gateway.
- Any commercial file/CSV functions and where those files go.
- Whether multiple products/services share the same operating environment and can use one OSF questionnaire.

**Decision requested:** DPO to confirm the applicable category and certification/assessment pathway in writing.

## 6. Certification implications

- **Category A:** ATO's published table requires independent certification against iRAP (ISM) or ISO/IEC 27001.
- **Category B:** The ATO permits independent certification or self-assessment against the listed frameworks, including ISM, ISO/IEC 27001, ISO/IEC 27002, ISO/IEC 27017 and NIST CSF.
- **Category C:** The ATO's published list includes ISM, ISO/IEC 27001/27002/27017, SOC 2, OWASP ASVS and NIST CSF, with independent certification or self-assessment as specified.
- **Category D:** Self-assessment against the ATO-listed frameworks is described, with controls applying where the DSP has control to implement them.
- **Category E:** Authentication and hosting requirements remain; further controls are listed as optional considerations in the published table.

Do not treat SOC 2 Type I/II, a policy pack, an internal gap assessment or a generic penetration test as interchangeable with the exact certification pathway required for the confirmed category.

## 7. Product and service boundaries for the initial registration

Proposed initial position:
- register the sole-trader applicant and the Aegis product accurately;
- seek DPO direction on Activity Statement service scope first;
- do not request payment-plan, pre-fill, account-list or high-risk personal-data services without a clear product need;
- treat STP as a separate product capability and conformance stream;
- do not operate as an SSP unless the DPO has assessed and accepted that business model;
- no production data, production credentials or live lodgments before explicit authorisation;
- no AI transmission of taxpayer, payroll, financial or personal data to an external processor until approved through privacy/security governance and, where relevant, DPO review.

## 8. Separate TPB/TASA boundary

ATO DSP registration does not authorise the provider to deliver tax agent or BAS agent services. The proposed initial model should be non-customised software only, with no outsourced payroll/accounts work or client-specific tax advice unless a registered practitioner arrangement or TPB registration is in place. The TPB's current DSP guidance says non-customised accounting software may include tax calculators or lodgement features without itself being a tax agent service, but the actual service depends on all facts and circumstances. If the provider acts on a client's specific circumstances, interprets tax law for them, provides relied-upon advice or performs outsourced payroll/accounts work, TPB registration may be required.

If operating as an unregistered software-only DSP, build the TPB-described process into the product: show the client/authorised person the data to be transmitted, allow review, require explicit verification of correctness and appropriateness, and retain evidence. A disclaimer alone is not sufficient. For agent-assisted transmission, record the practitioner's details and TPB registration number where required. See [13 — TPB and tax-service boundaries](13_TPB_AND_TAX_SERVICE_BOUNDARIES.md).

## 9. Questions to close with the DPO

1. Does the proposed Aegis SaaS model fall within DSP OSF scope before live ATO connectivity, given its tax/payroll data handling and commercial export functions?
2. Which exact service actions and versions should be selected for the first product?
3. What are their current API risk ratings?
4. Is Aegis Category A, B or C on the proposed model and initial record volume?
5. How does the ATO define and count unique client records for the 10,000 threshold?
6. Is a single OSF questionnaire appropriate for the initial product, and how should later modules/connectors be disclosed?
7. Does any planned payroll workflow make Aegis an SSP, or is it only a DSP product consuming the relevant service?
8. What authentication/authorisation pattern applies to each selected service (including CAA, machine credentials, hosted SBR or other service-specific method)?
9. What does the DPO expect for commercial CSV exports that are not currently transmitted through an SSP?
10. What conformance, ECT and PVT steps apply to each selected service?
