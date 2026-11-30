import { SCENE } from "./config.js";
import { SPRITE_SHEETS, drawTrainingCharacter } from "./characters.js";
import { loadImages } from "./sprites.js";
import { IMPACT_MS, ACTION_MS } from "./training.js";

export function createArenaRenderer(canvas, { reducedMotion }) {
  const ctx = canvas.getContext("2d");
  let images;

  function positions(width) {
    return {
      wizard: { x: Math.round(width * .34), y: 155 },
      enemy: { x: Math.round(width * .75), y: 133 },
      chicken: { x: Math.round(width * .34) - 39, y: 171 }
    };
  }

  function shadow(x, y, wide = 13) {
    ctx.fillStyle = "#07170d75";
    ctx.fillRect(x - wide, y - 2, wide * 2, 5);
  }

  function draw(view, now, { skullHat, paused }) {
    if (!images) return;
    const width = canvas.width;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(images.forest, Math.floor((images.forest.width - width) / 2), 0, width, SCENE.height, 0, 0, width, SCENE.height);
    ctx.fillStyle = "rgba(9, 25, 27, .38)";
    ctx.fillRect(0, 0, width, SCENE.height);
    ctx.fillStyle = "#091c2259";
    ctx.fillRect(0, 0, width, 30);
    ctx.fillRect(0, SCENE.height - 25, width, 25);

    const points = positions(width);
    for (const [id, actor] of Object.entries(view.actors)) {
      const point = points[id];
      if (actor.health > 0) shadow(point.x, point.y, id === "chicken" || actor.kind === "bat" ? 8 : 13);
    }

    // Draw in ground-depth order, preserving the top-down art.
    const ordered = Object.entries(view.actors).sort(([a], [b]) => points[a].y - points[b].y);
    for (const [id, actor] of ordered) {
      let { x, y } = points[id];
      if (!reducedMotion && view.activeEvent?.actorId === id && actor.action === "attack") {
        const target = points[view.activeEvent.targetId];
        const age = view.elapsed - actor.actionAt;
        const progress = age <= IMPACT_MS ? age / IMPACT_MS : 1 - (age - IMPACT_MS) / (ACTION_MS - IMPACT_MS);
        const distance = Math.hypot(target.x - x, target.y - y);
        const reach = actor.kind === "wizard" ? 43 : actor.kind === "chicken" ? 22 : 24;
        const amount = Math.sin(Math.max(0, progress) * Math.PI / 2) * Math.max(0, distance - reach);
        x += Math.round((target.x - x) / distance * amount);
        y += Math.round((target.y - y) / distance * amount);
      }
      drawTrainingCharacter(ctx, images, actor, {
        x, y, now: view.elapsed, reducedMotion, skullHat
      });
    }

    const hit = view.activeEvent;
    if (hit && view.elapsed >= hit.impactAt && view.elapsed - hit.impactAt < 400) {
      const point = points[hit.targetId];
      const age = view.elapsed - hit.impactAt;
      ctx.font = "bold 11px monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "#18221f";
      const rise = reducedMotion ? 0 : Math.round(age / 25);
      ctx.fillText(`−${hit.damage}`, point.x + 1, point.y - 50 - rise + 1);
      ctx.fillStyle = hit.targetId === "enemy" ? "#f9df9a" : "#f0aa91";
      ctx.fillText(`−${hit.damage}`, point.x, point.y - 50 - rise);
    }

    if (!reducedMotion && !paused && !view.finished) {
      for (let i = 0; i < 5; i++) {
        const period = (now / 3400 + i / 5) % 1;
        ctx.fillStyle = `rgba(217, 227, 162, ${Math.sin(period * Math.PI) * .5})`;
        ctx.fillRect(Math.round(width * (i + 1) / 6 + Math.sin(now / 2100 + i) * 7),
          Math.round(120 - period * 72), 1, 1);
      }
    }

    if (view.finished) {
      ctx.textAlign = "center";
      ctx.font = "bold 11px monospace";
      ctx.fillStyle = view.outcome === "victory" ? "#ead6a6" : "#e2aa9a";
      ctx.fillText(view.outcome === "victory" ? "VICTORY" : view.outcome === "defeat" ? "DEFEATED" : "A DRAW", width / 2, 43);
    }
  }

  return {
    setReducedMotion(value) { reducedMotion = value; },
    async load() {
      images = await loadImages({
        forest: SCENE.forestImage,
        ...Object.fromEntries(Object.entries(SPRITE_SHEETS).map(([key, sheet]) => [key, sheet.source]))
      });
    },
    draw
  };
}
