-- Add FTC_PERIODIC and MEDICARE_LEVY to ObligationType enum
--
-- Extends obligation tracking to cover all 9 tax types in the platform:
-- PAYGW, GST, SUPER, FBT, PAYGI, WET, LCT + new: FTC, MEDICARE
--
-- FTC (Fuel Tax Credits) is claimed periodically via BAS.
-- Medicare Levy is calculated per employee per pay period.

ALTER TYPE "ObligationType" ADD VALUE IF NOT EXISTS 'FTC_PERIODIC';
ALTER TYPE "ObligationType" ADD VALUE IF NOT EXISTS 'MEDICARE_LEVY';
