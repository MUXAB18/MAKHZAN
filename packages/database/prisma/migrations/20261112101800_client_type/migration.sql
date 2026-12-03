-- Session client type (hand-written). Existing refresh tokens predate the web apps, so they are
-- backfilled as MOBILE; the temporary default is then dropped so new rows must state their client.
CREATE TYPE "client_type" AS ENUM ('MOBILE', 'WEB', 'ADMIN');

ALTER TABLE "refresh_tokens" ADD COLUMN "clientType" "client_type" NOT NULL DEFAULT 'MOBILE';
ALTER TABLE "refresh_tokens" ALTER COLUMN "clientType" DROP DEFAULT;
