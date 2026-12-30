-- Add UPS origin (pickup) and destination (delivery) surcharge columns to RemoteArea
ALTER TABLE `RemoteArea`
  ADD COLUMN `originSurcharge` VARCHAR(191) NULL,
  ADD COLUMN `destinationSurcharge` VARCHAR(191) NULL;
