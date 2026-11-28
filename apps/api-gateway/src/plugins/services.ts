// Copyright (c) 2024-2026 ClearCompliance Pty Ltd. All rights reserved.
// Proprietary and confidential. Unauthorized copying is prohibited.

/**
 * Services Plugin
 *
 * Registers frequently-used services as Fastify-scoped singletons.
 * Services are instantiated once on app boot and reused across requests,
 * eliminating per-request allocation overhead.
 *
 * Services that require request-scoped state (e.g. StpService with
 * organisationId) must continue to be instantiated per-request in routes.
 */

import fp from 'fastify-plugin';
import type { FastifyPluginAsync } from 'fastify';

import { AccountService } from '../services/accountService.js';
import { AgentClientService } from '../services/agentClientService.js';
import { AiService } from '../services/aiService.js';
import { AllocationService } from '../services/allocationService.js';
import { AtoMonitorService } from '../services/atoMonitorService.js';
import { AuditLogService } from '../services/auditLogService.js';
import { BasService } from '../services/basService.js';
import { BasWorkingPaperService } from '../services/basWorkingPaperService.js';
import { BasLabelConfigService } from '../services/basLabelConfigService.js';
import { BasWorkflowService } from '../services/basWorkflowService.js';
import { ClearLearnService } from '../services/clearLearnService.js';
import { ConnectorCredentialService } from '../services/connectorCredentialService.js';
import { ConnectorIntegrationService } from '../services/connectorIntegrationService.js';
import { EvidenceService } from '../services/evidenceService.js';
import { LedgerService } from '../services/ledgerService.js';
import { PayToService } from '../services/paytoService.js';
import { ReconciliationService } from '../services/reconciliationService.js';
import { RefundVerificationService } from '../services/refundVerificationService.js';
import { RegulatorTokenService } from '../services/regulatorTokenService.js';

export interface ServiceRegistry {
  account: AccountService;
  agentClient: AgentClientService;
  ai: AiService;
  allocation: AllocationService;
  atoMonitor: AtoMonitorService;
  auditLog: AuditLogService;
  bas: BasService;
  basWorkingPaper: BasWorkingPaperService;
  basLabels: BasLabelConfigService;
  basWorkflow: BasWorkflowService;
  clearLearn: ClearLearnService;
  connectorCredential: ConnectorCredentialService;
  connectorIntegration: ConnectorIntegrationService;
  evidence: EvidenceService;
  ledger: LedgerService;
  payTo: PayToService;
  reconciliation: ReconciliationService;
  refundVerification: RefundVerificationService;
  regulatorToken: RegulatorTokenService;
}

declare module 'fastify' {
  interface FastifyInstance {
    services: ServiceRegistry;
  }
}

const servicesPlugin: FastifyPluginAsync = async (fastify) => {
  const prisma = fastify.prisma;

  fastify.decorate('services', {
    account: new AccountService(prisma),
    agentClient: new AgentClientService(prisma),
    ai: new AiService(prisma),
    allocation: new AllocationService(prisma),
    atoMonitor: new AtoMonitorService(prisma),
    auditLog: new AuditLogService(prisma),
    bas: new BasService(prisma),
    basWorkingPaper: new BasWorkingPaperService(prisma),
    basLabels: new BasLabelConfigService(),
    basWorkflow: new BasWorkflowService(prisma),
    clearLearn: new ClearLearnService(prisma),
    connectorCredential: new ConnectorCredentialService(prisma),
    connectorIntegration: new ConnectorIntegrationService(prisma),
    evidence: new EvidenceService(prisma),
    ledger: new LedgerService(prisma),
    payTo: new PayToService(prisma),
    reconciliation: new ReconciliationService(prisma),
    refundVerification: new RefundVerificationService(prisma),
    regulatorToken: new RegulatorTokenService(prisma),
  });
};

export default fp(servicesPlugin, { name: 'services', dependencies: ['prisma'] });
