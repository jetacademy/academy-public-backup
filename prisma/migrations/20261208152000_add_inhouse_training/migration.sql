-- AlterTable: kolom khusus batch In-House Training (privat perusahaan, hanya dikelola admin)
ALTER TABLE `programbatch`
  ADD COLUMN `inhouseCompany` VARCHAR(191) NULL,
  ADD COLUMN `inhousePicName` VARCHAR(191) NULL,
  ADD COLUMN `inhousePicEmail` VARCHAR(191) NULL,
  ADD COLUMN `inhousePicWa` VARCHAR(191) NULL,
  ADD COLUMN `inhouseQuota` INTEGER NULL,
  ADD COLUMN `inhouseInviteToken` VARCHAR(191) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `programbatch_inhouseInviteToken_key` ON `programbatch`(`inhouseInviteToken`);

-- CreateTable: Invoice corporate untuk batch In-House Training (diterbitkan admin via Xendit)
CREATE TABLE `inhouseinvoice` (
  `id` VARCHAR(191) NOT NULL,
  `invoiceNumber` VARCHAR(191) NOT NULL,
  `batchId` VARCHAR(191) NOT NULL,
  `companyName` VARCHAR(191) NOT NULL,
  `companyAddress` TEXT NULL,
  `picName` VARCHAR(191) NOT NULL,
  `picEmail` VARCHAR(191) NOT NULL,
  `picWa` VARCHAR(191) NULL,
  `participantCount` INTEGER NOT NULL,
  `pricingMode` VARCHAR(191) NOT NULL DEFAULT 'PACKAGE',
  `pricePerPerson` INTEGER NULL,
  `subtotal` INTEGER NOT NULL,
  `discount` INTEGER NOT NULL DEFAULT 0,
  `taxPercent` INTEGER NOT NULL DEFAULT 0,
  `taxAmount` INTEGER NOT NULL DEFAULT 0,
  `totalAmount` INTEGER NOT NULL,
  `poNumber` VARCHAR(191) NULL,
  `notes` TEXT NULL,
  `dueDate` DATETIME(3) NOT NULL,
  `xenditInvoiceId` VARCHAR(191) NULL,
  `invoiceUrl` TEXT NULL,
  `status` ENUM('PENDING', 'PAID', 'EXPIRED', 'FAILED', 'REFUNDED') NOT NULL DEFAULT 'PENDING',
  `paidAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,

  UNIQUE INDEX `inhouseinvoice_invoiceNumber_key`(`invoiceNumber`),
  UNIQUE INDEX `inhouseinvoice_xenditInvoiceId_key`(`xenditInvoiceId`),
  INDEX `inhouseinvoice_batchId_idx`(`batchId`),
  INDEX `inhouseinvoice_status_idx`(`status`),
  INDEX `inhouseinvoice_createdAt_idx`(`createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `inhouseinvoice`
  ADD CONSTRAINT `inhouseinvoice_batchId_fkey`
  FOREIGN KEY (`batchId`) REFERENCES `programbatch`(`id`)
  ON DELETE CASCADE ON UPDATE CASCADE;

