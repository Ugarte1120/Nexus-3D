# NFC contact pages

Nexus can publish one or more mobile-first, static contact pages to GitHub Pages.
Each profile is stored in PostgreSQL and has a stable short URL. Publishing writes
`docs/nfc/<slug>/index.html` (and an optional `card.jpg`, `card.png`, or `card.webp`)
to the configured branch. GitHub Pages serves the result independently of Nexus.

## GitHub token

Create a fine-grained personal access token in GitHub:

1. Select **Only select repositories** and choose `Ugarte1120/Nexus-3D`.
2. Grant **Contents: Read and write**. No Actions, Administration, or Pages token
   permissions are required; GitHub Pages deploys from the configured branch.
3. Store the token as `NFC_GITHUB_TOKEN` in Vercel's server environment variables.
   Never use a `NEXT_PUBLIC_` name or paste it into the browser.
4. Add the optional repository variables below if publishing elsewhere, then redeploy
   Nexus so its server functions receive the secret.

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `NFC_GITHUB_TOKEN` | Yes | — | Fine-grained GitHub token, kept server-side. |
| `NFC_GITHUB_OWNER` | No | `Ugarte1120` | Repository owner. |
| `NFC_GITHUB_REPOSITORY` | No | `Nexus-3D` | Repository name. |
| `NFC_GITHUB_BRANCH` | No | `main` | Branch configured as the Pages publishing source. |

The repository's **Settings → Pages** publishing source must use the configured
branch and its `/docs` folder. For this project, select `main` and `/docs`. The
first Pages build can take a short time; each profile is available under:

`https://ugarte1120.github.io/Nexus-3D/nfc/<slug>/`

## Database and local setup

Apply the additive migration before using the dashboard:

```sh
npm run db:migrate
npm run db:generate
```

For local publishing, place the same `NFC_GITHUB_TOKEN` in the untracked local
environment file. The token is only read by server-side code.

## Page behavior and privacy

- Create and edit profiles from **Páginas NFC** in the Nexus dashboard.
- WhatsApp, one or two telephone numbers, address, and a short tagline are optional; at least one
  contact method or address is required.
- The address field accepts either plain address text or a Google Maps share URL.
  Nexus validates HTTPS Google Maps domains and links directly to shared locations.
  Map-center-only links are resolved to a coordinate search URL so Maps drops a pin.
- JPG, PNG, and WebP images up to 2 MiB are supported. Nexus validates the file
  signature before publishing it.
- Profile slugs stay fixed after creation so programmed NFC tags keep working.
- Profiles can be deleted from their edit screen; Nexus removes the public HTML and
  any current or previously used card-image formats from the Pages directory first.
- Nexus pauses its background dashboard refresh while an NFC form is open and saves
  its text draft for the current browser tab, restoring it if the form is reloaded.
- The HTML is self-contained apart from its optional image, which is published in
  the same GitHub Pages directory.
- Pages, contact details, and images are public. GitHub also retains commits with
  previous versions, so do not publish private information or credentials.

If publishing fails, Nexus retains the saved profile and displays an error. After
correcting the token or repository configuration, use **Volver a publicar**.
