// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { z } from 'zod';

export const ConnectorTypeZod = z.enum([
  'BANK_FEED',
  'ACCOUNTING_SOFTWARE',
  'PAYROLL_SYSTEM',
  'ATO_PORTAL',
  'PAYMENT_GATEWAY',
]);
export type ConnectorType = z.infer<typeof ConnectorTypeZod>;
