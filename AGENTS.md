# Wizurd agent instructions

## Scope and current behavior

Wizurd is a dependency-free static browser game in Mort1Productions/Wizurd.
Cloudflare publishes the `public/` directory from production branch `main`.

The home page is a browser-local practice arena: a wizard and chicken fight an
orc or bat, with pause, replay, skip, speed, sound, and cosmetic hat controls.
Preserve the original 1 HP click test at `public/click-test.html`, including
resurrection, keyboard focus, pixel artwork, and reduced-motion support.
The online daily-battle concept in `docs/GAME_DESIGN.md` is a proposal; it is not
implemented or an instruction to build every feature.

## File ownership

| Responsibility | File |
| --- | --- |
| Character definitions, stats, sprites, hitboxes, character animations | `public/js/characters.js` |
| Generic sprite cells, frames, and image loading | `public/js/sprites.js` |
| Local practice simulation and replay sampling | `public/js/training.js` |
| Arena world drawing / DOM and controls | `public/js/arena-renderer.js` / `public/js/arena-ui.js` |
| Arena input and playback timing | `public/arena.js` |
| Encounter state and defeat/resurrection rules | `public/js/combat.js` |
| Browser-local feature defaults and scene dimensions | `public/js/config.js` |
| World, backgrounds, visual effects, image loading | `public/js/renderer.js` |
| HUD text, button state, accessibility, responsive canvas positioning | `public/js/ui.js` |
| Sound loading and playback | `public/js/audio.js` |
| Input wiring, startup, animation lifecycle | `public/game.js` |
| Page structure and initial accessible markup | `public/index.html` |
| Styling and responsive layout | `public/style.css` |
| Original images and sound | `public/assets/` |
| Development server and source validation | `scripts/` |
| Hosting configuration | `wrangler.jsonc` |
| Wizurd backend documentation and isolated SQL | `supabase/` |

## Keep edits focused

- Inspect the owning module and its callers before editing. Change the files needed
  for the requested behavior, plus necessary contracts, documentation, and checks.
- A character adjustment should normally stay in `characters.js`. A new mechanic
  may also need combat, UI, and artwork changes. Correctness takes priority over
  an arbitrary file count.
- Keep `game.js` a thin entry point. Keep combat rules independent of the DOM,
  rendering, sound, and database access. Character drawing belongs with characters.
- Use explicit ES module imports. Avoid duplicate sources of truth, circular imports,
  global mutable state, and external CDN imports.
- Do not add frameworks, dependencies, broad formatting changes, or unrelated
  reorganizations for a small request.
- Preserve original assets, sprite proportions, nearest-neighbor rendering, and
  integer pixel scaling. Do not regenerate or re-encode assets without a reason.
- Future online features should have separate owners for characters, equipment,
  loot, battles, progression, matchmaking, authentication, and persistence.
  Add a module when the feature needs one; do not create empty placeholder systems.
- Practice battles are explicitly local, with no saved progression or rewards.
  Future authoritative battle, upgrade, reward, and equipment changes must execute
  on the server. Browser animations present saved results; clients cannot award loot.

Focused source edits do not imply partial deployment: Cloudflare publishes a
coherent game version, including its required unchanged files.

## Protect Mortplash and the shared Supabase project

- Project display name: Mort1 Server. Project ref: `zzdllythqruzbxyppuxe`.
- Wizurd owns `wizurd_private`; Mortplash owns `mortplash_private`.
  Do not edit Mortplash tables, functions, policies, jobs, or Edge Functions.
- Read `supabase/README.md` and inspect the relevant hosted objects before an
  actual backend task. Keep Wizurd names, grants, jobs, and functions scoped.
- Shared Auth settings, project configuration, credentials, and compute are
  project-wide. Separate schemas do not provide separate authentication services
  or dedicated server capacity. Do not claim complete infrastructure isolation.
- Do not reset the shared database, replay the repository as a complete database
  baseline, drop unrelated objects, rotate shared keys, or change shared Auth
  configuration as a side effect of a Wizurd feature.
- `supabase/history/` contains historical exports, not a complete CLI migration
  baseline. Follow the existing backend documentation.
- Keep private credentials out of browser code, Git, logs, and documentation.
  Use narrowly scoped server access, ownership checks, and appropriate RLS.
- The current game uses local settings in `config.js`. Supabase settings storage
  exists, but browser integration does not. Do not describe it as live integration.

## Workflow and verification

1. Check working-tree changes and the current remote head. Preserve others' work.
2. Make the smallest complete change using the responsibility map above.
3. Run `npm run build` after JavaScript changes. It checks application/tooling
   JavaScript, relative imports, and original sprite dimensions/checksums.
   Run `npm test` when changing practice simulation or sprite-frame rules.
4. Verify the affected behavior in a browser. For broad runtime refactors, check
   artwork loading, defeat, resurrection, the chicken, keyboard controls, and a
   narrow viewport. Check sound or reduced motion when those paths change.
5. Fix the cause of a failure. Do not hide errors or silently disable features to
   make a check pass. Report any verification limit accurately.
6. For a release, update the version and changelog. Documentation-only changes do
   not need a version bump. Review the final diff for unrelated changes or secrets.
7. Save authorized changes to GitHub. Updates to `main` trigger Cloudflare.
   Respect any user request to avoid publishing. Use the expected remote head when
   updating the branch; never overwrite concurrent work or force-push.
8. When publishing, wait for the Cloudflare check on the matching commit. Inspect
   the live game after runtime changes before claiming it works.

## Commands

- `npm run dev`: serve the game over HTTP at localhost:3000.
- `npm run build`: validate JavaScript, relative imports, and original sprites.
- `npm test`: verify practice simulation, replay, health, and frame rules.
- `npm run deploy`: deploy using an already authorized Cloudflare environment.
- Use the supported managed preview for browser QA in ChatGPT Work.
  ES modules require HTTP; opening `index.html` directly as a file is unsupported.
