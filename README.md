# HendoNET Services Portal

The front door to HendoNET and myHearth services. One sign-in through **myHearth** (authentik, over SAML), a Home page listing the services each person can use, forms, short links and a built-in help desk.

This is version 2 of the HendoNET Portal. It keeps every feature of the Hearth portal, with HESK replaced by the built-in help desk, and uses the same plain enterprise styling as the label printing system: navy menu bar, boxes with solid title bars, Tahoma, bevelled buttons and data grids.

## What it does

**For everyone**
- **Sign In with myHearth.** SAML single sign-on with authentik, passkeys and all. Signing out of the portal also tells authentik (SAML Single Logout).
- **Home.** Forms you've been asked to complete (Action Required), the services available to you (filtered by your authentik groups), your open tickets, and your account details.
- **Request Support.** The button on the Home page opens a support request window (subject, description, category, priority, attachments) and creates a ticket. You get an email confirmation with the ticket number.
- **My Tickets.** Everything you've raised, whether from the button, a form or by email. Reply in the portal or reply to the email.
- **Forms.** Complete published forms, or ones assigned to you.
- **Update My Details.** Ask to change your name, email or other account details. The form is prefilled from myHearth; once an admin approves the request, the portal updates your myHearth account and emails you what changed.

**For admins** (members of `portal_admin` in authentik)
- **Help Desk.** A queue of every ticket with status (Open, Awaiting Customer, Resolved), priority, category, source and assignee. Reply to the requester (sent by email) or add an internal note (never shown to them). Search by subject, person or `#1042`.
- **Support mailbox (IMAP).** Every minute the portal reads unread mail in an IMAP folder. Replies thread onto their ticket by the `[HendoNET #1042]` subject tag or the email's reply headers; anything else opens a new ticket. Auto-replies, bounces and the portal's own mail are skipped, so it can't end up emailing itself in a loop. Mail about a ticket from anyone other than the requester is added as an internal note.
- **Form Admin.** Build forms, assign them to people from the authentik directory, approve or reject submissions, with email and webhook notifications. A form can open a help desk ticket for each submission; approving or rejecting posts the outcome to that ticket and emails the person.
- **Profile updates.** Update My Details requests sit in the same review queue as forms, shown as `old -> new`. **Approve & Apply** writes the changes to authentik automatically. Extra attributes can be offered with `PROFILE_ATTRIBUTES`.
- **Home Links.** The Available Services table, with Font Awesome icons, ordering (Up/Down or drag) and visibility by authentik group.
- **Short Links** at `/s/<code>` with click counts.

## Stack

Next.js 16 (App Router), React 19, Tailwind CSS 4, Prisma 7 with SQLite, `@node-saml/node-saml` for SAML, `imapflow` and `mailparser` for the mailbox, `nodemailer` for SMTP. System fonts only (Tahoma, Verdana, Arial), so nothing is downloaded at build or run time.

## Running it locally

```bash
cp .env.example .env          # fill in APP_URL=http://localhost:3000 and the SAML settings
npm ci
npx prisma migrate deploy     # creates the SQLite database
npm run dev
```

You need a SAML provider for the portal in authentik (see [DEPLOYMENT.md](DEPLOYMENT.md)) with `http://localhost:3000/api/auth/saml/acs` as its ACS URL. Leave `IMAP_HOST` empty to run without the mailbox.

## Where things live

| Path | What |
| --- | --- |
| `auth.ts`, `lib/saml.ts`, `lib/session.ts`, `app/api/auth/saml/*` | Sign-in, server-side sessions, Single Logout, SP metadata |
| `lib/tickets.ts`, `app/api/tickets/*` | Help desk: tickets, replies, notes, status, emails |
| `lib/imap.ts`, `instrumentation.ts` | Support mailbox reader, started with the server |
| `lib/authentik.ts`, `app/api/directory/*` | People and group search in authentik |
| `lib/profile.ts` | Update My Details: fields, prefill, validation and writing changes to authentik |
| `lib/brand.ts` | Names shown in the interface (`PORTAL_NAME`, `SSO_NAME`) |
| `app/(portal)/*` | Signed-in pages; `admin/*` needs `portal_admin` |
| `app/globals.css` | The enterprise styling: colours, boxes, grids, buttons, messages |
| `prisma/schema.prisma` | Data model |

## Styling notes

The look comes from a small set of classes in `app/globals.css`, so new pages stay consistent:

| Class | Use |
| --- | --- |
| `box`, `box-title`, `box-body` | A bordered panel with a solid blue title bar |
| `section-bar` | A light blue sub-heading inside a box |
| `data-grid` | A table with grey headers and striped rows |
| `info` | A right-aligned label / value table |
| `btn`, `btn-primary`, `btn-sm` | Bevelled buttons (the `Button` component uses these) |
| `msg-ok`, `msg-err`, `msg-warn`, `msg-info` | Bordered status messages |

Blue is for actions and selection, red for errors only, yellow for "needs attention" and green for done.

Deployment, authentik and mailbox setup: [DEPLOYMENT.md](DEPLOYMENT.md).
