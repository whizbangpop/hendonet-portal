-- HendoNET portal defaults.
-- Only touches the rows the first migration seeded, and only if nobody has
-- edited them since (createdBy is still 'system-seed').

-- "Your tickets" and "Forms" are tabs on the menu bar now.
DELETE FROM "HomeLink" WHERE "id" IN ('seed-tickets', 'seed-forms') AND "createdBy" = 'system-seed';

UPDATE "HomeLink"
SET "name" = 'myHearth Account',
    "description" = 'Manage your password, passkeys and second factor.',
    "updatedAt" = CURRENT_TIMESTAMP
WHERE "id" = 'seed-account' AND "createdBy" = 'system-seed';

-- The services listed in the HendoNET service directory. Addresses follow
-- the myhearth.uk naming; edit them under Admin > Home Links.
INSERT OR IGNORE INTO "HomeLink" ("id", "name", "description", "href", "icon", "groups", "order", "openInNewTab", "createdBy", "createdAt", "updatedAt") VALUES
('seed-ha', 'Home Assistant', 'Smart home devices, automations and dashboards.', 'https://ha.myhearth.uk', 'fa-solid fa-house-signal', '[]', 1, true, 'system-seed', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('seed-rdp', 'Remote Desktop', 'A full desktop session, available from anywhere.', 'https://desktop.myhearth.uk', 'fa-solid fa-desktop', '[]', 2, true, 'system-seed', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('seed-jellyfin', 'Jellyfin', 'Stream the film and TV library to any device.', 'https://jellyfin.myhearth.uk', 'fa-solid fa-film', '[]', 3, true, 'system-seed', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
('seed-webmail', 'WebMail', 'HendoNET hosted mailbox. A small recurring fee applies.', 'https://mail.hendonet.xyz', 'fa-solid fa-envelope', '[]', 4, true, 'system-seed', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
