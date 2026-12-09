# Prototype 0.3 artwork

The built-in image generator created new raster artwork using the supplied
wizard, chicken, and orc sheets as visual references. All fourteen original
uploads in `public/assets/sprites/` retain their original bytes and dimensions.

## Generation briefs

- **Sprite atlas:** match the reference sprites' chunky low-resolution pixel
  style, dark outlines, muted forest palette, simple highlights, transparent
  background, and consistent three-quarter view. Use a regular 4×4 grid with
  separate padded cells. Row 1: goblin idle, windup, slash, hurt. Row 2: teal
  slime idle, squash, leap, puddle. Row 3: wooden gold-and-purple chest closed,
  half open, glowing open, empty. Row 4: purple star hat, crystal staff, plum
  robe, crescent amulet. No words, labels, UI, or watermark.
- **Forest camp:** matching wide pixel-art clearing with a small cottage in the
  upper left, trees around the edges, a low ruined stone wall, mushrooms,
  understated vegetation, and a large open center for animated characters.
  Three-quarter top-down view, muted greens and earthy purples, readable dark
  outlines. No characters, words, interface, or watermark.
- **Boots:** a pair of moss-green fantasy adventurer boots as a small inventory
  sprite. Match the supplied sprites' chunky pixels, dark outline, simple muted
  highlights, and three-quarter view. Centered with generous transparent padding.
  No words, extra objects, interface, or watermark.

## Engine exports

| File | Dimensions | Use |
| --- | --- | --- |
| `public/assets/generated/sprite-atlas-v3.png` | 128 × 128 | 16 cells of 32 × 32 |
| `public/assets/generated/forest-camp-v3.png` | 400 × 225 | Camp and battle backdrop |
| `public/assets/generated/boots-v3.png` | 32 × 32 | Boots inventory icon |

The generated originals were exported at engine resolution using nearest-neighbor
downscaling, preserving transparency. This matches the runtime pixel grid and
reduces download size. Original uploaded sprites were not processed. Canvas and
CSS disable smoothing; world scaling uses whole integers. Atlas cells and
original directional groups are explicit in `public/js/app/art.js` and
`public/js/characters.js`.

The camp uses the original wizard/chicken. New goblin and slime frames provide
matching enemies. New chest and equipment sprites serve the reward reveal and
inventory. The original uploaded skull hat is worn when a hat is equipped.
