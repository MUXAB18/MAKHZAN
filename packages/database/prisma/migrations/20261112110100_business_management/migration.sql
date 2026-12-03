-- Phase 6: business and membership management (hand-written, data-preserving: nothing is dropped
-- or reset; renamed columns keep their data, new columns are backfilled from existing rows).

-- ── Enums ──────────────────────────────────────────────────────────────────────────────────
CREATE TYPE "business_type" AS ENUM ('BUYER', 'SUPPLIER', 'BOTH');
CREATE TYPE "membership_status" AS ENUM ('INVITED', 'ACTIVE', 'SUSPENDED');

-- ── businesses ─────────────────────────────────────────────────────────────────────────────
ALTER TABLE "businesses" ADD COLUMN "type" "business_type";
-- Existing rows derive their type from the profiles they already have (buyer-only by default).
UPDATE "businesses" b SET "type" = CASE
  WHEN EXISTS (SELECT 1 FROM "buyer_profiles" p WHERE p."businessId" = b."id")
   AND EXISTS (SELECT 1 FROM "supplier_profiles" p WHERE p."businessId" = b."id") THEN 'BOTH'::"business_type"
  WHEN EXISTS (SELECT 1 FROM "supplier_profiles" p WHERE p."businessId" = b."id") THEN 'SUPPLIER'::"business_type"
  ELSE 'BUYER'::"business_type"
END;
ALTER TABLE "businesses" ALTER COLUMN "type" SET NOT NULL;

ALTER TABLE "businesses" ALTER COLUMN "status" SET DEFAULT 'NOT_SUBMITTED';
ALTER TABLE "businesses" ADD COLUMN "submittedAt" TIMESTAMPTZ(3);
ALTER TABLE "businesses" ADD COLUMN "rejectionReason" TEXT;

-- verifiedAt/verifiedById also record rejections and suspensions now, so they become reviewedAt/reviewedById.
ALTER TABLE "businesses" RENAME COLUMN "verifiedAt" TO "reviewedAt";
ALTER TABLE "businesses" RENAME COLUMN "verifiedById" TO "reviewedById";
ALTER TABLE "businesses" RENAME CONSTRAINT "businesses_verifiedById_fkey" TO "businesses_reviewedById_fkey";

CREATE INDEX "businesses_type_status_idx" ON "businesses"("type", "status");

-- A company name is unique per country (case-insensitive) among live businesses. Prisma cannot
-- express expression/partial indexes, so it lives here (like the CHECK constraints below).
CREATE UNIQUE INDEX "businesses_country_legal_name_live_key"
  ON "businesses" ("country", lower("legalName")) WHERE "deletedAt" IS NULL;

ALTER TABLE "businesses" ADD CONSTRAINT "businesses_rejection_reason_chk"
  CHECK ("status" NOT IN ('REJECTED', 'SUSPENDED') OR "rejectionReason" IS NOT NULL);

-- ── business_members ───────────────────────────────────────────────────────────────────────
ALTER TABLE "business_members" ADD COLUMN "status" "membership_status" NOT NULL DEFAULT 'ACTIVE';
ALTER TABLE "business_members" ADD COLUMN "invitedById" UUID;
ALTER TABLE "business_members" ADD COLUMN "joinedAt" TIMESTAMPTZ(3);
UPDATE "business_members" SET "joinedAt" = "createdAt";

ALTER TABLE "business_members" ADD CONSTRAINT "business_members_invitedById_fkey"
  FOREIGN KEY ("invitedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

DROP INDEX "business_members_userId_idx";
CREATE INDEX "business_members_userId_status_idx" ON "business_members"("userId", "status");
CREATE INDEX "business_members_businessId_status_idx" ON "business_members"("businessId", "status");
CREATE INDEX "business_members_invitedById_idx" ON "business_members"("invitedById");

-- ── buyer_profiles ─────────────────────────────────────────────────────────────────────────
ALTER TABLE "buyer_profiles" RENAME COLUMN "targetMarkets" TO "destinationCountries";
ALTER TABLE "buyer_profiles" ADD COLUMN "preferredCommodities" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "buyer_profiles" ADD COLUMN "monthlyPurchaseVolume" DECIMAL(14,2);
ALTER TABLE "buyer_profiles" ADD COLUMN "purchaseRequirements" TEXT;
ALTER TABLE "buyer_profiles" ADD CONSTRAINT "buyer_profiles_monthly_volume_nonneg_chk"
  CHECK ("monthlyPurchaseVolume" IS NULL OR "monthlyPurchaseVolume" >= 0);

-- ── supplier_profiles ──────────────────────────────────────────────────────────────────────
ALTER TABLE "supplier_profiles" RENAME COLUMN "exportMarkets" TO "operatingMarkets";
ALTER TABLE "supplier_profiles" ADD COLUMN "exportExperienceYears" INTEGER;
ALTER TABLE "supplier_profiles" ADD COLUMN "availableCommodities" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "supplier_profiles" ADD COLUMN "monthlySupplyCapacity" DECIMAL(14,2);
ALTER TABLE "supplier_profiles" ADD COLUMN "certifications" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "supplier_profiles" ADD CONSTRAINT "supplier_profiles_monthly_capacity_nonneg_chk"
  CHECK ("monthlySupplyCapacity" IS NULL OR "monthlySupplyCapacity" >= 0);
ALTER TABLE "supplier_profiles" ADD CONSTRAINT "supplier_profiles_experience_range_chk"
  CHECK ("exportExperienceYears" IS NULL OR "exportExperienceYears" BETWEEN 0 AND 100);

-- ── audit_logs ─────────────────────────────────────────────────────────────────────────────
ALTER TABLE "audit_logs" ADD COLUMN "businessId" UUID;
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_businessId_fkey"
  FOREIGN KEY ("businessId") REFERENCES "businesses"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "audit_logs_businessId_createdAt_idx" ON "audit_logs"("businessId", "createdAt");
