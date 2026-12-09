# Wizurd

An online pixel-art daily battler, hosted at https://wizurd.mort1.workers.dev/.

Enter with one of the ten provisioned test accounts, optionally choose a new
character name, and visit your forest camp. Each UTC day your wizard gains a
level and fights three saved automatic duels. Wins leave unopened chests;
better equipment equips automatically. Goblins and slimes fill empty match slots.

- **Camp:** character stats, fighting style, equipment, chests, daily hunt.
- **Arena:** saved daily results and animated replays.
- **Collection:** every opened item, including weaker finds.
- **Ranking:** standings and unranked sparring.

The once-daily hunt can earn one additional chest. Practice grants no rewards.
Replay, pause, skip, speed, sound, keyboard focus, and reduced motion are supported.
See [prototype rules and limits](docs/PROTOTYPE.md).

## Accounts

The ten logins are `player01` through `player10`, each with a different generated
password delivered privately to the project owner. Passwords, hashes, and account
seed files are intentionally absent from this repository. Names can change on
entry or through the account button. Public signup and password recovery are
not implemented in this prototype.

## Run and verify

With Node.js installed:

```sh
npm run dev
npm run build
npm test
```

Open http://localhost:3000 over HTTP. There are no application dependencies.
The online API connects to the existing Wizurd backend. It uses a public
Supabase publishable key and tightly scoped RPC, never a service-role key.

The preserved [local practice arena](public/practice.html) and
[original click test](public/click-test.html) also work without the backend.
All fourteen uploaded sprites remain byte-for-byte unchanged. New generated
artwork follows their style; see [artwork notes](docs/ART_V3.md).

## Editing

Read [AGENTS.md](AGENTS.md) for module ownership, focused changes, and release
checks. Online UI, artwork, world drawing, API transport, and server rules have
separate owners. A small character or layout change need only touch its owner
and necessary callers. Deployment still publishes one coherent game version.

Authoritative progression, battles, rewards, and equipment live in the database.
The browser displays saved event logs and cannot grant loot or reroll results.
See [backend isolation and maintenance](supabase/README.md) before backend work.

## Cloudflare

Workers Builds publishes production branch `main`:

- Build: `npm run build`
- Deploy: `npx wrangler deploy`
- Worker entry: `server/index.js`
- Assets: `public/`
- Worker runs first for `/api/*`; other requests use static assets.

`wrangler.jsonc` owns deployment configuration. A static-only Pages deployment
cannot run the online API; use this Worker configuration.
