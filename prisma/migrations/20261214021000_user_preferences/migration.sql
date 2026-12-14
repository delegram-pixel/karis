-- Notification preferences on the user record.
ALTER TABLE "User"
  ADD COLUMN "emailOnPostReady" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "emailOnPublish"   BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "emailOnFailure"   BOOLEAN NOT NULL DEFAULT true;
