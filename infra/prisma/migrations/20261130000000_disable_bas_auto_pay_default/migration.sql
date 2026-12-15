-- Disable automatic BAS payment for all newly created BAS returns.
-- Existing records are also prevented from auto-paying by BasService.
ALTER TABLE "bas_returns" ALTER COLUMN "autoPayOnLodge" SET DEFAULT false;
