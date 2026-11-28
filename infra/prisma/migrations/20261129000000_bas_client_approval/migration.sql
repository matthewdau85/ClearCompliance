-- Client approval before BAS lodgement.
-- Adds PENDING_APPROVAL / APPROVED to BasReturnStatus and a BasApproval
-- audit table recording every request/approve/reject decision.
-- Existing rows are unaffected (all start DRAFT; no backfill needed).

-- AlterEnum
ALTER TYPE "BasReturnStatus" ADD VALUE 'PENDING_APPROVAL';
ALTER TYPE "BasReturnStatus" ADD VALUE 'APPROVED';

-- CreateEnum
CREATE TYPE "BasApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "bas_approvals" (
    "id" "text" NOT NULL,
    "organisationId" "text" NOT NULL,
    "basReturnId" "text" NOT NULL,
    "status" "BasApprovalStatus" NOT NULL DEFAULT 'PENDING',
    "requestedByUserId" "text" NOT NULL,
    "requestedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedByUserId" "text",
    "decidedAt" TIMESTAMPTZ(6),
    "note" "text",
    "reason" "text",
    "selfApproved" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "bas_approvals_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "bas_approvals_basReturnId_idx" ON "bas_approvals"("basReturnId");
CREATE INDEX "bas_approvals_organisationId_idx" ON "bas_approvals"("organisationId");

-- AddForeignKey
ALTER TABLE "bas_approvals" ADD CONSTRAINT "bas_approvals_basReturnId_fkey" FOREIGN KEY ("basReturnId") REFERENCES "bas_returns"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "bas_approvals" ADD CONSTRAINT "bas_approvals_organisationId_fkey" FOREIGN KEY ("organisationId") REFERENCES "organisations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
