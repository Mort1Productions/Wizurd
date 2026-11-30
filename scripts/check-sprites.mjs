import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { SPRITE_SHEETS } from "../public/js/characters.js";

const originals = JSON.parse(await readFile(new URL("../docs/sprite-originals.json", import.meta.url), "utf8"));
for (const [key, sheet] of Object.entries(SPRITE_SHEETS)) {
  const file = new URL(sheet.source);
  const bytes = await readFile(file);
  assert.equal(bytes.subarray(1, 4).toString(), "PNG", `${key}: expected PNG`);
  assert.equal(bytes.readUInt32BE(16), sheet.frameWidth * sheet.frames, `${key}: sheet width`);
  assert.equal(bytes.readUInt32BE(20), sheet.frameHeight, `${key}: sheet height`);
  const original = originals.find(item => file.pathname.endsWith("/" + item.file));
  assert.ok(original, `${key}: missing original provenance`);
  assert.equal(createHash("sha256").update(bytes).digest("hex"), original.sha256, `${key}: changed original asset`);
}
assert.equal(Object.keys(SPRITE_SHEETS).length, originals.length, "Every uploaded sprite must be mapped");
console.log(`Validated ${originals.length} original PNGs, frame sizes, and checksums.`);
