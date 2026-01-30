import { z } from 'zod';

export const ConnectorTypeZod = z.enum(['BANK', 'PAYROLL', 'POS', 'INVOICE']);
export type ConnectorType = z.infer<typeof ConnectorTypeZod>;
