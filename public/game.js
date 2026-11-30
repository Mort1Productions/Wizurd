import { SCENE, SETTINGS } from "./js/config.js";
import { createEncounter, defeatWizard, resurrectWizard } from "./js/combat.js";
import { createRenderer } from "./js/renderer.js";
import { createUI } from "./js/ui.js";
import { createAudio } from "./js/audio.js";

// Thin entry point: connect input, state, rendering, and the animation lifecycle.
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const encounter = createEncounter(performance.now());
const ui = createUI(SETTINGS);
const renderer = createRenderer(ui.canvas, { reducedMotion, settings: SETTINGS });
const audio = createAudio(SETTINGS);
let ready = false;
let hover = false;
let raf = null;

function draw(now) {
  if (ready) renderer.draw(encounter, now, hover);
}

function resize() {
  const available = Math.floor(ui.frame.clientWidth - 14);
  const scale = Math.max(1, Math.floor(available / SCENE.width));
  const width = Math.min(SCENE.width, available);
  ui.resize(width, SCENE.height, scale);
  draw(performance.now());
}

function animate(now) {
  draw(now);
  if (!encounter.dead || (!reducedMotion && now - encounter.deathTime < 1000)) {
    raf = requestAnimationFrame(animate);
  } else {
    raf = null;
  }
}

function startAnimation() {
  if (raf === null) raf = requestAnimationFrame(animate);
}

function defeat(event) {
  const now = performance.now();
  if (!ready || !defeatWizard(encounter, now)) return;
  ui.renderEncounter(encounter, ready);
  audio.playHit();
  if (event.detail === 0) ui.restart.focus({ preventScroll: true });
  draw(now);
  startAnimation();
}

function resurrect() {
  const now = performance.now();
  if (!ready || !SETTINGS.resurrection_enabled || !resurrectWizard(encounter, now)) return;
  ui.renderEncounter(encounter, ready);
  ui.target.focus({ preventScroll: true });
  draw(now);
  startAnimation();
}

ui.target.addEventListener("click", defeat);
ui.target.addEventListener("pointerenter", () => { hover = true; });
ui.target.addEventListener("pointerleave", () => { hover = false; });
ui.restart.addEventListener("click", resurrect);
window.addEventListener("resize", resize);
document.addEventListener("visibilitychange", () => {
  if (document.hidden && raf !== null) { cancelAnimationFrame(raf); raf = null; }
  else if (!document.hidden && ready) startAnimation();
});

ui.renderEncounter(encounter, ready);
resize();
renderer.load().then(() => {
  ready = true;
  ui.renderEncounter(encounter, ready);
  resize();
  startAnimation();
}).catch(() => ui.showLoadingError());
