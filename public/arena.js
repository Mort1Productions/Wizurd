import { SETTINGS } from "./js/config.js";
import { TRAINING_CHARACTERS } from "./js/characters.js";
import { simulatePractice, samplePractice } from "./js/training.js";
import { createArenaRenderer } from "./js/arena-renderer.js";
import { createArenaUI } from "./js/arena-ui.js";
import { createAudio } from "./js/audio.js";

const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
const ui = createArenaUI();
const renderer = createArenaRenderer(ui.canvas, { reducedMotion: motionPreference.matches });
const audioSettings = { sound_enabled: SETTINGS.sound_enabled };
const audio = createAudio(audioSettings);
const state = { ready: false, running: false, paused: false, hasBattle: false, skullHat: false, speed: 1, sound: SETTINGS.sound_enabled, count: 0 };
let battle;
let elapsed = 0;
let lastTime = null;
let animation = null;
let heard = 0;
let keyboardBattle = false;

function restingView() {
  const opponent = ui.controls.opponent.value;
  const kinds = { wizard: "wizard", enemy: opponent };
  if (SETTINGS.chicken_enabled) kinds.chicken = "chicken";
  return {
    actors: Object.fromEntries(Object.entries(kinds).map(([id, kind]) => [
      id, { id, kind, health: TRAINING_CHARACTERS[kind].maxHealth, action: "idle", actionAt: 0 }
    ])),
    elapsed: performance.now(), history: [], activeEvent: null, finished: false
  };
}

function draw(now) {
  const view = battle ? samplePractice(battle, elapsed) : restingView();
  const justFinished = view.finished && state.running;
  if (view.finished && state.running) {
    state.running = false;
    state.paused = false;
  }
  ui.update(view, state);
  if (justFinished && keyboardBattle) ui.controls.fight.focus({ preventScroll: true });
  if (state.ready) renderer.draw(view, now, state);
  return view;
}

function tick(now) {
  animation = null;
  if (lastTime !== null && state.running && !state.paused) elapsed += Math.max(0, now - lastTime) * state.speed;
  lastTime = now;
  const view = draw(now);
  if (battle && !state.paused && view.history.length > heard) {
    audio.playHit();
    heard = view.history.length;
  }
  if (!document.hidden && !state.paused && (state.running || (!motionPreference.matches && !view.finished))) {
    animation = requestAnimationFrame(tick);
  } else lastTime = null;
}

function startAnimation() {
  if (animation === null && !document.hidden) {
    lastTime = null;
    animation = requestAnimationFrame(tick);
  }
}

function startBattle(event, replay = false) {
  if (!state.ready || state.running) return;
  if (!replay) {
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    battle = simulatePractice(ui.controls.opponent.value, seed, { chickenEnabled: SETTINGS.chicken_enabled });
    state.count++;
  }
  if (!battle) return;
  elapsed = 0;
  heard = 0;
  lastTime = null;
  state.running = true;
  state.paused = false;
  state.hasBattle = true;
  keyboardBattle = event.detail === 0;
  draw(performance.now());
  if (keyboardBattle) ui.controls.pause.focus({ preventScroll: true });
  startAnimation();
}

ui.controls.fight.addEventListener("click", event => startBattle(event));
ui.controls.replay.addEventListener("click", event => startBattle(event, true));
ui.controls.opponent.addEventListener("change", () => {
  battle = null;
  state.hasBattle = false;
  elapsed = 0;
  draw(performance.now());
  startAnimation();
});
ui.controls.pause.addEventListener("click", () => {
  if (!state.running) return;
  state.paused = !state.paused;
  lastTime = null;
  draw(performance.now());
  startAnimation();
});
ui.controls.skip.addEventListener("click", () => {
  if (!battle || !state.running) return;
  elapsed = battle.duration;
  heard = battle.events.length;
  draw(performance.now());
});
ui.controls.speed.addEventListener("click", () => {
  state.speed = state.speed === 1 ? 2 : 1;
  draw(performance.now());
});
ui.controls.sound.addEventListener("click", () => {
  state.sound = !state.sound;
  audioSettings.sound_enabled = state.sound;
  draw(performance.now());
});
ui.controls.hat.addEventListener("click", () => {
  state.skullHat = !state.skullHat;
  draw(performance.now());
});
window.addEventListener("resize", () => { ui.resize(); draw(performance.now()); });
document.addEventListener("visibilitychange", () => {
  if (document.hidden && animation !== null) { cancelAnimationFrame(animation); animation = null; }
  lastTime = null;
  if (!document.hidden) startAnimation();
});
motionPreference.addEventListener("change", () => {
  renderer.setReducedMotion(motionPreference.matches);
  draw(performance.now());
  startAnimation();
});

ui.resize();
draw(performance.now());
renderer.load().then(() => {
  state.ready = true;
  draw(performance.now());
  startAnimation();
}).catch(error => {
  console.error(error);
  ui.error();
});
