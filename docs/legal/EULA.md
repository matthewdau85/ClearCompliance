# End User Licence Agreement (EULA)

> **Last verified:** 24 February 2026 | **Codebase:** v1.36.0 | **Status:** New document

**Document ID:** EULA-001
**Version:** 1.0
**Classification:** Confidential
**Owner:** Legal Counsel
**Approved By:** Executive Leadership
**Effective Date:** 2026-02-24
**Next Review:** 2026-08-24

---

## 1. Introduction

This End User Licence Agreement ("EULA" or "Agreement") is a legal agreement between you ("User", "you", or "your") and ClearCompliance Pty Ltd (ABN: [INPUT REQUIRED: ClearCompliance ABN]) ("ClearCompliance", "we", "us", or "our") for the use of the ClearCompliance desktop application and mobile application (collectively, the "Application").

By installing, copying, or otherwise using the Application, you agree to be bound by the terms of this EULA. If you do not agree to these terms, do not install or use the Application.

This EULA supplements the ClearCompliance Terms of Use (TOU-001), which govern your use of the ClearCompliance platform generally. In the event of conflict between this EULA and the Terms of Use, the Terms of Use shall prevail for cloud service matters and this EULA shall prevail for matters specific to the locally installed Application.

---

## 2. Definitions

| Term | Meaning |
|------|---------|
| **Application** | The ClearCompliance APGMS desktop application (for Windows, macOS, and Linux) and mobile application (for iOS and Android), including all updates, patches, and supplements |
| **Desktop Application** | The Electron-based desktop application with embedded PostgreSQL database |
| **Mobile Application** | The Capacitor-based mobile application for iOS and Android devices |
| **Platform** | The ClearCompliance cloud-hosted SaaS platform, API, and related online services |
| **Open Source Components** | Third-party software components distributed under open source licences and incorporated into the Application |
| **Customer Organisation** | The business entity that holds a ClearCompliance subscription under which the User is authorised to access the Application |

---

## 3. Grant of Licence

### 3.1 Licence

Subject to the terms of this EULA, ClearCompliance grants you a limited, non-exclusive, non-transferable, revocable licence to:

(a) Install and use the Application on devices owned or controlled by you or your Customer Organisation.

(b) Use the Application solely in connection with a valid ClearCompliance subscription for the purpose of managing Australian tax compliance obligations.

(c) Make a reasonable number of backup copies of the Application for archival purposes.

### 3.2 Scope

This licence permits the use of:

- **Desktop Application** on Windows (x64), macOS (x64, ARM64), and Linux (x64) operating systems
- **Mobile Application** on iOS (14.0 and above) and Android (API level 24 and above) devices

### 3.3 Licence Limitations

The number of devices on which the Application may be installed concurrently is determined by the Customer Organisation's subscription plan. Unless otherwise specified, the default limit is 5 devices per User account.

---

## 4. Restrictions

You shall not, and shall not permit any third party to:

### 4.1 Reverse Engineering

(a) Reverse engineer, decompile, disassemble, or otherwise attempt to derive the source code of the Application, except to the extent that such restriction is prohibited by applicable law (including the Copyright Act 1968 (Cth) s47D for interoperability purposes).

(b) Reverse engineer or extract proprietary algorithms, including tax calculation engines, compliance logic, or AI processing methods.

### 4.2 Modification

(a) Modify, adapt, translate, or create derivative works based on the Application.

(b) Remove, alter, or obscure any proprietary notices, labels, or marks on the Application.

### 4.3 Distribution

(a) Redistribute, sublicence, sell, lease, rent, lend, or otherwise transfer the Application to any third party.

(b) Make the Application available on a network or server where it could be accessed or used by unauthorised parties.

(c) Distribute the Application through any channel other than the official ClearCompliance distribution mechanisms.

### 4.4 Circumvention

(a) Circumvent, disable, or interfere with any security, authentication, licence management, or digital rights management mechanisms in the Application.

(b) Use the Application in a manner that violates ClearCompliance's API rate limits or usage policies.

### 4.5 Prohibited Uses

(a) Use the Application for any unlawful purpose or in violation of any applicable laws or regulations.

(b) Use the Application to process data for any purpose other than Australian tax compliance management.

(c) Use the Application to provide services to third parties (bureau service) without ClearCompliance's prior written consent.

---

## 5. Desktop Application — Data Handling

### 5.1 Local Database

The Desktop Application includes an embedded PostgreSQL database that stores application data locally on the User's device. The User is responsible for:

(a) The physical security of the device on which the Application and local database are installed.

