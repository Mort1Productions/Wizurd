import { spriteSheet, frameAt, drawSprite } from "./sprites.js";

// Character definitions, artwork, hitboxes, and character animations live here.
export const WIZARD = Object.freeze({
  name: "The wizard",
  maxHealth: 1,
  image: new URL("../assets/wizard.png", import.meta.url).href,
  frameWidth: 32,
  frameHeight: 32,
  frameCount: 5,
  frameDuration: 190,
  drawScale: 2,
  bobDuration: 380,
  fallDuration: 330,
  hitbox: { x: -42, y: -78, width: 84, height: 88 }
});

export const CHICKEN = Object.freeze({
  xOffset: -80,
  yOffset: -21,
  drawScale: 2,
  colors: { w: "#f5eed5", g: "#c5c7ac", y: "#efb44d", r: "#c6604d", k: "#263530" },
  pixels: [
    ".........rr.....",
    "........rrrr....",
    "........wwww....",
    "..w....wwwkwy...",
    "..ww..wwwwwwyy..",
    "...wwwwwwwwwr...",
    "...wwwwwgwww....",
    "..wwwwwggwww....",
    "..wwwwgggwww....",
    "...wwwwwwww.....",
    "....wwwwww......",
    ".....y..y.......",
    "....yy..yy......"
  ]
});

export function wizardHitbox(width, groundY, scale) {
  return {
    left: Math.floor(width / 2 + WIZARD.hitbox.x) * scale,
    top: (groundY + WIZARD.hitbox.y) * scale,
    width: WIZARD.hitbox.width * scale,
    height: WIZARD.hitbox.height * scale
  };
}

export function drawChicken(ctx, cx, groundY) {
  const x = cx + CHICKEN.xOffset;
  const y = groundY + CHICKEN.yOffset;
  ctx.fillStyle = "#08181180";
  ctx.fillRect(x + 4, y + 24, 22, 5);
  CHICKEN.pixels.forEach((row, py) => {
    for (let px = 0; px < row.length; px++) {
      const color = CHICKEN.colors[row[px]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x + px * CHICKEN.drawScale, y + py * CHICKEN.drawScale, CHICKEN.drawScale, CHICKEN.drawScale);
    }
  });
}

export function drawWizard(ctx, image, encounter, { cx, groundY, now, reducedMotion, hover }) {
  const elapsed = now - encounter.startTime;
  const age = encounter.dead ? now - encounter.deathTime : 0;
  const fall = encounter.dead ? (reducedMotion ? 1 : Math.min(1, age / WIZARD.fallDuration)) : 0;
  const frame = encounter.dead || reducedMotion ? 0 : Math.floor(elapsed / WIZARD.frameDuration) % WIZARD.frameCount;
  const bob = encounter.dead || reducedMotion ? 0 : Math.floor(elapsed / WIZARD.bobDuration) % 2;
  const spriteWidth = WIZARD.frameWidth * WIZARD.drawScale;
  const spriteHeight = WIZARD.frameHeight * WIZARD.drawScale;

  ctx.save();
  ctx.translate(cx, groundY - 3 + fall * 2);
  ctx.rotate(fall * Math.PI / 2);
  if (encounter.dead) {
    ctx.globalAlpha = 1 - fall * .3;
    ctx.filter = fall >= 1 ? "grayscale(.85) brightness(.70)" : "none";
  } else if (hover) {
    ctx.filter = "brightness(1.16)";
  }
  ctx.drawImage(image, frame * WIZARD.frameWidth, 0, WIZARD.frameWidth, WIZARD.frameHeight,
    -spriteWidth / 2, -spriteHeight + 3 - bob, spriteWidth, spriteHeight);
  if (encounter.dead && age < 90 && !reducedMotion) {
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = "rgba(248, 241, 200, .45)";
    ctx.fillRect(-28, -60, 56, 64);
  }
  ctx.restore();
}

