# Digital ID, RAM, Machine Credential and CAA Runbook

**Product:** ClearCompliance Aegis  
**Status:** Process guide; no credential or ATO authorisation is currently evidenced.

## 1. Keep the credential types separate

| Credential / identifier | Purpose | Do not confuse with |
|---|---|---|
| myID | Proves an individual's identity to access Online services for DSPs and other government services | It is not the SBR machine credential |
| RAM authorisation | Links a person to an ABN/entity and assigns agency permissions | It is not a product credential |
| Machine credential (M2M) | Allows SBR-enabled software to interact with government services | It is not a human login |
| EVT Product ID | Identifies the registered product for ATO test environment access | It must not be used for production |
| Production Product ID | Identifies the product for authorised production transactions | It must not be used for testing |
| Software ID / SSID (CAA cloud path) | Identifies a customer's software subscription/instance for ATO authorisation | It is not a password, secret or per-transaction login |

## 2. Access Online services for DSPs

1. Set up myID and verify the identity strength required for the applicant.
2. Ensure the sole-trader ABN is linked in Relationship Authorisation Manager (RAM).
3. Have the principal authority or authorisation administrator grant the specific agency access named **Online services for digital partners**.
4. Accept the authorisation request in RAM.
5. Sign in to Online services for DSPs.
6. Complete the portal registration form and raise the new DSP registration ticket.
7. Keep the portal login and any support ticket information private.

The ATO distinguishes “Online services for digital partners” from ordinary “Australian Taxation Office” agency access.

## 3. SBR machine credentials

myID is not used as the machine credential for SBR transactions. Where the product needs to transact through SBR, follow the applicable RAM machine-credential process for the relevant DSP type and operating model.

- Identify the machine credential administrator and custodian.
- Generate/install the machine credential using the official RAM process.
- Store it only in protected server-side credential storage.
- Restrict access to the minimum service and operators.
- Record issue, custody, expiry, renewal, revocation and incident handling.
- Do not place credentials in source control, client-side code, logs or ordinary email.
- Check the ATO's current credential expiry and renewal guidance before deployment.

## 4. Cloud Software Authentication and Authorisation (CAA)

If DPO confirms that Aegis will use the cloud software authorisation path:

1. Register the software product with the DPO.
2. Meet the applicable DSP OSF controls.
3. Complete the current SBR / ATO API conformance and testing process.
4. Submit the CAA request through Online services for DSPs and obtain the required approval/access.
5. Nominate the dedicated machine credential in Access Manager.
6. Implement automatic generation of a unique Software ID for each subscriber/subscription or software instance, using the ATO-prescribed algorithm.
7. Deliver the Software ID to the customer through a secure electronic channel or by phone.
8. Guide the customer to authorise the software provider through Access Manager using myID or another ATO-approved method.
9. Before transmission, verify that the business authorisation and Software ID match the ATO records.
10. Retain the authorisation evidence, Software ID lifecycle and transaction correlation records.

### Software ID controls

The ATO's published CAA guidance specifies a 10-digit Software ID:
- generate the first nine digits;
- left-pad with zeroes to nine digits;
- sum the digits and calculate the modulo-10 remainder;
- append the remainder as the tenth control digit.

The Software ID must be unique for each subscription/instance and delivered securely. It must not be used as a client login credential or manually entered for every transaction.

Implement unit tests for leading zeroes, uniqueness, valid check digit, secure delivery, subscription renewal and revocation. Do not generate a production Software ID until DPO confirms that CAA applies and the required approval has been granted.

## 5. Test/production separation

- Store EVT and production Product IDs separately.
- Use distinct machine credentials and environment secrets where required.
- Block production endpoints in development and test configurations.
- Prevent test Product IDs from being accepted by production code paths.
- Prevent production credentials from entering CI logs or fixtures.
- Release production transactions only after explicit ATO whitelisting and all required approvals.

## 6. Official ATO references

- Online services for DSPs: https://softwaredevelopers.ato.gov.au/OnlineservicesforDSPs
- Digital ID, RAM and machine credentials: https://softwaredevelopers.ato.gov.au/usingdigitalidramandmachinecredentials
- Cloud software authentication and authorisation: https://softwaredevelopers.ato.gov.au/Cloud_Software_Authentication_and_Authorisation
- Meeting the requirements / Product IDs: https://softwaredevelopers.ato.gov.au/operational_framework/meeting-requirements
