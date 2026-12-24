-- Discover (customer app): cafe posts, likes, saves, reviews, reports.
-- Purely additive: 5 new tables, their indexes and foreign keys, and CHECK constraints. No existing
-- table, column or row is changed. Safe to apply before the code that uses it is deployed.
-- See docs/DISCOVER.md.

-- CreateTable
CREATE TABLE "DiscoverPost" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "createdById" TEXT,
    "kind" TEXT NOT NULL,
    "caption" TEXT NOT NULL DEFAULT '',
    "media" JSONB NOT NULL,
    "musicTrackId" TEXT,
    "productId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PUBLISHED',
    "hiddenReason" TEXT,
    "shareCount" INTEGER NOT NULL DEFAULT 0,
    "reportCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DiscoverPost_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiscoverLike" (
    "postId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DiscoverLike_pkey" PRIMARY KEY ("postId","customerId")
);

-- CreateTable
CREATE TABLE "DiscoverSave" (
    "postId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DiscoverSave_pkey" PRIMARY KEY ("postId","customerId")
);

-- CreateTable
CREATE TABLE "DiscoverReview" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PUBLISHED',
    "reportCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DiscoverReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DiscoverReport" (
    "id" TEXT NOT NULL,
    "postId" TEXT,
    "reviewId" TEXT,
    "reporterCustomerId" TEXT,
    "reporterUserId" TEXT,
    "reason" TEXT NOT NULL,
    "details" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DiscoverReport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DiscoverPost_status_createdAt_idx" ON "DiscoverPost"("status", "createdAt");

-- CreateIndex
CREATE INDEX "DiscoverPost_tenantId_createdAt_idx" ON "DiscoverPost"("tenantId", "createdAt");

-- CreateIndex
CREATE INDEX "DiscoverPost_productId_idx" ON "DiscoverPost"("productId");

-- CreateIndex
CREATE INDEX "DiscoverLike_customerId_idx" ON "DiscoverLike"("customerId");

-- CreateIndex
CREATE INDEX "DiscoverSave_customerId_createdAt_idx" ON "DiscoverSave"("customerId", "createdAt");

-- CreateIndex
CREATE INDEX "DiscoverReview_tenantId_status_createdAt_idx" ON "DiscoverReview"("tenantId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "DiscoverReview_customerId_idx" ON "DiscoverReview"("customerId");

-- CreateIndex
CREATE UNIQUE INDEX "DiscoverReview_tenantId_customerId_key" ON "DiscoverReview"("tenantId", "customerId");

-- CreateIndex
CREATE INDEX "DiscoverReport_reviewId_idx" ON "DiscoverReport"("reviewId");

-- CreateIndex
CREATE INDEX "DiscoverReport_reporterCustomerId_idx" ON "DiscoverReport"("reporterCustomerId");

-- CreateIndex
CREATE UNIQUE INDEX "DiscoverReport_postId_reporterCustomerId_key" ON "DiscoverReport"("postId", "reporterCustomerId");

-- CreateIndex
CREATE UNIQUE INDEX "DiscoverReport_reviewId_reporterCustomerId_key" ON "DiscoverReport"("reviewId", "reporterCustomerId");

-- CreateIndex
CREATE UNIQUE INDEX "DiscoverReport_reviewId_reporterUserId_key" ON "DiscoverReport"("reviewId", "reporterUserId");

-- AddForeignKey
ALTER TABLE "DiscoverPost" ADD CONSTRAINT "DiscoverPost_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscoverPost" ADD CONSTRAINT "DiscoverPost_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscoverLike" ADD CONSTRAINT "DiscoverLike_postId_fkey" FOREIGN KEY ("postId") REFERENCES "DiscoverPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscoverLike" ADD CONSTRAINT "DiscoverLike_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "CustomerAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscoverSave" ADD CONSTRAINT "DiscoverSave_postId_fkey" FOREIGN KEY ("postId") REFERENCES "DiscoverPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscoverSave" ADD CONSTRAINT "DiscoverSave_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "CustomerAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscoverReview" ADD CONSTRAINT "DiscoverReview_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscoverReview" ADD CONSTRAINT "DiscoverReview_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "CustomerAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscoverReport" ADD CONSTRAINT "DiscoverReport_postId_fkey" FOREIGN KEY ("postId") REFERENCES "DiscoverPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscoverReport" ADD CONSTRAINT "DiscoverReport_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "DiscoverReview"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscoverReport" ADD CONSTRAINT "DiscoverReport_reporterCustomerId_fkey" FOREIGN KEY ("reporterCustomerId") REFERENCES "CustomerAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Allowed values (Prisma doesn't model CHECK constraints; the API validates the same rules).
ALTER TABLE "DiscoverPost" ADD CONSTRAINT "DiscoverPost_kind_check" CHECK ("kind" IN ('PHOTO', 'VIDEO'));
ALTER TABLE "DiscoverPost" ADD CONSTRAINT "DiscoverPost_status_check" CHECK ("status" IN ('PUBLISHED', 'HIDDEN'));
ALTER TABLE "DiscoverPost" ADD CONSTRAINT "DiscoverPost_hiddenReason_check" CHECK ("hiddenReason" IS NULL OR "hiddenReason" IN ('OWNER', 'REPORTS'));
ALTER TABLE "DiscoverPost" ADD CONSTRAINT "DiscoverPost_caption_length_check" CHECK (char_length("caption") <= 2200);
ALTER TABLE "DiscoverPost" ADD CONSTRAINT "DiscoverPost_counts_check" CHECK ("shareCount" >= 0 AND "reportCount" >= 0);
ALTER TABLE "DiscoverReview" ADD CONSTRAINT "DiscoverReview_rating_check" CHECK ("rating" BETWEEN 1 AND 5);
ALTER TABLE "DiscoverReview" ADD CONSTRAINT "DiscoverReview_status_check" CHECK ("status" IN ('PUBLISHED', 'HIDDEN'));
ALTER TABLE "DiscoverReview" ADD CONSTRAINT "DiscoverReview_comment_length_check" CHECK ("comment" IS NULL OR char_length("comment") <= 1000);
ALTER TABLE "DiscoverReport" ADD CONSTRAINT "DiscoverReport_reason_check" CHECK ("reason" IN ('SPAM', 'INAPPROPRIATE', 'MISLEADING', 'OTHER'));
ALTER TABLE "DiscoverReport" ADD CONSTRAINT "DiscoverReport_one_target_check" CHECK (("postId" IS NULL) <> ("reviewId" IS NULL));
ALTER TABLE "DiscoverReport" ADD CONSTRAINT "DiscoverReport_one_reporter_check" CHECK (("reporterCustomerId" IS NULL) <> ("reporterUserId" IS NULL));
