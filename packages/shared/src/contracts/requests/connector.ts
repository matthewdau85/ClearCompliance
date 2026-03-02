// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { z } from 'zod';
import { ConnectorTypeZod } from '../validators/connector.js';

/**
 * Request to store encrypted connector credential
 *
 * Secret will be encrypted server-side before storage
 */
export const CreateConnectorCredentialRequestSchema = z.object({
  name: z.string().min(1).max(100),
  connectorType: ConnectorTypeZod,
  secret: z.string().min(1), // Plaintext sent over HTTPS, encrypted in service
  metadata: z.record(z.string(), z.unknown()).optional().nullable(),
});
export type CreateConnectorCredentialRequest = z.infer<
  typeof CreateConnectorCredentialRequestSchema
>;