(b) Maintaining adequate backups of local data, noting that local data loss is not recoverable by ClearCompliance.

(c) Ensuring the device meets minimum system requirements for the embedded database to operate reliably.

### 5.2 Cloud Synchronisation

When connected to the internet, the Desktop Application may synchronise data with the ClearCompliance cloud platform. Synchronisation is subject to the Privacy Policy (PP-001) and the Data Processing Agreement (DPA-001).

### 5.3 Offline Operation

The Desktop Application may operate in offline mode with reduced functionality. Certain features (connector integrations, AI compliance features, outbound payments) require an active internet connection.

### 5.4 Local Data Encryption

Sensitive data stored in the local database (connector credentials, banking details) is encrypted using AES-256-GCM, consistent with the encryption applied in the cloud platform.

---

## 6. Mobile Application — Data Handling

### 6.1 Device Data

The Mobile Application stores minimal data on the device. Primary data is accessed from the ClearCompliance cloud platform via API.

### 6.2 Device Permissions

The Mobile Application may request the following device permissions:

| Permission | Purpose |
|-----------|---------|
| Internet access | Required for API communication |
| Secure storage / Keychain | Storing authentication tokens |
| Camera (future) | Document scanning for evidence capture |
| Biometric authentication (future) | Face ID / fingerprint login |

### 6.3 Desktop-Only Features

Certain complex features are designated as desktop-only due to screen size and interaction requirements. These include Ledger management, BAS detail editing, Reconciliation, Allocations, and Period Detail views. The Mobile Application displays an informational banner on these pages directing the User to the desktop or web application.

---

## 7. Auto-Updates

### 7.1 Update Mechanism

The Application may automatically download and install updates ("Auto-Updates") when connected to the internet. Auto-Updates may include:

- Bug fixes and security patches
- Performance improvements
- New features and functionality
- Updated tax calculation rules and rates

### 7.2 Consent

By installing the Application, you consent to receiving Auto-Updates. Auto-Updates are necessary to maintain the accuracy of tax calculations and the security of the Application.

### 7.3 Version Compatibility

ClearCompliance may require the Application to be updated to a minimum version to continue operating with the cloud platform. If an update is required, the Application will display a notification and may restrict functionality until the update is applied.

---

## 8. Embedded and Open Source Components

### 8.1 Embedded Software

The Application includes the following embedded software components:

| Component | Licence | Purpose |
|-----------|---------|---------|
| PostgreSQL | PostgreSQL Licence (BSD-like) | Embedded local database (Desktop Application) |
| Electron | MIT Licence | Desktop application framework |
| Capacitor | MIT Licence | Mobile application framework |
| Node.js | MIT Licence | JavaScript runtime (embedded in Desktop Application) |
| React | MIT Licence | User interface framework |
| Fastify | MIT Licence | API server framework (embedded in Desktop Application) |
| Prisma | Apache 2.0 Licence | Database ORM |

### 8.2 Open Source Acknowledgement

The Application incorporates open source software components that are subject to their respective open source licences. These licences are reproduced in Appendix A of this EULA and are also accessible within the Application at Help > Open Source Licences.

### 8.3 Open Source Licence Compliance

Nothing in this EULA restricts or limits any rights you may have under the applicable open source licences for the open source components. To the extent any open source licence grants you rights that conflict with this EULA, the open source licence shall prevail with respect to that specific component only.

### 8.4 Source Code Availability

For open source components distributed under licences that require source code availability (e.g., GPL, LGPL), source code may be obtained by contacting: [INPUT REQUIRED: email address for open source enquiries].

---

## 9. Intellectual Property

### 9.1 Ownership

ClearCompliance retains all right, title, and interest in and to the Application, including all intellectual property rights therein. This EULA does not transfer any ownership rights to the User.

### 9.2 ClearCompliance IP

The following are the exclusive intellectual property of ClearCompliance and are not covered by any open source licence:

- Tax calculation algorithms and compliance logic
- Multi-tenant architecture and tenant isolation mechanisms
- Evidence pack generation and cryptographic signing methodology
- AI compliance features (anomaly detection, forecasting, chatbot prompts)
- User interface design, layout, and trade dress
- ClearCompliance name, logo, and branding

### 9.3 Feedback

If you provide ClearCompliance with feedback, suggestions, or ideas regarding the Application ("Feedback"), ClearCompliance is free to use such Feedback without any obligation to you.

### 9.4 Trademarks

ClearCompliance and the ClearCompliance logo are trademarks of ClearCompliance Pty Ltd. This EULA does not grant any rights to use ClearCompliance's trademarks.

---

## 10. Not Tax Advice

