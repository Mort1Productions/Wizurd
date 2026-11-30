import { SCENE } from "./config.js";
import { WIZARD, drawChicken, drawWizard } from "./characters.js";

// World drawing, image loading, and effects. Character drawing lives in characters.js.
export function createRenderer(canvas, { reducedMotion, settings }) {
  const ctx = canvas.getContext("2d");
  const images = {};

  function loadImage(name, source) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => { images[name] = image; resolve(); };
      image.onerror = () => reject(new Error(`Unable to load ${name}`));
      image.src = source;
    });
  }

  function pixelRing(cx, cy, radiusX, radiusY, color, step = 8) {
    ctx.fillStyle = color;
    for (let degree = 0; degree < 360; degree += step) {
      const angle = degree * Math.PI / 180;
      ctx.fillRect(Math.round(cx + Math.cos(angle) * radiusX), Math.round(cy + Math.sin(angle) * radiusY), 2, 2);
    }
  }

  function draw(encounter, now, hover) {
    const width = canvas.width;
    const { height, groundY } = SCENE;
    const { dead, deathTime, startTime } = encounter;
    const elapsed = now - startTime;
    const age = dead ? now - deathTime : 0;
    const cx = Math.floor(width / 2);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(images.forest, Math.floor((images.forest.width - width) / 2), 0, width, height, 0, 0, width, height);
    ctx.fillStyle = "rgba(8, 26, 30, .48)";
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = "rgba(7, 20, 19, .30)";
    ctx.fillRect(0, 0, width, 20);
    ctx.fillRect(0, height - 30, width, 30);
    pixelRing(cx, groundY + 1, 38, 12, dead ? "#596249" : "#a7bb7470");
    pixelRing(cx, groundY + 1, 44, 15, dead ? "#59624950" : "#a7bb7440", 16);
    ctx.fillStyle = "#08181180";
    ctx.fillRect(cx - 17, groundY - 2, 34, 6);
    if (settings.chicken_enabled) drawChicken(ctx, cx, groundY);
    drawWizard(ctx, images.wizard, encounter, { cx, groundY, now, reducedMotion, hover });

    if (!dead && !reducedMotion) {
      for (let i = 0; i < 6; i++) {
        const period = (elapsed / 2300 + i / 6) % 1;
        const x = cx + Math.round(Math.sin(i * 3.1 + elapsed / 2100) * (27 + i * 4));
        const y = groundY + 13 - Math.round(period * 76);
        ctx.fillStyle = `rgba(206, 223, 135, ${Math.sin(period * Math.PI) * .6})`;
        ctx.fillRect(x, y, 1, 2);
      }
    }

    if (dead && age < 850 && !reducedMotion) {
      const progress = age / 850;
      for (let i = 0; i < 20; i++) {
        const angle = i * Math.PI * 2 / 20;
        const x = cx + Math.cos(angle) * progress * (30 + i % 5 * 5);
        const y = groundY - 31 + Math.sin(angle) * progress * 35 - progress * 25;
        ctx.fillStyle = i % 3 ? `rgba(190, 149, 239, ${1 - progress})` : `rgba(255, 228, 155, ${1 - progress})`;
        ctx.fillRect(Math.round(x), Math.round(y), i % 2 + 2, i % 2 + 2);
      }
    }
  }

  return {
    load: () => Promise.all([
      loadImage("wizard", WIZARD.image),
      loadImage("forest", SCENE.forestImage)
    ]),
    draw
  };
}
