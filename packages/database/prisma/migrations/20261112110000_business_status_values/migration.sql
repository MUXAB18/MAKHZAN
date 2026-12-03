-- Verification workflow states (hand-written, data-preserving).
-- PENDING_VERIFICATION is renamed in place (existing rows keep their meaning) and two new states are
-- added. New enum values cannot be used in the transaction that adds them, so the next migration
-- (which sets the new default) is a separate file.
ALTER TYPE "business_status" RENAME VALUE 'PENDING_VERIFICATION' TO 'PENDING_REVIEW';
ALTER TYPE "business_status" ADD VALUE 'NOT_SUBMITTED' BEFORE 'PENDING_REVIEW';
ALTER TYPE "business_status" ADD VALUE 'UNDER_REVIEW' AFTER 'PENDING_REVIEW';
