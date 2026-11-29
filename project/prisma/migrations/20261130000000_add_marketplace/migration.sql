-- CreateTable
CREATE TABLE IF NOT EXISTS `MarketplaceVendor` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `organizationId` INTEGER NULL,
    `userId` INTEGER NULL,
    `companyName` VARCHAR(191) NOT NULL,
    `providerType` VARCHAR(191) NOT NULL DEFAULT 'FREIGHT_FORWARDER',
    `country` VARCHAR(191) NOT NULL,
    `countryCode` VARCHAR(191) NOT NULL DEFAULT '',
    `city` VARCHAR(191) NOT NULL DEFAULT '',
    `serviceModes` JSON NOT NULL,
    `regionsServed` JSON NOT NULL,
    `contactEmail` VARCHAR(191) NOT NULL,
    `contactPhone` VARCHAR(191) NULL,
    `website` VARCHAR(191) NULL,
    `description` TEXT NOT NULL,
    `verified` BOOLEAN NOT NULL DEFAULT false,
    `rating` DOUBLE NOT NULL DEFAULT 4.8,
    `completedShipments` INTEGER NOT NULL DEFAULT 0,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    INDEX `MarketplaceVendor_countryCode_idx`(`countryCode`),
    INDEX `MarketplaceVendor_providerType_idx`(`providerType`),
    INDEX `MarketplaceVendor_organizationId_idx`(`organizationId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE IF NOT EXISTS `MarketplaceInquiry` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `referenceCode` VARCHAR(191) NOT NULL,
    `customerType` VARCHAR(191) NOT NULL DEFAULT 'B2B',
    `customerName` VARCHAR(191) NOT NULL,
    `companyName` VARCHAR(191) NULL,
    `customerEmail` VARCHAR(191) NOT NULL,
    `customerPhone` VARCHAR(191) NULL,
    `customerUserId` INTEGER NULL,
    `accessToken` VARCHAR(191) NOT NULL,
    `serviceMode` VARCHAR(191) NOT NULL,
    `cargoType` VARCHAR(191) NOT NULL,
    `originCountry` VARCHAR(191) NOT NULL,
    `originCity` VARCHAR(191) NOT NULL,
    `destinationCountry` VARCHAR(191) NOT NULL,
    `destinationCity` VARCHAR(191) NOT NULL,
    `weightKg` DOUBLE NOT NULL,
    `volumeCbm` DOUBLE NULL,
    `pieces` INTEGER NOT NULL DEFAULT 1,
    `incoterm` VARCHAR(191) NOT NULL DEFAULT 'DDP',
    `targetDate` VARCHAR(191) NULL,
    `budgetMax` DOUBLE NULL,
    `currency` VARCHAR(191) NOT NULL DEFAULT 'USD',
    `notes` TEXT NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'OPEN',
    `awardedQuoteId` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `MarketplaceInquiry_referenceCode_key`(`referenceCode`),
    INDEX `MarketplaceInquiry_status_idx`(`status`),
    INDEX `MarketplaceInquiry_serviceMode_idx`(`serviceMode`),
    INDEX `MarketplaceInquiry_originCountry_destinationCountry_idx`(`originCountry`, `destinationCountry`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE IF NOT EXISTS `MarketplaceQuote` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `inquiryId` INTEGER NOT NULL,
    `vendorId` INTEGER NOT NULL,
    `price` DOUBLE NOT NULL,
    `currency` VARCHAR(191) NOT NULL DEFAULT 'USD',
    `transitDaysMin` INTEGER NOT NULL,
    `transitDaysMax` INTEGER NOT NULL,
    `validUntil` VARCHAR(191) NULL,
    `serviceIncluded` VARCHAR(191) NOT NULL,
    `customsIncluded` BOOLEAN NOT NULL DEFAULT false,
    `insuranceIncluded` BOOLEAN NOT NULL DEFAULT false,
    `notes` TEXT NOT NULL,
    `status` VARCHAR(191) NOT NULL DEFAULT 'SUBMITTED',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),

    INDEX `MarketplaceQuote_inquiryId_idx`(`inquiryId`),
    INDEX `MarketplaceQuote_vendorId_idx`(`vendorId`),
    UNIQUE INDEX `MarketplaceQuote_inquiryId_vendorId_key`(`inquiryId`, `vendorId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
