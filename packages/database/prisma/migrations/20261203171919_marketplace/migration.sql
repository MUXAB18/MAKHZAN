-- CreateEnum
CREATE TYPE "product_category" AS ENUM ('RICE', 'FRUIT', 'SPICES', 'CITRUS', 'OTHER');

-- CreateEnum
CREATE TYPE "incoterm" AS ENUM ('FOB', 'CFR', 'CIF');

-- CreateEnum
CREATE TYPE "quotation_status" AS ENUM ('REQUESTED', 'QUOTED', 'ACCEPTED', 'DECLINED', 'CANCELLED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "order_status" AS ENUM ('PREPARING', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "notification_kind" AS ENUM ('QUOTE', 'ORDER', 'MESSAGE', 'SYSTEM');

-- CreateTable
CREATE TABLE "products" (
    "id" UUID NOT NULL,
    "supplierBusinessId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "category" "product_category" NOT NULL,
    "description" TEXT,
    "origin" TEXT,
    "packaging" TEXT,
    "priceFrom" DECIMAL(18,2) NOT NULL,
    "priceTo" DECIMAL(18,2) NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'USD',
    "moq" DECIMAL(14,2) NOT NULL,
    "leadTimeMinDays" INTEGER NOT NULL,
    "leadTimeMaxDays" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "deletedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quotations" (
    "id" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "buyerBusinessId" UUID NOT NULL,
    "supplierBusinessId" UUID NOT NULL,
    "requestedById" UUID NOT NULL,
    "quantity" DECIMAL(14,2) NOT NULL,
    "incoterm" "incoterm" NOT NULL,
    "destinationPort" TEXT NOT NULL,
    "neededBy" DATE NOT NULL,
    "wantsSample" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "status" "quotation_status" NOT NULL DEFAULT 'REQUESTED',
    "unitPrice" DECIMAL(18,2),
    "totalPrice" DECIMAL(18,2),
    "currency" CHAR(3) NOT NULL DEFAULT 'USD',
    "validUntil" TIMESTAMPTZ(3),
    "supplierNote" TEXT,
    "respondedAt" TIMESTAMPTZ(3),
    "respondedById" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "quotations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" UUID NOT NULL,
    "orderNumber" SERIAL NOT NULL,
    "quotationId" UUID NOT NULL,
    "productId" UUID NOT NULL,
    "buyerBusinessId" UUID NOT NULL,
    "supplierBusinessId" UUID NOT NULL,
    "quantity" DECIMAL(14,2) NOT NULL,
    "unitPrice" DECIMAL(18,2) NOT NULL,
    "totalPrice" DECIMAL(18,2) NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "incoterm" "incoterm" NOT NULL,
    "destinationPort" TEXT NOT NULL,
    "status" "order_status" NOT NULL DEFAULT 'PREPARING',
    "eta" DATE NOT NULL,
    "shippedAt" TIMESTAMPTZ(3),
    "deliveredAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversations" (
    "id" UUID NOT NULL,
    "buyerBusinessId" UUID NOT NULL,
    "supplierBusinessId" UUID NOT NULL,
    "lastMessageAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "messages" (
    "id" UUID NOT NULL,
    "conversationId" UUID NOT NULL,
    "senderId" UUID NOT NULL,
    "senderBusinessId" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "readAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "kind" "notification_kind" NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "href" TEXT,
    "readAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "products_supplierBusinessId_isActive_idx" ON "products"("supplierBusinessId", "isActive");

-- CreateIndex
CREATE INDEX "products_category_isActive_idx" ON "products"("category", "isActive");

-- CreateIndex
CREATE INDEX "products_name_idx" ON "products"("name");

-- CreateIndex
CREATE INDEX "products_deletedAt_idx" ON "products"("deletedAt");

-- CreateIndex
CREATE INDEX "quotations_buyerBusinessId_status_createdAt_idx" ON "quotations"("buyerBusinessId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "quotations_supplierBusinessId_status_createdAt_idx" ON "quotations"("supplierBusinessId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "quotations_productId_idx" ON "quotations"("productId");

-- CreateIndex
CREATE INDEX "quotations_requestedById_idx" ON "quotations"("requestedById");

-- CreateIndex
CREATE INDEX "quotations_respondedById_idx" ON "quotations"("respondedById");

-- CreateIndex
CREATE UNIQUE INDEX "orders_orderNumber_key" ON "orders"("orderNumber");

-- CreateIndex
CREATE UNIQUE INDEX "orders_quotationId_key" ON "orders"("quotationId");

-- CreateIndex
CREATE INDEX "orders_buyerBusinessId_status_createdAt_idx" ON "orders"("buyerBusinessId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "orders_supplierBusinessId_status_createdAt_idx" ON "orders"("supplierBusinessId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "orders_productId_idx" ON "orders"("productId");

-- CreateIndex
CREATE INDEX "conversations_supplierBusinessId_lastMessageAt_idx" ON "conversations"("supplierBusinessId", "lastMessageAt");

-- CreateIndex
CREATE INDEX "conversations_buyerBusinessId_lastMessageAt_idx" ON "conversations"("buyerBusinessId", "lastMessageAt");

-- CreateIndex
CREATE UNIQUE INDEX "conversations_buyerBusinessId_supplierBusinessId_key" ON "conversations"("buyerBusinessId", "supplierBusinessId");

-- CreateIndex
CREATE INDEX "messages_conversationId_createdAt_idx" ON "messages"("conversationId", "createdAt");

-- CreateIndex
CREATE INDEX "messages_senderId_idx" ON "messages"("senderId");

-- CreateIndex
CREATE INDEX "messages_senderBusinessId_idx" ON "messages"("senderBusinessId");

-- CreateIndex
CREATE INDEX "notifications_userId_readAt_createdAt_idx" ON "notifications"("userId", "readAt", "createdAt");

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_supplierBusinessId_fkey" FOREIGN KEY ("supplierBusinessId") REFERENCES "businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotations" ADD CONSTRAINT "quotations_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotations" ADD CONSTRAINT "quotations_buyerBusinessId_fkey" FOREIGN KEY ("buyerBusinessId") REFERENCES "businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotations" ADD CONSTRAINT "quotations_supplierBusinessId_fkey" FOREIGN KEY ("supplierBusinessId") REFERENCES "businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotations" ADD CONSTRAINT "quotations_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotations" ADD CONSTRAINT "quotations_respondedById_fkey" FOREIGN KEY ("respondedById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "quotations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_buyerBusinessId_fkey" FOREIGN KEY ("buyerBusinessId") REFERENCES "businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_supplierBusinessId_fkey" FOREIGN KEY ("supplierBusinessId") REFERENCES "businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_buyerBusinessId_fkey" FOREIGN KEY ("buyerBusinessId") REFERENCES "businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_supplierBusinessId_fkey" FOREIGN KEY ("supplierBusinessId") REFERENCES "businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "messages" ADD CONSTRAINT "messages_senderBusinessId_fkey" FOREIGN KEY ("senderBusinessId") REFERENCES "businesses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ── CHECK constraints (Prisma cannot express these) ───────────────────────────────────────────
ALTER TABLE "products" ADD CONSTRAINT "products_price_range_check" CHECK ("priceFrom" > 0 AND "priceTo" >= "priceFrom");
ALTER TABLE "products" ADD CONSTRAINT "products_moq_check" CHECK ("moq" > 0);
ALTER TABLE "products" ADD CONSTRAINT "products_lead_time_check" CHECK ("leadTimeMinDays" >= 0 AND "leadTimeMaxDays" >= "leadTimeMinDays");
ALTER TABLE "quotations" ADD CONSTRAINT "quotations_quantity_check" CHECK ("quantity" > 0);
ALTER TABLE "quotations" ADD CONSTRAINT "quotations_price_check" CHECK (("unitPrice" IS NULL OR "unitPrice" > 0) AND ("totalPrice" IS NULL OR "totalPrice" > 0));
-- A quotation that has been priced (QUOTED/ACCEPTED) must carry its price and expiry.
ALTER TABLE "quotations" ADD CONSTRAINT "quotations_priced_check" CHECK ("status" NOT IN ('QUOTED', 'ACCEPTED') OR ("unitPrice" IS NOT NULL AND "totalPrice" IS NOT NULL AND "validUntil" IS NOT NULL));
ALTER TABLE "orders" ADD CONSTRAINT "orders_amounts_check" CHECK ("quantity" > 0 AND "unitPrice" > 0 AND "totalPrice" > 0);
ALTER TABLE "messages" ADD CONSTRAINT "messages_body_check" CHECK (length(btrim("body")) > 0);
-- One conversation per pair means a business cannot talk to itself.
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_distinct_check" CHECK ("buyerBusinessId" <> "supplierBusinessId");
