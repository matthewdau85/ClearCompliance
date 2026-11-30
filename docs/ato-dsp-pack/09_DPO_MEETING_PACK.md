# 09 — DPO meeting pack

**Meeting status:** Requested; no meeting confirmed.  
**Requested format:** Scheduled online meeting with agenda/questions in advance.  
**Communication preference:** Portal ticket plus email notification; avoid unplanned telephone calls.

## 1. Proposed meeting objective

Confirm the correct sole-trader registration path and obtain a practical, product-specific sequence for Aegis from registration to production authorisation, including the DSP OSF category, required evidence, ATO services, technical authentication, EVTE/conformance and PVT.

This is a request for process guidance, not product endorsement or approval.

## 2. Suggested 30-minute agenda

| Time | Topic | Desired outcome |
|---|---|---|
| 0–5 min | Applicant and prior DSPPT-53522 history | Confirm sole-trader registration and how prior company request should be referenced |
| 5–10 min | Product scope and current maturity | Confirm whether the proposed SaaS/data/export model is in OSF scope and what detail is required |
| 10–15 min | ATO services and product category | Confirm candidate service actions, API risk ratings, record-count threshold and likely category |
| 15–20 min | OSF questionnaire and evidence | Confirm current questionnaire version, certification/self-assessment route and submission timing |
| 20–25 min | Technical path | Confirm EVT product ID, EVTE access, specifications, authentication and conformance/ECT/PVT |
| 25–30 min | Actions and communications | Agree single ticket, assigned contact, evidence list, due dates and next review |

## 3. Questions to ask

### Registration and entity
1. Should the sole-trader applicant under ABN 88 530 452 016 lodge a new entity registration?
2. Can DSPPT-53522 remain linked as historical context only?
3. What ABR extract, business-name evidence, myID and RAM authorisation are required?
4. Does the portal require a new user contact registration, entity registration, or both?
5. Which exact portal permissions should be visible in RAM for the sole trader?

### Product scope and business model
6. Does a commercial SaaS product handling tax/accounting/payroll information enter DSP OSF scope before it has live ATO connectivity?
7. How does the ATO treat commercially available BAS preparation and CSV/export functionality if files are not currently transmitted through an SSP?
8. Is the proposed multi-tenant cloud model DSP-controlled for OSF categorisation?
9. What information is needed about AI-assisted workflows and external model providers?
10. Does any planned payroll function make the product an SSP, or is it a DSP product only?

### Service selection and category
11. Which exact Activity Statement service actions and versions should be requested first?
12. What is the current API risk rating for each relevant service action?
13. What is the correct method for counting unique client records for the 10,000 threshold?
14. On the current proposed scope, which OSF category applies?
15. Would one OSF questionnaire cover the current product and future modules if they share the same environment, or would supplementary evidence be required?

### Security and assurance
16. Which current OSF questionnaire version should be completed?
17. Which controls must be evidenced at initial registration and which are required before production?
18. What certification/self-assessment standard applies to the confirmed category?
19. Does the DPO expect an independent penetration test or specific evidence for the product's multi-tenant design?
20. What evidence is expected for data hosting, backups, disaster recovery, AI processing and third-party connectors?

### Technical and testing
21. Which authentication/authorisation method applies to each selected service: CAA, machine credentials, Hosted SBR or another method?
22. What EVT Product ID, test credentials and SBR artefacts will be issued?
23. Which conformance suite and self-certification declaration apply?
24. Is Extended Conformance Testing required?
25. What is the PVT entry process, who supplies approved test transactions and what evidence must be retained?
26. At what point is the production Product ID issued and written whitelisting confirmed?

### Ongoing operation
27. What changes must be notified to the DPO and through which portal workflow?
28. What annual review evidence is required and when?
29. What incident notification expectations apply under the DSP terms?
30. What is the preferred process for product updates, new service actions and additional connectors?

## 4. Pre-meeting document set

Provide only if requested or useful:
- applicant/entity summary (document 01);
- product overview and maturity statement (documents 02 and 03);
- high-level architecture/data-flow diagram (prepare from actual deployed design);
- current connector/subprocessor inventory;
- initial OSF evidence register (document 04);
- questions above.

Do not send the entire security evidence set before the DPO confirms the appropriate secure submission location.

## 5. Meeting notes template

| Field | Notes |
|---|---|
| Date/time | |
| DPO attendees | |
| Applicant attendees | |
| Ticket/reference | |
| Confirmed applicant/entity path | |
| Confirmed product scope | |
| Confirmed ATO services/actions | |
| API risk ratings | |
| OSF category | |
| Certification/self-assessment path | |
| EVTE access / product ID | |
| Authentication/authorisation method | |
| Conformance / ECT | |
| PVT / production access | |
| Documents required | |
| Actions and owners | |
| Due dates | |
| Next meeting/check-in | |

## 6. Post-meeting confirmation

Within one business day, update the portal ticket with a concise written summary:
- what was agreed;
- what remains uncertain;
- actions and due dates;
- any service/category decisions;
- documents to submit and where;
- next review date.

Ask the DPO to correct any misunderstanding. Do not treat silence as acceptance.
