BEGIN;

CREATE TYPE "BillingStatus" AS ENUM ('UNPAID', 'PAID');

ALTER TABLE "Billing"
    ADD COLUMN "status" "BillingStatus" NOT NULL DEFAULT 'UNPAID';

COMMIT;
