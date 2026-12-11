# Changelog

## 0.3.2 — 2026-12-11

- Added sequential viewing of today's unwatched battles and refresh at daily reset.
- Prevented overlapping background refresh requests.
- Allowed account access if artwork fails to load.
- Added collection notifications for dismissed loot reveals and clarified equipment timing.
- No backend or shared database changes.


## 0.3.1 — 2026-12-11

- Added optional spoiler-free battle history and 4× replay speed.
- Added collection filters, visible fighting-style explanations and numbered podium ranks.
- Clarified that the camp badge displays level, not account age.
- No backend or shared database changes.


## 0.3.0 — 2026-12-09

- Replaced the home page with a concise online Camp, Arena, Collection, and Ranking.
- Added ten real prototype logins, optional names on entry, and saved name changes.
- Added server-owned daily upgrades, three snapshot duels, goblin/slime fallback,
  unopened win chests, and strict higher-power automatic equipment replacement.
- Added a once-daily hunt, unranked practice, fighting styles, and saved replays
  with pause, speed, skip, and replay controls.
- Generated matching goblin, slime, chest, equipment, and forest camp art using the
  supplied sprites as references. Preserved all fourteen original sprite files.
- Added an isolated Wizurd custom-auth gateway and hourly daily-processing job
  without changing Mortplash or shared Supabase Auth settings.
- Added secure HttpOnly sessions, claim ownership checks, bounded JSON requests,
  and rollback-only backend verification. Equal-speed initiative is seeded fairly.
- Preserved the local 0.2 arena at `practice.html` and original `click-test.html`.

## 0.2.0 — 2026-11-30

- Integrated all fourteen supplied sprite PNGs without changing their original bytes.
- Added explicit animation cells, directional groups, and aligned sprite pivots.
- Added a local practice arena with wizard/chicken versus orc or bat battles.
- Added pause, resume, skip, deterministic replay, speed, and sound controls.
- Added a cosmetic skull-hat preview with no saved equipment or stat changes.
- Preserved the original wizard click test at `click-test.html`.
- Added sprite checksum/dimension validation and meaningful battle/replay tests.
- Kept login, daily progression, rewards, and Supabase integration out of this playtest.

## 0.1.1 — 2026-11-30

- Added AGENTS.md with focused file ownership and Mortplash protection rules.
- Split characters, combat state, settings, rendering, UI, and audio into ES modules.
- Preserved the wizard, chicken, defeat, and resurrection behavior.
- Expanded build validation to all JavaScript modules and relative import paths.
- Added a discussion draft for the proposed online daily-battle game.
