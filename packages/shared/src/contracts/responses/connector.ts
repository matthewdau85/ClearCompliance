// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { z } from 'zod';
import { CuidZod, IsoUtcZod } from '../validators/common.js';
import { ConnectorTypeZod } from '../validators/connector.js';

/**
 * Connector credential metadata (NEVER returns decrypted secret)
 */
export const ConnectorCredentialSchema = z.object({
  id: CuidZod,
  organisationId: CuidZod,
  name: z.string(),
  connectorType: ConnectorTypeZod,
  keyVersion: z.number().int(),
  lastRotatedAt: IsoUtcZod.nullable(),
  isActive: z.boolean(),
  createdAt: IsoUtcZod,
  updatedAt: IsoUtcZod,
  // NOTE: encryptedSecret NOT included (internal only)
});
export type ConnectorCredential = z.infer<typeof ConnectorCredentialSchema>;

export const ConnectorCredentialResponseSchema = z.object({
  credential: ConnectorCredentialSchema,
});
export type ConnectorCredentialResponse = z.infer<typeof ConnectorCredentialResponseSchema>;

export const ConnectorCredentialListResponseSchema = z.object({
  credentials: z.array(ConnectorCredentialSchema),
});
export type ConnectorCredentialListResponse = z.infer<typeof ConnectorCredentialListResponseSchema>;
