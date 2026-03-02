// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

import { defineWorkspace } from 'vitest/config';

export default defineWorkspace([
  'apps/api-gateway',
  'apps/webapp',
  'packages/shared',
  'packages/plugins',
  'packages/connectors',
]);
