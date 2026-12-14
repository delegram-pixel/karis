-- Manual-only channels: no OAuth tokens, so publishing must be manual.
ALTER TABLE "Channel"
  ALTER COLUMN "accessTokenSealed" DROP NOT NULL,
  ALTER COLUMN "tokenExpiresAt" DROP NOT NULL;

ALTER TYPE "ChannelStatus" ADD VALUE IF NOT EXISTS 'MANUAL';
