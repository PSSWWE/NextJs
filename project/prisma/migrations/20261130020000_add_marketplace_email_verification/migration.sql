-- Add email verification fields to MarketplaceVendor and MarketplaceInquiry
ALTER TABLE `MarketplaceVendor`
  ADD COLUMN `emailVerified` BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN `emailVerificationCode` VARCHAR(191) NULL,
  ADD COLUMN `emailVerificationToken` VARCHAR(191) NULL,
  ADD COLUMN `emailVerificationExpires` DATETIME(3) NULL;

ALTER TABLE `MarketplaceInquiry`
  ADD COLUMN `emailVerified` BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN `emailVerificationCode` VARCHAR(191) NULL,
  ADD COLUMN `emailVerificationToken` VARCHAR(191) NULL,
  ADD COLUMN `emailVerificationExpires` DATETIME(3) NULL;
