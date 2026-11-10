# Enable invitation-only administrator accounts

Administrators create private, copyable links in **Usuarios**. Recipients choose a
password without an email provider. All invited accounts have full administrator
access. **Mi perfil** lets each user update their name and private avatar.

## Activate the feature

1. Add these **server-only** variables to your deployment's secret configuration:

   | Variable | Value |
   | --- | --- |
   | `SUPABASE_SECRET_KEY` | Supabase server secret key, or the legacy service-role key. Never use a `NEXT_PUBLIC_` prefix. |
   | `NEXUS_INITIAL_ADMIN_USER_ID` | Exact UUID of the existing, email-confirmed Auth account that will administer this installation. Find it in Supabase → Authentication → Users. |
   | `NEXUS_APP_URL` | Application origin, such as `https://nexus.example.com`; no path, query, or fragment. Local development: `http://localhost:3000`. |

2. Run `npm run db:generate` and `npm run db:migrate` with the intended database
   configuration. The migration creates membership/link tables and the private
   `avatars` bucket, and restricts business data and Storage writes.
3. In the **hosted** Supabase project's Auth settings, disable public user signup
   and anonymous sign-in. Use a minimum password length of 12. The checked-in
   `supabase/config.toml` applies those settings locally, **not** to hosted projects.
4. Restart the application and sign in with the configured initial account.
   Bootstrap creates that administrator only when the profile table is empty;
   no other existing Auth accounts are automatically granted membership. The
   app uses the oldest business, creating a default one only for an empty install.
5. Open **Usuarios**, invite a second trusted administrator, and test their link
   in a separate browser before relying on account recovery.

No SMTP credentials, email templates, or Auth redirect URL configuration are
needed for these application-owned links. Server Actions create/update Supabase
Auth identities directly; they do not call email invitation/reset APIs.

> Deployment prerequisite: apply the migration and configure the initial UUID
> before deploying the new membership guard. An existing Auth session alone no
> longer grants access. Use a privileged server database connection for Prisma;
> `anon` and `authenticated` cannot access business tables through PostgREST.

## Invite and recover access

| Action | Behavior |
| --- | --- |
| Generate invitation | Creates an unconfirmed Auth identity and an invited profile. Link expires after 24 hours. |
| Accept invitation | Sets a password, confirms the identity, activates membership, consumes the link, and attempts sign-in. |
| Regenerate | Revokes all outstanding links for the account before issuing a replacement. |
| Recover password | An active administrator generates a one-hour link for an active account. |
| Revoke link | Immediately prevents the application from accepting it. |
| Disable account | Application and Storage authorization reject the account, including existing JWTs. Pending links are revoked. |
| Reactivate account | Restores membership. Existing unexpired sessions may become usable again; this is not an Auth-session deletion workflow. |

The plaintext link is shown only in the successful action result. Copy it before
leaving the page and share it through a trusted private channel. URLs carry the
token in a fragment (`#token=…`), not an HTTP query; only a SHA-256 digest is stored.
The acceptance page does not consume the link on GET/prefetch. Its form submits
the token and matching password (12–128 characters) to a same-origin Server Action.
No link, token, or password is written to application logs. Avoid adding analytics
or third-party scripts that could inspect fragments on the acceptance page.

Membership and account-link changes are serialized with a PostgreSQL advisory
transaction lock. Permissions are checked again under the lock. A database
trigger additionally protects the last active administrator. Do not delete Auth
identities manually while leaving active profile rows behind.

Supabase Auth and PostgreSQL cannot participate in one distributed transaction:
if password creation succeeds but the database commit fails, membership/link
state remains unchanged and the recipient can retry with another new password.
Failed new-user creation attempts perform best-effort cleanup of only the Auth
identity created by that attempt. An orphan caused by a connection outage may
require operator cleanup in Supabase before reinviting that address.

### If the only administrator loses access

There is no automatic recovery email. The last-admin guard prevents accidental
deactivation, but it cannot recover a forgotten password. An operator with
authorized Supabase dashboard access must recover the existing identity. Changing
`NEXUS_INITIAL_ADMIN_USER_ID` is **not** a way to replace administrators once any
profile exists. Keep two trusted administrator accounts and a password manager.

## Avatar privacy and validation

- Each active member can upload or remove **only their own** avatar.
- Allowed formats: JPEG, PNG, WebP, at most 2 MiB. The server checks MIME type,
  file signature, and size; SVG is not accepted. Browser previews use object URLs.
- Files use random paths inside the owner's UUID folder. Replacements update the
  database before best-effort deletion of the old object.
- The bucket is private. Active members of the same business can view profile
  photos; no public or signed image URL is exposed. Initials are the fallback.
- Private images bypass Next's shared image optimizer and require session cookies
   on every request. Server Actions allow 3 MiB bodies for multipart overhead;
   the avatar validator still enforces the 2 MiB file limit. Product files use
   direct-to-Storage uploads instead of passing through Server Actions.

## Interface contract

Mutations use Next.js Server Actions, not public REST endpoints. Every management
and profile action checks active administrator membership server-side. Profile
updates derive the owner from the session, never from a submitted user ID.

| Action | Accepted fields | Result |
| --- | --- | --- |
| `manageUsers` | `intent=invite`, `name`, `email`; or `intent=regenerate/recovery/disable/enable`, `userId`; or `intent=revoke`, `linkId` | `{status, message, url?, expiresAt?}`. URL only returned when generated. |
| `completeAccountLink` | `token`, `password`, `confirmation` | Error state, successful manual-login message, or redirect after sign-in. |
| `saveProfile` | `name`, optional `avatar` file, `intent=save/remove` | `{status, message}`. Cannot change role, status, email, or another user's profile. |

### `GET /api/avatars/{id}`

Cookie-authenticated image endpoint. `{id}` must be a UUID; optional `v` query is
an image-version hint, **not** authorization.

| Status | Meaning |
| --- | --- |
| `200` | Raw `image/jpeg`, `image/png`, or `image/webp` bytes. |
| `401` | No active application membership/session. |
| `404` | Invalid UUID, different business, missing avatar/object, or disallowed media type. |

Responses include `Cache-Control: private, no-store` and
`X-Content-Type-Options: nosniff`. Unauthenticated requests intercepted by the
session proxy return `401` JSON instead of a login redirect.

## Verification checklist

- [ ] Existing configured administrator can sign in; other Auth accounts cannot.
- [ ] Invitee sets a password in a separate browser; a second use fails.
- [ ] Revoked, expired, regenerated, and disabled-account links fail.
- [ ] Disabling a signed-in account blocks both pages/actions and Storage access.
- [ ] Two concurrent deactivations cannot disable the last administrator.
- [ ] An avatar upload, replacement, deletion, and initials fallback work on mobile.
- [ ] Direct anonymous avatar downloads fail; cross-owner uploads are denied.
- [ ] Public product pages still work through server-side Prisma.
