// ClearCompliance project source. Legal IP owner and operating entity require confirmation.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Legal Disclaimer Page
 *
 * Placeholder legal page for solicitor review before going live.
 * Covers disclaimer, liability, privacy, and terms placeholders.
 *
 * @module @clearcompliance/webapp
 */

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import {
  Scale,
  ShieldAlert,
  FileCheck,
  Database,
  Ban,
  Lock,
  FileText,
  Mail,
  AlertTriangle,
} from 'lucide-react';

const SECTIONS = [
  {
    icon: Scale,
    title: 'Disclaimer of Professional Advice',
    content: [
      '[DRAFT — ClearCompliance is a product name, not a registered company. No company has been registered for this project. The proposed operator is a sole trader; insert the verified legal name and ABN and confirm all professional registrations before publication. Do not hold out as a registered tax agent or BAS agent unless current TPB registration is verified.]',
      'Nothing in this software, its documentation, or any output it produces constitutes tax advice, financial advice, or legal advice. All information is provided for general compliance record-keeping and calculation purposes only.',
      'You should not act or refrain from acting on the basis of any information provided by this software without first obtaining advice from a suitably qualified professional.',
    ],
  },
  {
    icon: ShieldAlert,
    title: 'Your Responsibility',
    content: [
      'You are solely responsible for:',
      '- Verifying the accuracy and completeness of all data entered into the system',
      '- Confirming that all tax calculations, BAS amounts, payment amounts, and due dates are correct before relying on them',
      '- Lodging all returns, statements, and documents with the Australian Taxation Office (ATO) on time',
      '- Ensuring all payments to the ATO have been received (not merely initiated)',
      '- Maintaining adequate source documents and records as required by the Tax Administration Act 1953 (Cth) for a minimum of 5 years',
      '- Obtaining professional tax or legal advice where your circumstances require it',
    ],
  },
  {
    icon: Database,
    title: 'Data Sources & Accuracy',
    content: [
      'Tax rates, thresholds, coefficients, and due dates displayed in this software are sourced from publicly available ATO schedules and publications, including NAT 1004 (Schedule 1 — PAYGW), NAT 3089 (BAS), and the ATO lodgment program.',
      'These rates and thresholds may be updated by the ATO at any time without notice to us. While we endeavour to keep this data current, we do not warrant that the rates displayed are up to date at any given time.',
      'You must independently verify all rates and calculations against current ATO publications before lodging or making payments.',
    ],
  },
  {
    icon: Ban,
    title: 'Limitation of Liability',
    content: [
      'To the maximum extent permitted by law, [INSERT VERIFIED LEGAL NAME OF THE OPERATOR] trading as ClearCompliance, if applicable:',
      '- Excludes all warranties, representations, and guarantees (whether express, implied, or statutory) in relation to this software, to the extent permitted by law',
      '- Is not liable for any direct, indirect, incidental, special, consequential, or punitive damages arising from your use of or inability to use this software, to the extent permitted by law',
      '- Is not liable for any penalties, interest charges (including the General Interest Charge), shortfalls, or other losses imposed by the ATO or any other authority, to the extent permitted by law',
      '- Is not liable for any loss of data, business interruption, or loss of profits, to the extent permitted by law',
      'This software is provided on an "as is" and "as available" basis. Nothing in these terms excludes or limits liability that cannot lawfully be excluded under the Australian Consumer Law (Schedule 2 of the Competition and Consumer Act 2010 (Cth)).',
    ],
  },
  {
    icon: FileCheck,
    title: 'No Lodgment or Payment Guarantee',
    content: [
      'This software does not lodge BAS or STP documents with the ATO. SBR submission, credential, callback, queue and preview routes are disabled in the current build.',
      'You must lodge separately through ATO Online services or a registered tax/BAS agent, and independently confirm any lodgment or payment with the ATO.',
      'We accept no responsibility for failed lodgments, rejected submissions, delayed payments, or any consequences thereof.',
    ],
  },
  {
    icon: Lock,
    title: 'Privacy Policy (Trial)',
    content: [
      '[DRAFT — REQUIRES AUSTRALIAN SOLICITOR / PRIVACY PRACTITIONER REVIEW BEFORE USE. Confirm operator legal name, ABN, business name, IP owner, privacy contact, data-store regions and the current list of data processors before publishing. This is a working template, not legal advice and not a compliant policy as-is.]',
      '[DRAFT — Operator identity: insert the verified sole-trader legal name, ABN, registered business name (if any), business address and privacy contact. ClearCompliance is the product name only; it is not a registered company.]',
      'This policy is written to align with the Privacy Act 1988 (Cth), the Australian Privacy Principles (APPs) and, where Tax File Numbers are involved, the Privacy (Tax File Number) Rule 2015. Treat TFN information as highly restricted. The precise application of the Privacy Act and TFN Rule must be confirmed for the actual operator and data flows; do not collect or process live TFNs during the trial.',
      'What we collect: account details (name, email, business name, ABN); the financial and payroll records you connect or enter (ledger entries, BAS/period figures, employee records); and usage/technical logs. During the trial you must use DUMMY / test Tax File Numbers only — do not enter real TFNs.',
      'TFN handling: the current TFN data flows, storage, encryption, masking, access and deletion controls have not been independently verified. Do not enter real TFNs during the trial. Before any live TFN processing, complete a TFN Rule assessment and verify the end-to-end technical controls.',
      'Simulated-money trial: this is a trial. The product runs in a server-enforced simulation mode — no real money is moved, no real payments are made to the ATO, and no live lodgment to ATO production occurs. Banking/direct-debit authority is not exercised against real funds during the trial.',
      'Disclosure to third parties / cross-border (APP 8): we use service providers to operate the product. Depending on configuration these may include our hosting and database providers (confirm and pin to Australian regions for any real personal information), error monitoring, email delivery, and — only if you enable AI features — Anthropic (Claude API) in the United States. The AI feature sends your identified business financial information and any text you type to the USA; it does NOT send TFNs, but anything you type yourself is transmitted. AI features are OFF by default during the trial.',
      'Security, access and correction (APP 11/12/13): we apply encryption in transit and at rest for sensitive fields, access controls and audit logging. You may request access to, or correction of, your personal information by contacting us (see Contact). We will respond within a reasonable time.',
      'Retention and deletion: trial data is kept only as long as needed for the trial and our record-keeping obligations, then deleted or de-identified. You may request deletion of your trial data at the end of the trial.',
      'Data breaches (Part IIIC): if an eligible data breach occurs we will assess and, where required, notify the OAIC and affected individuals in line with the Notifiable Data Breaches scheme.',
      'Complaints: contact us first (see Contact). If unresolved, you may complain to the Office of the Australian Information Commissioner (oaic.gov.au).',
    ],
  },
  {
    icon: FileText,
    title: 'Terms of Use (Trial)',
    content: [
      '[DRAFT — REQUIRES AUSTRALIAN SOLICITOR REVIEW BEFORE USE. Confirm governing-law State/Territory, entity details and consumer-law wording. Not legal advice; not enforceable boilerplate as-is.]',
      '[DRAFT — These terms are not an operative offer or contract until the verified operator, IP owner, contact details and governing law are inserted and the documents are approved by an Australian solicitor.]',
      'Licence and acceptable use: the verified IP owner or its authorised licensee may grant a limited, non-exclusive, non-transferable, revocable licence to use the software for business record-keeping during the trial. The grantor and scope of rights must be confirmed before these terms are used.',
      '[DRAFT — No tax-agent or BAS-agent registration is asserted by this template. Confirm the operator’s actual registration status and the legal character of all product features with Australian counsel before publication. The software does not lodge BAS/STP with the ATO in the current build.]',
      'Trial nature and no payments: during the trial the product operates in simulation mode and does not move real money or lodge to ATO production. The app takes no payment from you for the app itself; any separate ClearLearn course purchase is governed by its own checkout terms.',
      'Accounts and security: you are responsible for safeguarding your credentials and for activity under your account. Notify us promptly of any unauthorised use.',
      'Intellectual property: the legal IP owner has not yet been verified. Insert the correct IP owner and confirm that the operator has authority to grant any software licence before publication or use.',
      'Suspension and termination: we may suspend or end your access (and the trial) at any time, including to protect the service or comply with law. You may stop using the service at any time.',
      'Consumer guarantees and liability: nothing in these Terms excludes, restricts or modifies any consumer guarantee or right under the Australian Consumer Law (Schedule 2, Competition and Consumer Act 2010 (Cth)) that cannot lawfully be excluded. Subject to that, the limitation of liability in the “Limitation of Liability” section above applies.',
      'Governing law: these Terms are governed by the laws of [State/Territory], Australia, and you submit to the non-exclusive jurisdiction of its courts.',
    ],
  },
  {
    icon: FileCheck,
    title: 'Trial Participation Agreement',
    content: [
      '[DRAFT — REQUIRES AUSTRALIAN SOLICITOR REVIEW BEFORE USE. This agreement is what an invited pilot user accepts to join the fenced trial. Confirm wording with your solicitor before relying on it.]',
      'Invitation-only trial: the ClearCompliance app is offered to a limited group of invited pilot businesses. By accepting, you agree to take part on these terms.',
      'Simulated money — nothing is real: you understand and agree that the app runs in a server-enforced simulation mode. No real money is earmarked, swept, held, or paid; no real PayTo or bank transfer is initiated; and nothing is lodged to the ATO production systems. Any “payment”, “sweep”, “buffer”, “lodgment” or “settled” status you see is SIMULATED and must not be relied on as a real-world action.',
      'Dummy data only: you agree to use only dummy / test Tax File Numbers and test data during the trial, and not to enter real employee TFNs.',
      'Not advice; verify everything: figures shown are estimates based on the data you enter and are general information only — not tax, financial or legal advice. You will independently verify all amounts and continue to meet your real ATO obligations through your normal channels.',
      'AI off by default: the AI assistant is disabled for the trial. If it is ever enabled for you, separate cross-border data consent applies and it provides general information only.',
      'Support and changes: support is provided on a best-effort basis via a single channel (email/form) with a documented response expectation. We may change, pause, or end the trial at any time.',
      'Data and privacy: your trial data is handled under the Privacy Policy above. You may request access, correction, or deletion of your trial data.',
      'Feedback: you agree we may use de-identified, aggregated learnings from the trial to improve the product.',
    ],
  },
  {
    icon: Mail,
    title: 'Contact',
    content: [
      '[DRAFT — Insert verified sole-trader legal name, ABN, registered business name (if any), business address and monitored contact email before publication.]',
      '[SOLE TRADER LEGAL NAME] (ABN [INSERT VERIFIED ABN]) trading as [REGISTERED BUSINESS NAME, IF ANY]',
      'ABN: [INSERT VERIFIED SOLE-TRADER ABN]',
      'Email: [INSERT VERIFIED LEGAL CONTACT EMAIL]',
      'Address: [INSERT VERIFIED BUSINESS ADDRESS]',
    ],
  },
];