/** Uploaded sprite originals. See docs/SPRITES.md for cell sizes and directions. */
export const SPRITE_SHEETS = Object.freeze({
  playerIdle: spriteSheet("sPlayer_strip12.png", 16, 24, 12, { frameMs: 160 }),
  playerAttack: spriteSheet("sPlayerAttackSlash_strip16.png", 48, 52, 16, { pivotY: 38, frameMs: 110 }),
  playerHurt: spriteSheet("sPlayerHurt_strip4.png", 16, 24, 4),
  chickenIdle: spriteSheet("sChicken_strip4.png", 13, 14, 4, { frameMs: 150 }),
  chickenAttack: spriteSheet("sChickenAttack_strip6.png", 14, 14, 6, { frameMs: 75 }),
  chickenDie: spriteSheet("sChickenDie_strip6.png", 16, 14, 6, { frameMs: 90 }),
  orcIdle: spriteSheet("sOrc_strip5.png", 32, 32, 5, { pivotY: 27, frameMs: 150 }),
  orcAttack: spriteSheet("sOrcAttack_strip6.png", 32, 32, 6, { pivotY: 27, frameMs: 75 }),
  orcAttackRed: spriteSheet("sOrcAttack_strip5.png", 32, 32, 5, { pivotY: 27, frameMs: 90 }),
  orcHurt: spriteSheet("sOrcHurt_strip5.png", 32, 32, 5, { pivotY: 27, frameMs: 65 }),
  orcDie: spriteSheet("sOrcDie_strip5.png", 32, 32, 5, { pivotY: 27, frameMs: 110 }),
  batIdle: spriteSheet("sBat_strip3.png", 16, 16, 3, { pivotY: 13, frameMs: 95 }),
  batDie: spriteSheet("sBatDie_strip7.png", 16, 16, 7, { pivotY: 13, frameMs: 80 }),
  skullHat: spriteSheet("sHatSkull.png", 32, 32, 1)
});

export const TRAINING_CHARACTERS = Object.freeze({
  wizard: { name: "Your wizard", maxHealth: 30, damage: [6, 9], idle: "playerIdle", attack: "playerAttack", hurt: "playerHurt" },
  chicken: { name: "Chicken", maxHealth: 10, damage: [2, 4], idle: "chickenIdle", attack: "chickenAttack", die: "chickenDie" },
  orc: { name: "Forest orc", maxHealth: 39, damage: [7, 10], idle: "orcIdle", attack: "orcAttack", hurt: "orcHurt", die: "orcDie" },
  bat: { name: "Cave bat", maxHealth: 29, damage: [6, 9], idle: "batIdle", attack: "batIdle", die: "batDie" }
});

export function drawTrainingCharacter(ctx, images, actor, { x, y, now, reducedMotion, skullHat = false }) {
  const definition = TRAINING_CHARACTERS[actor.kind];
  const age = Math.max(0, now - actor.actionAt);
  let key = definition[actor.action] || definition.idle;
  if (actor.action === "attack" && actor.kind === "orc" && actor.variant) key = "orcAttackRed";
  if (actor.action === "die" && !definition.die) key = definition.hurt || definition.idle;
  const sheet = SPRITE_SHEETS[key];
  if (actor.action === "die" && definition.die && (reducedMotion || age >= sheet.frames * sheet.frameMs)) return;

  let options = { loop: actor.action === "idle" || (actor.kind === "bat" && actor.action !== "die"), reducedMotion };
  if (actor.kind === "wizard") {
    if (actor.action === "idle") options = { ...options, start: 0, count: 3 };
    else if (actor.action === "attack") options = { ...options, start: 0, count: 4 };
    else options = { ...options, start: 0, count: 1 };
  }
  const frame = frameAt(sheet, age, options);
  ctx.save();
  if (actor.action === "hurt" && !reducedMotion) ctx.filter = "brightness(1.5)";
  if (actor.action === "die" && !definition.die) {
    const fall = reducedMotion ? 1 : Math.min(1, age / 330);
    ctx.translate(Math.round(x), Math.round(y));
    ctx.rotate(fall * Math.PI / 2);
    ctx.filter = "grayscale(.85) brightness(.7)";
    x = 0; y = 0;
  }
  const hat = skullHat && actor.kind === "wizard";
  if (hat) {
    // Replace only the original hat area; keep the face, beard, and body visible.
    const headY = y + (key === "playerAttack" ? 25 - 38 : 11 - 24) * 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - 70, headY, 140, 120);
    ctx.clip();
    drawSprite(ctx, images[key], sheet, frame, x, y);
    ctx.restore();
    drawSprite(ctx, images.skullHat, SPRITE_SHEETS.skullHat, 0, x, headY);
  } else {
    drawSprite(ctx, images[key], sheet, frame, x, y);
  }
  ctx.restore();
}
