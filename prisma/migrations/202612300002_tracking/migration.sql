-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "customerDeadline" TEXT,
ADD COLUMN     "email" TEXT,
ADD COLUMN     "resumeStage" TEXT,
ADD COLUMN     "slaDue" TEXT;

-- AlterTable
ALTER TABLE "StatusEvent" ADD COLUMN     "command" TEXT,
ADD COLUMN     "reason" TEXT,
ADD COLUMN     "revision" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "StatusEvent_orderId_revision_key" ON "StatusEvent"("orderId", "revision");

