// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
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
      'ClearCompliance Pty Ltd (ABN XX XXX XXX XXX) is not a registered tax agent, BAS agent, financial adviser, or legal practitioner within the meaning of the Tax Agent Services Act 2009 (Cth), the Corporations Act 2001 (Cth), or the Legal Profession Uniform Law.',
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
      'To the maximum extent permitted by law, ClearCompliance Pty Ltd, its directors, officers, employees, and agents:',
      '- Exclude all warranties, representations, and guarantees (whether express, implied, or statutory) in relation to this software, including any warranty of merchantability, fitness for a particular purpose, or non-infringement',
      '- Are not liable for any direct, indirect, incidental, special, consequential, or punitive damages arising from your use of or inability to use this software',
      '- Are not liable for any penalties, interest charges (including the General Interest Charge), shortfalls, or other losses imposed by the ATO or any other authority',
      '- Are not liable for any loss of data, business interruption, or loss of profits',
      'This software is provided on an "as is" and "as available" basis. Nothing in these terms excludes or limits liability that cannot lawfully be excluded under the Australian Consumer Law (Schedule 2 of the Competition and Consumer Act 2010 (Cth)).',
    ],
  },
  {
    icon: FileCheck,
    title: 'No Lodgment or Payment Guarantee',
    content: [
      'This software does not lodge documents with the ATO on your behalf unless you have explicitly configured and authorised ATO integration via Standard Business Reporting (SBR) or another approved channel.',
      'Even where ATO integration is configured, you must independently confirm that lodgments have been received and accepted by the ATO, and that payments have been processed and credited to your ATO account.',
      'We accept no responsibility for failed lodgments, rejected submissions, delayed payments, or any consequences thereof.',
    ],
  },
  {
    icon: Lock,
    title: 'Privacy',
    content: [
      '[PLACEHOLDER — This section should be replaced with a full Privacy Policy compliant with the Privacy Act 1988 (Cth) and the Australian Privacy Principles (APPs).]',
      'Topics to cover: collection, use, and disclosure of personal information; data storage and security; cross-border data transfer; access and correction rights; complaint handling; cookie policy.',
      'Your privacy policy should be reviewed by a privacy law specialist and may need to be a separate document.',
    ],
  },
  {
    icon: FileText,
    title: 'Terms of Use',
    content: [
      '[PLACEHOLDER — This section should be replaced with comprehensive Terms of Use / Terms of Service drafted by a solicitor.]',
      'Topics to cover: licence grant and restrictions; acceptable use policy; intellectual property; user accounts and security; subscription and payment terms; termination and suspension; dispute resolution; governing law (laws of [State/Territory], Australia); jurisdiction.',
    ],
  },
  {
    icon: Mail,
    title: 'Contact',
    content: [
      '[PLACEHOLDER — Insert your business contact details]',
      'ClearCompliance Pty Ltd',
      'ABN: XX XXX XXX XXX',
      'Email: legal@clearcompliance.com.au',
      'Address: [Registered office address]',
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
                Placeholder Document — Legal Review Required
              </p>
              <p className="text-sm text-amber-700 dark:text-amber-400 mt-1">
                This page contains placeholder legal text that must be reviewed, customised, and
                approved by a qualified Australian solicitor before this software is used in
                production or made available to customers. Do not rely on this text as legal
                protection without professional legal review.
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
                      paragraph.startsWith('[PLACEHOLDER')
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
          Last updated: February 2026. This document is a template only.
        </p>
        <p className="text-xs text-amber-600 dark:text-amber-400 font-medium">
          Have this page reviewed by a qualified Australian solicitor before going live.
        </p>
      </div>
    </div>
  );
}
