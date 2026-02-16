import { defineWorkspace } from 'vitest/config';

export default defineWorkspace([
  'apps/api-gateway',
  'apps/webapp',
  'packages/shared',
  'packages/plugins',
  'packages/connectors',
]);
