# 13 — TPB registration boundary and tax/BAS service design

**Status:** Required regulatory workstream; product model and legal boundary need professional review before customer launch.  
**Related but separate from ATO DSP registration:** Tax Practitioners Board (TPB) registration under the Tax Agent Services Act 2009 (TASA).

## 1. Why this matters

ATO DSP registration is about the software provider's eligibility, security, technical conformance and permission to use ATO digital services. It does **not** make the provider a registered tax agent or BAS agent and does not authorise the provider to deliver tax agent/BAS services for a fee.

Under the TASA:
- A tax agent service includes ascertaining or advising on a client's tax liabilities, obligations or entitlements, or representing the client in dealings with the Commissioner, where the client can reasonably be expected to rely on the service.
- A BAS service is a tax agent service relating to BAS provisions, including relevant GST, PAYG and other BAS matters.
- A person or entity providing tax agent or BAS services for a fee or other reward generally needs TPB registration unless an exemption applies.

Official legislation (current compilation): https://www.legislation.gov.au/C2009A00013/2026-10-01/2026-10-01/text/original/epub/OEBPS/document_1/document_1.html

## 2. The software-only distinction

The TPB's current DSP guidance, TPB(GS) 14/2011 (last updated 30 April 2026), distinguishes between:

### Software activity that may not require TPB registration

The TPB says a DSP that writes and sells non-customised accounting software is not providing a tax agent service merely because the software includes tax calculators or a lodgement feature. It is a tool assisting the user with their own accounting and process requirements.

The TPB also describes a pure SBR2 messaging/transmission service as potentially not being a tax agent service where it merely transmits data and does not provide the underlying tax service, provided the required procedures are implemented in the software.

### Services that may require TPB registration

The TPB identifies examples likely to be tax agent/BAS services, including:
- outsourcing a client's payroll and accounts work and interpreting/applying taxation law;
- configuring/customising a system to deliver a specific tax outcome for a client;
- providing a help desk with client-specific tax advice;
- providing written tax advice tailored to a client's circumstances;
- preparing/lodging returns or statements for clients, or representing them before the Commissioner, where the reliance test is met.

Whether a service is a tax agent or BAS service is fact-specific. Bundling a service into a software subscription does not necessarily avoid the fee/reward test.

Official TPB guidance:
- https://www.tpb.gov.au/tpb-gs-14-2011-digital-service-providers-and-tax-agent-services-act-2009
- https://www.tpb.gov.au/tpb-gs-43-2023-what-is-bas-service
- https://www.tpb.gov.au/apply-register

## 3. Proposed Aegis operating boundary — confirm before launch

The safer initial operating model is:

1. Aegis supplies non-customised software tools, source-linked calculations, records, workflows and general product support.
2. The customer or an authorised representative remains responsible for reviewing and verifying the tax data and deciding whether it is correct and appropriate for their circumstances.
3. Aegis does not provide outsourced payroll/accounts processing, personalised tax/BAS advice, bespoke tax outcome configuration or representation before the ATO unless the provider has the required TPB registration or a properly structured arrangement with a registered practitioner.
4. Where a registered tax/BAS agent uses Aegis, the agent's role and TPB registration details are recorded where required.
5. Any future managed-service offering is separately assessed before sale; it is not assumed to be covered by the DSP registration.

This is a proposed product boundary, not a legal determination. Obtain specialist TPB/legal advice before marketing or providing services that involve client-specific tax interpretation or reliance.

## 4. Required software workflow if operating as an unregistered DSP

The TPB's DSP guidance describes procedures that should be built into the software itself:

### Client/self-lodgment path
- Present the client or authorised person with the data obtained, calculated and collated into the form about to be transmitted.
- Provide a clear review mechanism.
- Provide an explicit mechanism for the client/authorised person to verify correctness and appropriateness for transmission.
- Retain evidence of that verification.

