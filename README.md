# Wizurd

A tiny browser game: click or tap the wizard and he dies. Select **Resurrect wizard**
to try again. The wizard is also a keyboard-accessible button. A small chicken
stands beside him.

The wizard, forest and hit sound are reused from Morten's earlier
`v0.7_AutoRPG.zip`. Sprite proportions are preserved, texture smoothing is disabled,
and the scene uses integer scaling. Reduced-motion preferences are respected.

## Run locally

With Node.js installed:

```sh
npm run dev
```

Open `http://localhost:3000`. There are no application dependencies or database
requirements. Use HTTP rather than opening the HTML directly: the game uses ES modules.

`npm run build` checks syntax and relative import paths in all application and
tooling JavaScript files.

## Editing the game

Read [AGENTS.md](AGENTS.md) before making changes.

| Change | File |
| --- | --- |
| Wizard/chicken definitions, stats, sprites, animations | `public/js/characters.js` |
| Defeat and resurrection rules | `public/js/combat.js` |
| Local feature defaults and scene dimensions | `public/js/config.js` |
| Background and world effects | `public/js/renderer.js` |
| Messages, HUD, buttons, accessibility | `public/js/ui.js` |
| Sound | `public/js/audio.js` |
| Startup, input, animation scheduling | `public/game.js` |
| Page structure / visual styling | `public/index.html` / `public/style.css` |

Edit the owning file and any necessary callers. A new feature can reasonably
touch several modules; a character value change should normally stay in the
character module. Cloudflare still deploys a coherent game version.

The [online game design](docs/GAME_DESIGN.md) is a proposal for discussion.
Login, daily battles, equipment, and chests are not implemented yet.

## Backend isolation

See [supabase/README.md](supabase/README.md) for the isolated Wizurd settings area
inside Mort1 Server and the restrictions protecting Mortplash. The current game
uses bundled local settings; it does not read hosted Supabase settings.

## Cloudflare

The `public` directory contains the complete game. For Cloudflare Workers Builds,
connect this repository and use:

- Production branch: `main`
- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`

`wrangler.jsonc` configures static assets and the Worker name `wizurd`.
The name must match the Cloudflare project name.

For Cloudflare Pages, the output directory is `public`; no bundler is required.
