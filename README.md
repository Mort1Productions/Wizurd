# Wizurd

A pixel-art practice arena: a wizard and chicken companion automatically fight a
forest orc or a cave bat. Choose an opponent, start a battle, pause, skip, replay,
or switch between 1× and 2× speed. The skull-hat toggle previews a cosmetic item.

This is a browser-local playtest. Login, saved characters, daily progression,
matchmaking, and reward chests remain planned features. Practice battles do not
save progress or grant equipment.

The [original click-to-defeat wizard test](public/click-test.html) remains
available through the link below the arena. It retains resurrection, keyboard
controls, and the original artwork.

## Artwork

The fourteen uploaded sprites are used unchanged, with explicit frame dimensions,
separate directional groups, aligned animation pivots, nearest-neighbor rendering,
and integer scaling. See [sprite analysis](docs/SPRITES.md).
The original forest and hit sound come from Morten's `v0.7_AutoRPG.zip`.
Reduced-motion preferences are respected.

## Run locally

With Node.js installed:

```sh
npm run dev
```

Open `http://localhost:3000`. There are no application dependencies or database
requirements. Use HTTP rather than opening HTML directly: the game uses ES modules.

- `npm run build`: validate all application/tooling JavaScript, relative import
  paths, and uploaded sprite dimensions/checksums.
- `npm test`: test practice battles, replay consistency, health and death rules,
  and directional animation frames.

## Editing the game

Read [AGENTS.md](AGENTS.md) before making changes.

| Change | File |
| --- | --- |
| Character stats, sheets, pivots, drawing | `public/js/characters.js` |
| Generic sprite frames and image loading | `public/js/sprites.js` |
| Practice battle simulation and replay | `public/js/training.js` |
| Arena world drawing and effects | `public/js/arena-renderer.js` |
| Arena messages, controls, accessibility | `public/js/arena-ui.js` |
| Arena startup, input, timing | `public/arena.js` |
| Original click-test rules and presentation | `public/js/combat.js`, `renderer.js`, `ui.js`, `public/game.js` |
| Local settings / audio | `public/js/config.js` / `public/js/audio.js` |
| Page structure / styling | `public/index.html` / `public/style.css` |

Edit the owning file and any necessary callers. A new feature can reasonably
touch several modules; a character value change should normally stay in the
character module. Cloudflare still deploys a coherent game version.

The [online game design](docs/GAME_DESIGN.md) is a discussion draft.

## Backend isolation

See [supabase/README.md](supabase/README.md) for Wizurd's isolated settings area
inside Mort1 Server and the restrictions protecting Mortplash. Both current game
modes use bundled local settings; neither connects to the hosted database.

## Cloudflare

The `public` directory contains the complete game. For Cloudflare Workers Builds:

- Production branch: `main`
- Build command: `npm run build`
- Deploy command: `npx wrangler deploy`

`wrangler.jsonc` configures static assets and Worker name `wizurd`.
For Cloudflare Pages, the output directory is `public`; no bundler is required.
