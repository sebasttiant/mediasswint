-- Additive only: both columns are nullable and default to NULL, which means
-- "inherit the role defaults", exactly how every existing user behaves today.
-- No row is rewritten. Reversible by dropping the two columns.

-- AlterTable
ALTER TABLE "User" ADD COLUMN "accessModules" JSONB,
ADD COLUMN "accessPermissions" JSONB;
