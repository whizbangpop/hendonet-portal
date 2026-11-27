-- Update My Details: a built-in form whose approved submissions are written
-- back to authentik.

-- AlterTable
ALTER TABLE "Form" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'custom';

-- AlterTable
ALTER TABLE "Submission" ADD COLUMN "previousData" TEXT;
ALTER TABLE "Submission" ADD COLUMN "syncedAt" DATETIME;
ALTER TABLE "Submission" ADD COLUMN "syncError" TEXT;

-- The built-in form. Its fields are worked out at run time from authentik
-- and PROFILE_ATTRIBUTES, so "fields" stays empty. Each request opens a
-- help desk ticket so the person can follow it under My Tickets.
INSERT OR IGNORE INTO "Form" ("id", "kind", "title", "description", "fields", "published", "createdBy", "createdAt", "updatedAt", "ticketEnabled", "ticketPriority", "ticketCategory") VALUES
('system-profile-update', 'profile', 'Update My Details', 'Request a change to the name, email address or other details held on your myHearth account.', '[]', true, 'system-seed', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, true, 'normal', 'Account');
