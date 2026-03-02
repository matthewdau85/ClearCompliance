// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect } from 'vitest';
import { render, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  ComplianceAlert,
  ComplianceAlertList,
  type ComplianceAlertProps,
  type AlertSeverity,
} from './ComplianceAlert';

const baseAlert: ComplianceAlertProps = {
  rule: {
    id: 'TAX-001',
    name: 'PAYGW Under-Allocation',
    description: 'Tax withholding is below the required threshold.',
  },
  severity: 'warning',
  evidence: [
    {
      label: 'PAYGW Account Balance',
      expected: '$10,000.00',
      actual: '$8,000.00',
      variance: '-$2,000.00',
      threshold: '1%',
    },
  ],
  remediation: 'Allocate additional funds to the PAYGW holding account.',
};

describe('ComplianceAlert', () => {
  it('should render rule name and severity', () => {
    const { container } = render(<ComplianceAlert {...baseAlert} />);

    const view = within(container);
    expect(view.getByText('PAYGW Under-Allocation')).toBeInTheDocument();
    expect(view.getByText('TAX-001')).toBeInTheDocument();
  });

  it.each<AlertSeverity>(['info', 'warning', 'error', 'critical'])(
    'should render for severity level "%s"',
    (severity) => {
      const { container } = render(
        <ComplianceAlert
          {...baseAlert}
          severity={severity}
          rule={{ id: `RULE-${severity}`, name: `Alert ${severity}` }}
        />,
      );

      const view = within(container);
      expect(view.getByText(`Alert ${severity}`)).toBeInTheDocument();
    },
  );

  it('should expand to show evidence on click', async () => {
    const user = userEvent.setup();
    const { container } = render(<ComplianceAlert {...baseAlert} />);

    const view = within(container);

    // Evidence heading should not be visible before expanding
    expect(view.queryByText('Evidence')).not.toBeInTheDocument();

    // Click the expand/collapse toggle button
    const expandButton = view.getByRole('button');
    await user.click(expandButton);

    expect(view.getByText('Evidence')).toBeInTheDocument();
    expect(view.getByText('PAYGW Account Balance')).toBeInTheDocument();
    expect(view.getByText('Required Remediation')).toBeInTheDocument();
  });
});

describe('ComplianceAlertList', () => {
  it('should show "No compliance alerts" for empty list', () => {
    const { container } = render(<ComplianceAlertList alerts={[]} />);

    const view = within(container);
    expect(view.getByText('No compliance alerts')).toBeInTheDocument();
  });
});
