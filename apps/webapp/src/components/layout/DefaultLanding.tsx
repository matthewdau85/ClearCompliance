// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Default landing redirect for `/`.
 *
 * AGENT/OWNER land on the BAS Workflow (the real product); everyone else
 * lands on the Dashboard (the SME overview). See lib/defaultLanding.ts
 * for the WHY.
 *
 * @module @clearcompliance/webapp
 */

import { Navigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { resolveDefaultLanding } from '@/lib/defaultLanding';

export function DefaultLanding() {
  const { user } = useAuth();
  return <Navigate to={resolveDefaultLanding(user.role)} replace />;
}
