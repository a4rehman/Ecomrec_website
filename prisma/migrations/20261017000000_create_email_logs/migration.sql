-- CreateTable
CREATE TABLE IF NOT EXISTS `email_logs` (
  `id` VARCHAR(191) NOT NULL,
  `orderId` VARCHAR(191) NULL,
  `customerName` VARCHAR(191) NULL,
  `recipient` VARCHAR(191) NOT NULL,
  `emailType` VARCHAR(191) NOT NULL,
  `subject` VARCHAR(191) NOT NULL,
  `status` VARCHAR(191) NOT NULL DEFAULT 'Sent',
  `provider` VARCHAR(191) NOT NULL DEFAULT 'Hostinger SMTP',
  `messageId` VARCHAR(191) NULL,
  `providerResponse` TEXT NULL,
  `errorMessage` TEXT NULL,
  `metadata` TEXT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX `email_logs_orderId_idx`(`orderId`),
  INDEX `email_logs_recipient_idx`(`recipient`),
  INDEX `email_logs_emailType_idx`(`emailType`),
  INDEX `email_logs_status_idx`(`status`),
  INDEX `email_logs_createdAt_idx`(`createdAt`),
  PRIMARY KEY (`id`)
);
