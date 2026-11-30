# Sprite analysis and integration

The fourteen PNGs supplied on 2026-11-30 are copied byte-for-byte into
`public/assets/sprites/`. No recolouring, resizing, cropping, or re-encoding is
applied to the files. Drawing selects source cells and uses integer scaling with
smoothing disabled. Original SHA-256 checksums are in `sprite-originals.json`.

| Original file | Whole sheet | Cell | Frames | Use |
| --- | --- | --- | --- | --- |
| sPlayer_strip12.png | 192 × 24 | 16 × 24 | 12 | Wizard idle, 3 frames per direction |
| sPlayerAttackSlash_strip16.png | 768 × 52 | 48 × 52 | 16 | Wizard slash, 4 frames per direction |
| sPlayerHurt_strip4.png | 64 × 24 | 16 × 24 | 4 | Directional hurt poses |
| sChicken_strip4.png | 52 × 14 | 13 × 14 | 4 | Chicken idle |
| sChickenAttack_strip6.png | 84 × 14 | 14 × 14 | 6 | Chicken attack |
| sChickenDie_strip6.png | 96 × 14 | 16 × 14 | 6 | Chicken death |
| sOrc_strip5.png | 160 × 32 | 32 × 32 | 5 | Orc idle |
| sOrcAttack_strip6.png | 192 × 32 | 32 × 32 | 6 | Orc attack |
| sOrcAttack_strip5.png | 160 × 32 | 32 × 32 | 5 | Red attack variant |
| sOrcHurt_strip5.png | 160 × 32 | 32 × 32 | 5 | Orc hurt |
| sOrcDie_strip5.png | 160 × 32 | 32 × 32 | 5 | Orc death |
| sBat_strip3.png | 48 × 16 | 16 × 16 | 3 | Bat wing cycle and attack lunge |
| sBatDie_strip7.png | 112 × 16 | 16 × 16 | 7 | Bat death |
| sHatSkull.png | 32 × 32 | 32 × 32 | 1 | Optional cosmetic hat |

## Alignment and animation

Visual inspection shows directional groups, not one twelve/sixteen-frame action.
The player idle and slash groups are right, up, left, down. Hurt poses are right,
down, left, up. The arena currently uses the right-facing player.

The player's feet use pivot (8, 24) for idle/hurt and (24, 38) for the larger slash
sheet. Using the sheet's bottom edge for slash would make the character jump when
attacking. Orc sheets use (16, 27). The three chicken sheets each use their own
cell centre and a shared foot baseline.

There is no supplied player-death sheet or separate bat-attack sheet. Player
defeat uses a rotated hurt pose, and the bat attacks using its wing animation and
a lunge. Supplied death animations play once, then disappear. Reduced-motion
presentation uses static action poses and omits lunges, falling motion, drifting
particles, and floating damage movement. Pause freezes the battle timeline.

The skull-hat toggle is a local cosmetic preview. The renderer clips the original
hat region and aligns the skull hat to the head during idle, slash, and hurt.
It does not award equipment, change stats, or save inventory.

## Code ownership

- Definitions, pivots, character stats, drawing: `public/js/characters.js`.
- Generic sheet slicing, frames, image loading: `public/js/sprites.js`.
- Seeded practice simulation and replay sampling: `public/js/training.js`.
- World rendering and presentation effects: `public/js/arena-renderer.js`.
- Arena DOM, controls, labels: `public/js/arena-ui.js`.
- Arena input and timing: `public/arena.js`.
- Original click test: `public/click-test.html` and `public/game.js`.

`npm run build` checks every original's dimensions and checksum in addition to
JavaScript syntax and import paths. `npm test` checks simulation and frame rules.
Practice runs are browser-local, do not grant rewards, and do not touch Supabase.