**THE APPLICATION IS NOT A REGISTERED TAX AGENT, BAS AGENT, OR TAX ADVISER.**

The Application does not provide tax, financial, legal, or accounting advice. All information, calculations, and reports generated by the Application are provided for informational and record-keeping purposes only.

Nothing in the Application constitutes, or is intended to constitute:

- Tax advice within the meaning of the Tax Agent Services Act 2009 (Cth)
- Financial product advice within the meaning of the Corporations Act 2001 (Cth)
- Legal advice of any kind

**You must not rely solely on the Application for any tax lodgment, payment, or compliance decision.** You are responsible for independently verifying all calculations against official ATO published schedules and obtaining advice from a registered tax agent or BAS agent where appropriate.

This section mirrors and supplements Section 3 of the Terms of Use (TOU-001).

---

## 11. Warranty Disclaimer

### 11.1 "As Is" Provision

TO THE MAXIMUM EXTENT PERMITTED BY LAW, THE APPLICATION IS PROVIDED "AS IS" AND "AS AVAILABLE" WITHOUT WARRANTY OF ANY KIND, WHETHER EXPRESS, IMPLIED, OR STATUTORY, INCLUDING BUT NOT LIMITED TO WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND NON-INFRINGEMENT.

### 11.2 No Guarantee of Accuracy

ClearCompliance does not warrant that:

(a) Tax rates, thresholds, or calculation rules are current at all times.

(b) The Application will operate without interruption or error.

(c) Defects will be corrected in a timely manner.

(d) The Application is compatible with all hardware, software, or operating system configurations.

### 11.3 Australian Consumer Law

Nothing in this EULA excludes, restricts, or modifies any consumer guarantee under the Australian Consumer Law (Schedule 2 of the Competition and Consumer Act 2010 (Cth)) that cannot be excluded by agreement. If ClearCompliance supplies the Application to you as a consumer within the meaning of the Australian Consumer Law, the following applies:

**Our goods and services come with guarantees that cannot be excluded under the Australian Consumer Law. For major failures with the service, you are entitled to:**
- **Cancel your service contract with us; and**
- **A refund for the unused portion, or compensation for its reduced value.**

**You are also entitled to choose a refund or replacement for major failures with goods. If a failure with the goods or a service does not amount to a major failure, you are entitled to have the failure rectified in a reasonable time. If this is not done, you are entitled to a refund for the goods and to cancel the contract for the service and obtain a refund of any unused portion.**

---

## 12. Limitation of Liability

### 12.1 Exclusion of Consequential Damages

TO THE MAXIMUM EXTENT PERMITTED BY LAW, IN NO EVENT SHALL CLEARCOMPLIANCE BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, INCLUDING BUT NOT LIMITED TO LOSS OF PROFITS, DATA, BUSINESS OPPORTUNITY, OR GOODWILL, ARISING OUT OF OR RELATED TO THIS EULA OR THE USE OF THE APPLICATION, REGARDLESS OF THE CAUSE OF ACTION OR THE THEORY OF LIABILITY.

### 12.2 Cap on Liability

TO THE MAXIMUM EXTENT PERMITTED BY LAW, CLEARCOMPLIANCE'S TOTAL AGGREGATE LIABILITY ARISING OUT OF OR RELATED TO THIS EULA SHALL NOT EXCEED THE AMOUNT PAID BY YOU (OR YOUR CUSTOMER ORGANISATION) FOR THE APPLICATION IN THE 12 MONTHS PRECEDING THE EVENT GIVING RISE TO THE CLAIM.

### 12.3 Australian Consumer Law Carve-Out

The limitations in Sections 12.1 and 12.2 do not apply to liability:

(a) For death or personal injury caused by ClearCompliance's negligence.

(b) For fraud or fraudulent misrepresentation.

(c) That cannot be excluded or limited under the Australian Consumer Law or any other applicable law.

### 12.4 Tax Liability

ClearCompliance is not liable for any tax penalties, interest, fines, or other charges imposed by the ATO or any other authority arising from the User's reliance on calculations, reports, or information provided by the Application. Users are solely responsible for verifying all tax-related outputs as described in Section 10 and TOU-001 Section 4.

---

## 13. Termination

### 13.1 Termination by User

You may terminate this EULA at any time by uninstalling the Application and deleting all copies from your devices.

### 13.2 Termination by ClearCompliance

ClearCompliance may terminate this EULA immediately upon written notice if:

(a) You breach any term of this EULA and fail to remedy the breach within 14 days of receiving notice.

(b) Your Customer Organisation's subscription to the ClearCompliance platform is terminated or expires.

