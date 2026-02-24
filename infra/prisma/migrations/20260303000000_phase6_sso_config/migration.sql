-- Phase 6: Add SSO/SAML/OIDC configuration to organisations
-- Stores provider settings, attribute mapping, and JIT provisioning config as JSON

ALTER TABLE "organisations" ADD COLUMN "ssoConfig" JSONB;