### Registered practitioner path
- Present the data to the registered practitioner.
- Provide a review mechanism for the practitioner and client/authorised person.
- Require both practitioner and client/authorised person to verify correctness and appropriateness.
- Retain evidence of verification.
- Include the TPB registration number in the transmission where required by the TPB guidance/service specifications.

### Product acceptance criteria
- No automatic submission solely because a calculation completed.
- No pre-ticked approval or implied consent.
- Clear display of the source data, calculated figures, period, tax-year/rule version, overrides and exceptions.
- Named client/authorised person and authority evidence.
- Explicit confirmation immediately before transmission.
- Record the identity, role, authority, timestamp, product version, displayed data hash, calculation/rule version and confirmation action.
- Preserve the exact approved payload or a tamper-evident representation of it.
- A change to material data after approval invalidates the prior verification and requires a new review.
- The user can download or inspect the final payload and evidence.
- Distinguish user verification, transport receipt and ATO acceptance as separate states.
- For agent-assisted workflows, capture practitioner identity and TPB registration number where applicable.

A disclaimer alone is not enough. The TPB says the declaration helps inform the reliance question but is not determinative without the actual software processes and surrounding facts.

## 5. Product and commercial decisions to make

| Decision | Initial recommendation | Evidence / review required |
|---|---|---|
| Sell non-customised software only? | Yes, for initial launch | Product terms, pricing, feature design and support scripts align with software-only model |
| Provide outsourced payroll/accounts processing? | No, unless a registered practitioner arrangement is approved | TPB/legal advice and registration/contract structure |
| Give personalised tax/BAS advice through chat/help desk/AI? | No, unless delivered by a registered practitioner under a compliant model | Prompt/response controls, escalation and professional review |
| Customise client setup to achieve a tax outcome? | Do not offer initially | TPB analysis before offering |
| Enable client self-lodgment through ATO messaging? | Only with the TPB verification workflow and ATO DSP/technical gates complete | DPO, TPB and service specification confirmation |
| Enable registered agent lodgment? | Later phase, with agent authority and registration-number controls | Agent onboarding, authority, registration validation and transmission rules |

## 6. TPB review questions

Before launch, obtain written advice or guidance on:
1. Whether the intended Aegis features remain non-customised software, particularly PAYGW/GST calculations and BAS preparation.
2. Whether automated, client-specific recommendations or AI-generated explanations could amount to tax agent/BAS services.
3. Whether support staff answering client-specific questions crosses the line.
4. Whether any proposed payroll, bookkeeping or managed compliance service constitutes outsourced work.
5. Whether the software-only transmission process satisfies TPB(GS) 14/2011 paragraphs 19–25.
6. What declarations, practitioner details and audit evidence are required for client self-lodgment and agent-assisted workflows.

## 7. Do not confuse these approvals

| Item | What it covers | What it does not cover |
|---|---|---|
| ATO DSP registration / OSF | Software provider and product security/technical assurance | TPB registration or permission to provide tax agent services |
| ATO EVTE/conformance | Product technical behaviour against ATO specifications | Legal authority to advise or represent clients |
| PVT / production whitelisting | Permission for the exact product/service to use ATO production services | ATO endorsement or TPB registration |
| TPB registration | Authority to provide registered tax agent/BAS agent services within registration scope/conditions | ATO DSP production access or product certification |

## 8. Evidence and release gate

- [ ] Written product/service boundary approved.
- [ ] TPB guidance reviewed against each planned paid feature.
- [ ] Legal/TPB advice obtained for ambiguous client-specific features.
- [ ] Software-only review/verification/authority workflow implemented.
- [ ] Verification evidence retained and tested.
- [ ] Registered-agent workflow and TPB number handling implemented if applicable.
- [ ] Support scripts and AI prompts prevent unregistered personalised tax advice.
- [ ] Product terms, marketing and UI claims align with the actual operating model.
- [ ] No paid managed service is launched until registration/exemption/registered-agent structure is confirmed.
