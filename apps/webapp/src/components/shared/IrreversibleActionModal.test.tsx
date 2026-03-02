// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IrreversibleActionModal } from './IrreversibleActionModal';
import type { ActionScope } from './IrreversibleActionModal';

afterEach(cleanup);

const defaultScope: ActionScope = {
  periodLabel: 'Q1 2026',
  entriesCount: 42,
  accountsCount: 5,
};

function buildProps(overrides = {}) {
  return {
    isOpen: true,
    onClose: vi.fn(),
    title: 'Lock Period',
    scope: defaultScope,
    warningMessage: 'This action cannot be undone.',
    confirmLabel: 'Confirm Lock',
    onConfirm: vi.fn(async () => {}),
    ...overrides,
  };
}

describe('IrreversibleActionModal', () => {
  it('should not render when isOpen is false', () => {
    render(<IrreversibleActionModal {...buildProps({ isOpen: false })} />);

    expect(screen.queryByText('Lock Period')).not.toBeInTheDocument();
  });

  it('should render title and warning message when open', () => {
    render(<IrreversibleActionModal {...buildProps()} />);

    expect(screen.getByText('Lock Period')).toBeInTheDocument();
    expect(screen.getByText('This action cannot be undone.')).toBeInTheDocument();
  });

  it('should show scope information (period label, entries count)', () => {
    render(<IrreversibleActionModal {...buildProps()} />);

    expect(screen.getByText('Q1 2026')).toBeInTheDocument();
    expect(screen.getByText('42')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();
  });

  it('should disable confirm button when checkbox required but not checked', () => {
    render(<IrreversibleActionModal {...buildProps({ requireCheckbox: true })} />);

    const confirmButton = screen.getByRole('button', { name: 'Confirm Lock' });
    expect(confirmButton).toBeDisabled();
  });

  it('should call onConfirm when clicking confirm button', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn(async () => {});

    render(<IrreversibleActionModal {...buildProps({ onConfirm })} />);

    const confirmButton = screen.getByRole('button', { name: 'Confirm Lock' });
    await user.click(confirmButton);

    expect(onConfirm).toHaveBeenCalledOnce();
  });
});
