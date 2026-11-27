# Deploying the HendoNET Services Portal

The portal runs as one Docker container with a SQLite database and an attachments folder on a volume. It signs people in through **myHearth** (authentik at `auth.myhearth.uk`) over SAML, and reads a support mailbox over IMAP.

This guide assumes the portal lives at **`https://myhearth.uk`**. Swap in your own address (for example `portal.hendonet.xyz`) wherever it appears. The names shown in the interface are set with `PORTAL_NAME`, `PORTAL_SHORT_NAME` and `SSO_NAME` (see step 5).

1. [Before you start](#1-before-you-start)
2. [Set up the SAML provider in authentik](#2-set-up-the-saml-provider-in-authentik)
3. [Give the portal read access to the directory](#3-give-the-portal-read-access-to-the-directory)
4. [Set up the support mailbox](#4-set-up-the-support-mailbox)
5. [Fill in .env](#5-fill-in-env)
6. [Build and run](#6-build-and-run)
7. [Check it works](#7-check-it-works)
8. [Upgrades, backups and rollback](#8-upgrades-backups-and-rollback)
9. [When something's wrong](#9-when-somethings-wrong)

---

## 1. Before you start

**This is a fresh database.** The portal starts empty apart from three home links. Your HendoNET database isn't carried over: people were identified by Pocket ID user IDs there and by authentik usernames here, and the HESK columns are gone. Recreate forms and links by hand, or ask for a one-off import script.

You'll need:

- myHearth (authentik) running at `auth.myhearth.uk`. SAML Single Logout needs a recent release (authentik's docs list it from 2025.10). Written against 2026.8.
- A machine with Docker and the Compose plugin. A small LXC next to `spark` works well.
- A mailbox for the help desk, such as `support@myhearth.uk`, with IMAP and SMTP access.
- A way to publish `myhearth.uk` to the portal's port 3000. The compose file has an optional Cloudflare Tunnel service, set up the same way as myHearth's.

## 2. Set up the SAML provider in authentik

### 2a. Make a key pair for the portal (recommended)

The portal signs its sign-in and sign-out requests with this, and authentik can check them. On any machine:

```bash
openssl req -x509 -newkey rsa:3072 -nodes -days 3650 \
  -subj "/CN=myhearth.uk portal" -keyout portal-saml.key -out portal-saml.crt
```

Keep `portal-saml.key` secret. It goes in `.env` in step 5.

In authentik, go to **System › Certificates › Import**, call it `HendoNET portal (SP)`, and paste in **only the certificate** (`portal-saml.crt`). authentik needs only the public half.

### 2b. Make the admin group

Go to **Directory › Groups › Create**, name it `portal_admin`, and add yourself. Members get the Help desk and Admin menus. A different name works too, if you set `PORTAL_ADMIN_GROUP` to match.

### 2c. Create the application and provider

Go to **Applications › Applications › New Application**.

**Application**

| Field | Value |
| --- | --- |
| Name | `HendoNET Portal` |
| Slug | `hendonet-portal` (the metadata URL below uses it) |
| Launch URL | `https://myhearth.uk/` (so the tile in your authentik library starts a portal sign-in) |

**Provider type:** SAML Provider.

**Protocol settings**

| Field | Value |
| --- | --- |
| ACS URL | `https://myhearth.uk/api/auth/saml/acs` |
| Service Provider Binding | Post |
| Audience | `https://myhearth.uk/api/auth/saml/metadata` (**required**: authentik leaves it empty by default, and the portal refuses assertions without its audience) |
| SLS URL | `https://myhearth.uk/api/auth/saml/slo` |
| SLS Binding | Post |
| Logout Method | Back-channel |

Back-channel logout means that when someone signs out of authentik, or you deactivate them or end their session in the admin interface, authentik tells the portal server-to-server and that sign-in stops working straight away.

**Advanced protocol settings**

| Field | Value |
| --- | --- |
| Signing Certificate | authentik's self-signed certificate (the default is fine) |
| Sign assertions | On |
| Sign responses | Either; the portal checks the assertion signature |
| Verification Certificate | `HendoNET portal (SP)` from 2a. Leave empty if you skipped 2a; authentik then accepts unsigned requests |
| Encryption Certificate | Optional: `HendoNET portal (SP)` to encrypt assertions. Only works if you did 2a |
| Property mappings | Keep the defaults selected. The portal reads **username**, **email**, **name** and **groups** |
| NameID Property Mapping | Leave empty. The portal asks for a persistent NameID (authentik's hashed user ID) |

**Advanced flow settings: Invalidation flow.** This decides what **Sign out** in the portal does:

- `default-provider-invalidation-flow` (the default) signs you out of the portal only.
- `default-invalidation-flow` also signs you out of authentik and your other apps.

**Bindings.** To limit who can sign in, bind a group or policy to the application. Without one, every active authentik user can use the portal.

Save, then open the provider and copy its **metadata URL**. With the slug above it's:

```
https://auth.myhearth.uk/application/saml/hendonet-portal/metadata/
```

> **Shortcut:** once the portal is running, `https://myhearth.uk/api/auth/saml/metadata` serves its SP metadata. authentik's **SAML Provider from Metadata** can read it and fill in the ACS URL and certificate. Check Audience, SLS and Sign assertions afterwards, since the metadata can't set them.

## 3. Give the portal read access to the directory

The user and group pickers (assigning forms and tickets, limiting home links) search authentik's directory. Without this, everything else still works; the pickers just show an error.

1. **Directory › Users › Create Service account.** Call it `hendonet-portal`, turn off **Create group**, and save the token it shows.
2. Open the `hendonet-portal` account, go to its **Permissions** tab, and assign the global permissions **Can view User**, **Can view Group** and **Can change User**. The last one is only used by **Update My Details** (below), to write approved changes to a person's name, email and attributes. Leave it off if you don't want the portal to change accounts; approving a request will then fail with a clear message and the request stays pending.
3. The token goes in `.env` as `AUTHENTIK_API_TOKEN`. If you leave the token set to expire, the pickers stop working on that date; make a new one under **Directory › Tokens and App passwords**.

## 4. Set up the support mailbox

The portal reads **unread** mail in one folder, turns each message into a ticket or a reply, marks it read, and optionally moves it out of the way.

1. Create the mailbox, such as `support@myhearth.uk`. Use an app password if your provider offers them.
2. Decide which folder the portal reads:
   - **The whole inbox:** `IMAP_FOLDER=INBOX`. Simplest, if the mailbox is only for the help desk.
   - **One folder:** use a server-side rule to move help desk mail into, say, `Help desk`, and set `IMAP_FOLDER=Help desk`.
3. Optional: create a folder for handled mail, such as `Help desk/Done`, and set `IMAP_PROCESSED_FOLDER` to it. Otherwise handled mail stays where it is, marked read.
4. Set `TICKETS_FROM` to an address on the same domain, so replies to the portal's emails come back to this mailbox. The portal puts the mailbox in `Reply-To` as well.

**Good to know**

- **Don't read the mailbox in a mail client with "mark as read" on.** The portal only looks at unread mail. If something gets marked read before the portal sees it, mark it unread again.
- **Threading.** Replies match their ticket by the `[HendoNET #1042]` tag in the subject, or by the email's reply headers if someone edits the subject.
- **Who can reply.** A reply from the address that raised the ticket goes into the conversation. A reply from anyone else becomes an internal note, so a stranger who guesses a ticket number can't talk to the requester.
- **What's skipped:** auto-replies and out-of-office messages, bulk mail, bounces, and mail from the portal's own addresses. The log says why for each one.
- **Spam:** to accept new tickets only from people you know, set `IMAP_ALLOWED_SENDERS`, such as `@myhearth.uk,granny@example.org`. Replies to existing tickets still come through.
- **Check now:** the Help desk page shows when the mailbox was last checked, with a **Check mailbox now** button.

### Update My Details

People can ask to change their own details from **Home › My Account › Request a change to my details** (or the **Update My Details** form under Forms). The form is prefilled from authentik and shows the current and new value side by side. Each request:

1. Is checked against authentik: only the details that actually change are kept, with their old values. One pending request per person at a time.
2. Opens a help desk ticket (category Account), so the person can follow it under My Tickets. You can change that, and the form's title, visibility and notifications, under **Form Admin › Update My Details › Edit**. The form can't be deleted.
3. Appears under **Form Admin › Submissions Awaiting Review** as `old -> new`. **Approve & Apply** writes the changes to authentik, updates the person's name and email on their portal sessions, posts the outcome on the ticket (which emails them) and, if the email address changed, also emails the new address. If authentik refuses, the request stays pending and the error is shown.

Name and email are always offered. Add custom authentik attributes with `PROFILE_ATTRIBUTES`, e.g. `PROFILE_ATTRIBUTES="phone:Phone number,address:Postal address"` (stored as `attributes.phone` and `attributes.address`; other attributes are left untouched). Usernames are never changeable, because the portal uses them to identify people.

## 5. Fill in .env

Copy `.env.example` to `.env` next to `docker-compose.yml` and fill it in. Every setting is explained in that file. The ones that matter most:

| Setting | Value |
| --- | --- |
| `APP_URL` | `https://myhearth.uk` |
| `SAML_IDP_METADATA_URL` | The metadata URL from step 2c |
| `SAML_SP_PRIVATE_KEY` / `SAML_SP_CERT` | The contents of `portal-saml.key` and `portal-saml.crt` from 2a |
| `AUTHENTIK_URL` / `AUTHENTIK_API_TOKEN` | `https://auth.myhearth.uk` and the token from step 3 |
| `EMAIL_SERVER_*`, `EMAIL_FROM` | Your SMTP account |
| `TICKETS_FROM`, `TICKETS_NOTIFY_EMAIL` | The help desk address, and where new-ticket alerts go |
| `IMAP_*` | The mailbox from step 4 |
| `PORTAL_NAME`, `SSO_NAME` | Optional. Shown in the header and on the sign-in box. Defaults: `HendoNET Services Portal`, `myHearth` |

To put a PEM file on one line for `.env`:

```bash
awk 'NF {printf "%s\\n", $0}' portal-saml.key
```

Paste the output inside double quotes: `SAML_SP_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIE...\n-----END PRIVATE KEY-----\n"`.

Then lock the file down: `chmod 600 .env`.

## 6. Build and run

On the machine that will run it, from the project folder:

```bash
docker compose build
docker compose up -d
docker compose logs -f portal
```

On start, the container applies database migrations, then starts the portal. On a fresh database the Home page lists the HendoNET services (Home Assistant, Remote Desktop, Jellyfin, WebMail) and the myHearth account page. Their addresses are placeholders in the `myhearth.uk` naming; correct them under **Admin › Home Links**. Expect to see `[imap] checking … every 60s` if the mailbox is set up.

The compose file publishes port 3000 on `127.0.0.1` only. To reach it from the internet:

- **Cloudflare Tunnel:** uncomment the `cloudflared` service in `docker-compose.yml`, add `CLOUDFLARE_TUNNEL_TOKEN` to `.env`, and in Cloudflare route `myhearth.uk` to `http://portal:3000`. Turn Rocket Loader off for the hostname, as with myHearth.
- **A reverse proxy on the same host:** point it at `http://127.0.0.1:3000`, and make sure it passes `Host` and `X-Forwarded-Proto`.

**Building somewhere else.** To build on your Mac and pull on the server, use a registry as before:

```bash
docker buildx build --platform linux/amd64 -t ghcr.io/<you>/hendonet-portal:v1 --push .
```

Then, in the server's `docker-compose.yml`, replace `build: .` with `image: ghcr.io/<you>/hendonet-portal:v1` and run `docker compose pull && docker compose up -d`.

## 7. Check it works

1. `docker compose ps` shows the portal as `healthy`.
2. Open `https://myhearth.uk`. You should land on the **Sign In** box. Choose **Sign In with myHearth**, use your passkey, and you're back on the Home page with your name shown top right.
3. **Your details** should list your username and groups, including `portal_admin`. If it doesn't, check the provider's property mappings include the group mapping.
4. Choose **Request Support** and send a test ticket. You should get an email titled `[HendoNET #1001] …`, and the **Help Desk** tab should show the ticket.
5. Reply to that email. Within a minute, or straight away with **Check mailbox now**, your reply appears on the ticket.
6. Send a fresh email to the support address. It becomes ticket #1002.
7. Choose **Sign out**. You go via authentik and land on **See you soon**.

## 8. Upgrades, backups and rollback

**Upgrade:** build or pull the new image, then `docker compose up -d`. Migrations run on start.

**Back up** the `portal-data` volume. It holds the database (`db.sqlite`) and ticket attachments (`attachments/`):

```bash
docker compose stop portal
docker run --rm -v hendonet-portal_portal-data:/data -v "$PWD":/backup alpine \
  tar czf /backup/portal-data-$(date +%F).tar.gz -C /data .
docker compose start portal
```

The volume name depends on the folder you run compose from; `docker volume ls` shows it. Keep a copy of `.env` in your password manager, separately.

**Roll back** by pointing at the previous image and running `docker compose up -d`. This won't undo a database migration a newer version already applied.

## 9. When something's wrong

| You see | Likely cause |
| --- | --- |
| "Sign-in isn't set up right" | The portal can't read `SAML_IDP_METADATA_URL`. Open it in a browser and check the logs. |
| "The response from myHearth could not be verified" | The log line after `[saml] rejected` says why. **audience mismatch**: set Audience in authentik as in step 2c. **InResponseTo**: a sign-in started from an old tab or bookmark; start again from the portal. **Invalid signature**: Sign assertions is off. **expired**: a clock is wrong; check NTP on both machines. |
| Signed in, but no Help desk menu | You're not in `portal_admin`, or the group mapping isn't on the provider. Check **Your details**. |
| Pickers say "Couldn't search authentik" | The `AUTHENTIK_API_TOKEN` is missing or expired, or the service account lacks the view permissions. |
| Mailbox shows "couldn't connect" | The error is shown next to it. Check `IMAP_HOST`, `IMAP_PORT`, `IMAP_SECURE` and the app password. |
| Emails never arrive | `EMAIL_SERVER_HOST` is empty (the log says it skipped sending), or the SMTP account can't send as `TICKETS_FROM`. |
| Every email makes a new ticket | Your mail provider rewrote the subject and dropped the reply headers. Check the `[HendoNET #…]` tag survives a reply. |