(c) You use the Application in a manner that ClearCompliance reasonably determines poses a security risk or threatens the integrity of the platform.

### 13.3 Effect of Termination

Upon termination:

(a) All rights granted under this EULA cease immediately.

(b) You must uninstall the Application and delete all copies from your devices.

(c) Data stored in the local database (Desktop Application) remains on your device. You may export this data before uninstalling. ClearCompliance has no obligation to assist with data recovery after termination.

(d) Sections 9 (Intellectual Property), 10 (Not Tax Advice), 11 (Warranty Disclaimer), 12 (Limitation of Liability), and 15 (Governing Law) survive termination.

---

## 14. Export Compliance

You agree to comply with all applicable Australian and international export control laws and regulations. The Application shall not be exported or re-exported to any country subject to Australian or international trade sanctions without the required authorisation from the relevant government authorities.

---

## 15. Governing Law and Jurisdiction

### 15.1 Governing Law

This EULA is governed by and construed in accordance with the laws of [INPUT REQUIRED: Australian state, e.g., New South Wales].

### 15.2 Jurisdiction

The parties submit to the exclusive jurisdiction of the courts of [INPUT REQUIRED: Australian state, e.g., New South Wales] and any courts of appeal therefrom.

### 15.3 Dispute Resolution

Before commencing legal proceedings, the parties agree to attempt to resolve any dispute arising under this EULA through good faith negotiation for a period of 30 days. If the dispute remains unresolved, either party may commence legal proceedings.

---

## 16. General Provisions

### 16.1 Entire Agreement

This EULA, together with the Terms of Use (TOU-001), Privacy Policy (PP-001), and any applicable Service Agreement, constitutes the entire agreement between you and ClearCompliance regarding the Application.

### 16.2 Severability

If any provision of this EULA is found to be invalid or unenforceable, the remaining provisions shall continue in full force and effect.

### 16.3 Waiver

No failure or delay by ClearCompliance in exercising any right under this EULA shall constitute a waiver of that right.

### 16.4 Assignment

You may not assign or transfer this EULA or any rights hereunder without ClearCompliance's prior written consent. ClearCompliance may assign this EULA without your consent in connection with a merger, acquisition, or sale of all or substantially all of its assets.

### 16.5 Notices

All notices under this EULA shall be in writing and sent to:

**ClearCompliance Pty Ltd**
Email: [INPUT REQUIRED: legal contact email address]
Address: [INPUT REQUIRED: ClearCompliance registered business address]

### 16.6 Third-Party Rights

This EULA does not confer any rights on any third party under the Contracts (Rights of Third Parties) legislation or otherwise.

---

## 17. Related Documents

| Document | ID | Relevance |
|----------|-----|-----------|
| Terms of Use | TOU-001 | Governing terms for the ClearCompliance platform |
| Privacy Policy | PP-001 | How personal information is collected and used |
| Data Processing Agreement | DPA-001 | Data protection obligations |
| Information Security Policy | ISP-001 | Technical security measures |
| TFN Handling Policy | TFN-001 | Tax File Number processing safeguards |

---

## 18. Contact

For questions about this EULA:

**ClearCompliance Pty Ltd**
Email: [INPUT REQUIRED: legal or support contact email address]
Phone: [INPUT REQUIRED: contact phone number]
Web: [INPUT REQUIRED: website URL]

---

## Appendix A — Open Source Licence Summary

The following table summarises the key open source licences used by components embedded in the Application. Full licence texts are available within the Application at Help > Open Source Licences.

| Component | Version | Licence | Licence Type | Copyleft |
|-----------|---------|---------|--------------|----------|
| PostgreSQL | 16.x | PostgreSQL Licence | Permissive (BSD-like) | No |
| Electron | 28.x | MIT Licence | Permissive | No |
| Capacitor | 5.x | MIT Licence | Permissive | No |
| Node.js | 20.x | MIT Licence | Permissive | No |
| React | 18.x | MIT Licence | Permissive | No |
| Fastify | 4.x | MIT Licence | Permissive | No |
| Prisma | 5.x | Apache 2.0 | Permissive | No |
| Vite | 5.x | MIT Licence | Permissive | No |
| TypeScript | 5.x | Apache 2.0 | Permissive | No |
| Tailwind CSS | 3.x | MIT Licence | Permissive | No |
| bcrypt | 5.x | MIT Licence | Permissive | No |
| jsonwebtoken | 9.x | MIT Licence | Permissive | No |

A complete list of all dependencies and their licences may be generated by running `pnpm licenses list` in the project root.

---

*End of End User Licence Agreement EULA-001*
