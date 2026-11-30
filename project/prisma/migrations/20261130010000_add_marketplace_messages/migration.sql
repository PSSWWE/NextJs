-- CreateTable
CREATE TABLE IF NOT EXISTS `MarketplaceMessage` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `inquiryId` INTEGER NOT NULL,
    `senderType` VARCHAR(191) NOT NULL DEFAULT 'VENDOR',
    `senderName` VARCHAR(191) NOT NULL,
    `vendorId` INTEGER NULL,
    `message` TEXT NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `MarketplaceMessage_inquiryId_createdAt_idx`(`inquiryId`, `createdAt`),
    INDEX `MarketplaceMessage_vendorId_idx`(`vendorId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