export function LegalPage() {
  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <div className="text-center space-y-4 pt-4">
        <div className="inline-flex items-center justify-center p-3 rounded-full bg-primary/10">
          <Scale className="h-8 w-8 text-primary" />
        </div>
        <h1 className="text-3xl font-bold tracking-tight">Legal Disclaimer & Terms</h1>
        <p className="text-muted-foreground max-w-2xl mx-auto text-lg">
          Important legal information about your use of ClearCompliance.
        </p>
      </div>

      {/* Solicitor review banner */}
      <Card className="border-amber-300 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800">
        <CardContent className="py-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
                DRAFT Documents — Australian Solicitor Review Required Before Use
              </p>
              <p className="text-sm text-amber-700 dark:text-amber-400 mt-1">
                The Privacy Policy, Terms of Use and Trial Participation Agreement below are DRAFT
                templates. The proposed operator is a sole trader and the legal name, ABN,
                registered business name, IP owner, privacy contact, data-store regions and
                subprocessors remain unconfirmed. They must be completed and reviewed by an
                Australian solicitor and privacy practitioner before any public signup or collection
                of live personal data. They are not legal advice and are not represented as legally
                compliant as-is.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Sections */}
      {SECTIONS.map((section) => {
        const Icon = section.icon;
        return (
          <Card key={section.title}>
            <CardHeader>
              <CardTitle className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-muted">
                  <Icon className="h-5 w-5 text-muted-foreground" />
                </div>
                {section.title}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {section.content.map((paragraph, idx) => (
                  <p
                    key={idx}
                    className={`text-sm leading-relaxed ${
                      paragraph.startsWith('[PLACEHOLDER') || paragraph.startsWith('[DRAFT')
                        ? 'text-amber-700 dark:text-amber-400 font-medium bg-amber-50 dark:bg-amber-950/20 rounded-md p-3 border border-amber-200 dark:border-amber-800'
                        : paragraph.startsWith('- ')
                          ? 'text-muted-foreground pl-4'
                          : 'text-muted-foreground'
                    }`}
                  >
                    {paragraph}
                  </p>
                ))}
              </div>
            </CardContent>
          </Card>
        );
      })}

      {/* Footer */}
      <div className="text-center py-8 border-t space-y-2">
        <p className="text-xs text-muted-foreground">
          Last updated: 30 November 2026. Internal draft only; not effective or approved for
          publication.
        </p>
        <p className="text-xs text-amber-600 dark:text-amber-400 font-medium">
          Have this page reviewed by a qualified Australian solicitor before going live.
        </p>
      </div>
    </div>
  );
}
