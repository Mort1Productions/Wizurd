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
