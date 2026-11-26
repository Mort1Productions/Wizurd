# Wizurd

A tiny browser game: click or tap the wizard and he dies. Select **Resurrect wizard** to try again. The wizard is also a keyboard-accessible button.

The wizard, forest and hit sound are reused from Morten's earlier `v0.7_AutoRPG.zip`. Sprite proportions are preserved, texture smoothing is disabled, and the scene uses integer scaling. Reduced-motion preferences are respected.

## Run locally

With Node.js installed:

```sh
npm run dev
```

Open `http://localhost:3000`. There are no application dependencies or database requirements.

## Cloudflare

The `public` directory contains the complete game. For Cloudflare Workers Builds, connect this repository and use:

- Production branch: `main`
- Build command: `npm run build` (JavaScript syntax validation)
- Deploy command: `npx wrangler deploy`

`wrangler.jsonc` configures static assets and the Worker name `wizurd`. The name must match the Cloudflare project name.

For Cloudflare Pages, the output directory is `public`; no build is required.
