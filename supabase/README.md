# Media press-release admin setup

The site remains a static Vite app. Supabase stores accounts and press releases; approved releases appear on `/media` without redeploying the site.

## 1. Create the Supabase project

Create a project at [supabase.com](https://supabase.com). In the project dashboard, use **Connect** to copy the Project URL. The publishable key is under **Project Settings → API Keys**. These two values are intended for the browser when the SQL policies below are installed. Never put a secret key in this app.

## 2. Create the schema and secure policies

In the Supabase dashboard, open **SQL Editor** and run these migrations in order:

1. `supabase/migrations/202612240001_media_press_releases.sql`
2. `supabase/migrations/202612240002_media_release_images.sql`
3. `supabase/migrations/202612240003_media_article_templates.sql`
4. `supabase/migrations/202612240004_media_article_customization.sql`

In **Authentication → Providers → Email**, keep public sign-ups disabled. Create the first account from the dashboard, then promote it to administrator in SQL Editor:

```sql
update public.media_profiles
set role = 'admin'
where email = 'admin@example.com';
```

Replace the example address with the administrator's email. The database creates contributor profiles automatically for invited users. Invite users from **Authentication → Users → Invite user**; invitation and password-reset links return to `/admin/activate` so they can set their own password. Public sign-up must remain disabled.

Then run `supabase/migrations/202612260001_web_content_permissions.sql`, `supabase/migrations/202612260003_public_announcements_wanted.sql`, `supabase/migrations/202612260004_homepage_announcements_case_photos.sql`, `supabase/migrations/202612260005_wanted_case_review.sql`, `supabase/migrations/202612260006_wanted_photo_focus_and_legacy_article_views.sql`, `supabase/migrations/202612260007_wanted_alert_levels.sql`, `supabase/migrations/202612260008_discord_approval_notifications.sql`, `supabase/migrations/202612290001_public_web_push.sql`, `supabase/migrations/202612290002_public_web_push_service_grants.sql`, `supabase/migrations/202612290003_wanted_case_number_suggestion.sql`, `supabase/migrations/202612290004_media_profile_nicknames.sql`, and `supabase/migrations/202612300001_wanted_case_requests_and_discord.sql`. They add shared web permissions, approval workflows, homepage announcements (separate from Media), wanted/missing-person notices with photo galleries, per-photo positioning and alert levels, aggregate public view counts, private notification deduplication, public push subscriptions, service-role access for publication verification, the next wanted-case-number suggestion, editable account nicknames, private requests to change wanted cases, and deduplication for the two new Discord notifications.

## Discord approval notifications

The site can notify a Discord channel whenever a contributor submits a Media article, homepage announcement, wanted/missing-person notice, or Command / End of Watch proposal for approval. Create a webhook in the target channel's **Edit channel → Integrations → Webhooks**, then store its URL as an Edge Function secret. Never put this URL in the frontend or commit it to the repository.

Using the Supabase CLI, set the secret and deploy the function (replace the project reference, URL, and domain):

```sh
supabase secrets set --project-ref YOUR_PROJECT_REF DISCORD_APPROVAL_WEBHOOK_URL="https://discord.com/api/webhooks/..."
supabase secrets set --project-ref YOUR_PROJECT_REF SITE_URL="https://YOUR-DOMAIN"
supabase functions deploy notify-approval --project-ref YOUR_PROJECT_REF
```

`SITE_URL` is optional and makes the Discord notification link to `/admin`. Supabase supplies the function's Supabase URL and keys. The function verifies the signed-in submitter, confirms the submitted record is still pending and belongs to them, and only then sends the notification. Wanted-person notifications include the case number but not the person's name or contact details. If delivery fails, the submission remains saved and the admin panel displays an error so the Discord setup or delivery can be checked.

Approval notifications explicitly mention the Discord user ID configured as `discordMentionUserId` in `supabase/functions/notify-approval/index.ts`. To change the mentioned user, update that ID and redeploy the function; `allowed_mentions` is restricted to that user.

## Wanted-case Discord notifications

Members with the **Hledané osoby** permission see **Požádat o změnu případu** on published cases. They can request edits, closure, removal, or another action and include an explanation. The request is saved in a private table visible only to its requester and administrators, then sent to the administrator's Discord channel, where administrators can also review it in `/admin` → **Hledané osoby**. It does not modify or remove the public case. Configure a separate webhook for that channel, or omit it to reuse `DISCORD_APPROVAL_WEBHOOK_URL`:

```sh
supabase secrets set --project-ref YOUR_PROJECT_REF DISCORD_WANTED_REQUEST_WEBHOOK_URL="https://discord.com/api/webhooks/..."
supabase functions deploy notify-wanted-request --project-ref YOUR_PROJECT_REF
```

When an administrator first publishes a wanted or missing-person case (or republishes a resolved case), a separate Discord channel can receive its type, name, case number, alert level, short summary, and a link to the public list. Configure a webhook for the LSSD members' channel:

```sh
supabase secrets set --project-ref YOUR_PROJECT_REF DISCORD_WANTED_PUBLICATION_WEBHOOK_URL="https://discord.com/api/webhooks/..."
supabase secrets set --project-ref YOUR_PROJECT_REF SITE_URL="https://YOUR-DOMAIN"
supabase functions deploy notify-wanted-publication --project-ref YOUR_PROJECT_REF
```

Deploy `notify-wanted-request` after updating it. The two webhook URLs should be different if requests should go to administrators and publication notices to members. Both functions validate the signed-in user's database permissions and only notify for a recent, matching request or publication. Discord webhook URLs remain Supabase secrets and are never exposed in the browser. A failed delivery is reported in the website; the saved request or published case remains intact.

## Public web push notifications

Visitors can opt in to browser push notifications from the footer. The site sends a notification when an administrator publishes a Media article, homepage announcement, or wanted/missing-person case. Drafts and submissions waiting for approval do not trigger a push. Wanted and missing-person pushes include only the case number, not a person's name or contact details. Visitors can turn off their subscription in the same footer control.

Generate a VAPID key pair with `npx web-push generate-vapid-keys`. Keep the private key only in Supabase secrets. Set the public key in the frontend build environment and both keys in the Edge Function environment:

```sh
supabase secrets set --project-ref YOUR_PROJECT_REF VAPID_PUBLIC_KEY="YOUR_PUBLIC_KEY" VAPID_PRIVATE_KEY="YOUR_PRIVATE_KEY" VAPID_SUBJECT="mailto:admin@YOUR-DOMAIN"
supabase secrets set --project-ref YOUR_PROJECT_REF SITE_URL="https://YOUR-DOMAIN"
supabase functions deploy public-web-push --no-verify-jwt --project-ref YOUR_PROJECT_REF
```

The function automatically allows the bare and `www` variants of `SITE_URL`. To allow another public origin (for example a staging domain), set `ALLOWED_PUSH_ORIGINS` as a comma-separated list of full origins.

Set `VITE_WEB_PUSH_PUBLIC_KEY` to the same VAPID public key in `.env.local` and in the hosting provider's build-time environment. Rebuild and upload the frontend after setting it. The Edge Function disables gateway JWT verification so anonymous visitors can subscribe; it validates the website origin and push endpoint, and separately verifies an administrator session before sending publication notifications.

Push notifications require HTTPS and browser permission. On iPhone/iPad, users must first use **Share → Add to Home Screen**, open the installed web app, and then opt in. Other browsers may also offer installation, but can subscribe directly when they support Web Push. Articles added only to the static source archive and deployed with the frontend do not trigger a push; the publication notification is wired to items published through web administration.

## Web administration and permissions

Sign in at `/admin`, or use the administration icon in the navigation. The sign-in page is public, but only accounts created by the administrator can sign in; the panel itself requires an account with access. It is one shared panel with separate Media, Oznámení úvodní stránky, Command, End of Watch, and Hledané osoby sections. New accounts start with Media contributor access. A web administrator can grant or revoke each section independently under **Oprávnění účtů**; administrator accounts retain full access.

Homepage announcements are managed independently from Media articles. Command and End of Watch edits are submitted as proposals and do not change the public pages until an administrator approves them. Media articles keep their existing draft / approval workflow. Wanted/missing-person notices submitted by contributors also require administrator approval. Their alert level is shown to editors and on the public notice. Editors with access to Command or End of Watch can upload profile photos in the panel.

Published homepage notices and Media articles each trigger their own dismissible new-content notification. A notification remains visible on later visits until dismissed; dismissing one does not hide future items. The **Hledané osoby** public page displays active published notices; administrators can close a case or set its expiry date. Public view counts are aggregate opens, deduplicated once per browser for each item using local storage; they do not identify visitors or represent verified individual people.

Invite accounts through Supabase Auth first, then assign their web permissions in the panel. Permission checks are enforced by Supabase row-level security and storage policies, not only by the frontend.

In **Authentication → URL Configuration**, set the production site URL and add these redirect URLs for both the production site and local development:

```text
https://YOUR-DOMAIN/admin/activate
http://localhost:5173/admin/activate
```

## 3. Configure and deploy the frontend

Copy `.env.example` to `.env.local` and fill in the project URL, publishable key, and VAPID public key. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, and `VITE_WEB_PUSH_PUBLIC_KEY` as build-time environment variables on the hosting provider before building the site.

After configuration, build and upload the site as usual. The current press-release archive stays in the frontend; new database releases are added to it only after an administrator approves them.

## Press-release images

The image migration creates a public image bucket with authenticated upload/delete policies, allows any number of images per release, and enforces a 10 MB limit per image. The editor accepts JPG, PNG, WebP, and GIF files.

## 4. Deploy to FORPSI with WebFTP

1. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, and `VITE_WEB_PUSH_PUBLIC_KEY` in `.env.local` before building. Vite embeds these public settings in the generated frontend. Do not upload `.env.local`.
2. Run `bun run build` (or `npm run build`). The deployable files are in `dist`.
3. In WebFTP, make a backup of the current website files. Open the document-root folder that currently contains the site's `index.html`; its name depends on the FORPSI hosting setup.
4. Upload the **contents** of `dist` to that document root, including `index.html`, `assets`, `images`, and `.htaccess`. Do not upload the `dist` folder as a nested folder. If a `.htaccess` already exists, back it up and merge the SPA rewrite rule instead of overwriting unrelated rules.
5. Visit the site's HTTPS address and test `/media`, `/admin`, and the invitation/password link. Direct routes use the included `.htaccess` rewrite to serve the React app.

## Workflow

- Contributors can save drafts, edit their own unpublished submissions, and submit them for approval.
- Administrators can edit published releases; saving an edit updates the public article immediately without changing its published status.
- Only administrators can approve, return, or delete submissions.
- Only `published` rows are visible to visitors. Row-level security enforces this in the database, not just in the UI.
- Release images are uploaded to Supabase Storage; the database stores only their storage paths.
- Contributor accounts are invited from Supabase Auth rather than created inside the panel.
