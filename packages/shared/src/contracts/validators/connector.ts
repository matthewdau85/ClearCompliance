import { z } from 'zod';

export const ConnectorTypeZod = z.enum([
  'BANK_FEED',
  'ACCOUNTING_SOFTWARE',
  'PAYROLL_SYSTEM',
  'ATO_PORTAL',
  'PAYMENT_GATEWAY',
]);
export type ConnectorType = z.infer<typeof ConnectorTypeZod>;
