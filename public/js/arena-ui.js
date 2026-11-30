import { SCENE } from "./config.js";
import { TRAINING_CHARACTERS } from "./characters.js";

export function createArenaUI() {
  const element = id => document.getElementById(id);
  const canvas = element("arena-world");
  const stage = element("arena-stage");
  const controls = {
    fight: element("fight"), replay: element("replay"), pause: element("pause"),
    skip: element("skip"), speed: element("speed"), sound: element("sound"),
    hat: element("hat-toggle"), opponent: element("opponent")
  };
  const status = element("arena-status");
  const message = element("arena-message");
  const hint = element("arena-hint");
  const log = element("battle-log");
  let lastSignature = "";

  function resize() {
    const available = Math.max(1, Math.floor(element("arena-frame").clientWidth - 18));
    const width = Math.min(SCENE.width, available);
    const scale = Math.max(1, Math.floor(available / SCENE.width));
    canvas.width = width;
    canvas.height = SCENE.height;
    canvas.style.width = `${width * scale}px`;
    canvas.style.height = `${SCENE.height * scale}px`;
    stage.style.width = `${width * scale}px`;
  }

  function update(view, state) {
    const { ready, running, paused, hasBattle, skullHat, speed, sound } = state;
    const signature = [ready, running, paused, hasBattle, skullHat, speed, sound,
      view.actors.wizard.health, view.actors.enemy.health, view.actors.chicken?.health,
      view.actors.enemy.kind, view.history.length, view.finished].join("|");
    if (signature === lastSignature) return;
    lastSignature = signature;

    for (const [id, actor] of Object.entries(view.actors)) {
      const definition = TRAINING_CHARACTERS[actor.kind];
      element(`${id}-name`).textContent = definition.name;
      element(`${id}-hp`).textContent = `${actor.health} / ${definition.maxHealth} HP`;
      if (id !== "chicken") {
        const meter = element(`${id}-health`);
        meter.value = actor.health;
        meter.max = definition.maxHealth;
        meter.setAttribute("aria-label", `${definition.name} health`);
      }
    }
    element("companion").hidden = !view.actors.chicken;
    canvas.setAttribute("aria-label", `Forest battle: your wizard has ${view.actors.wizard.health} health; ${TRAINING_CHARACTERS[view.actors.enemy.kind].name} has ${view.actors.enemy.health} health.`);

    controls.fight.disabled = !ready || running;
    controls.fight.textContent = !ready ? "Loading sprites…" : running ? "Fighting…" : hasBattle ? "Fight again" : "Start battle";
    controls.replay.disabled = !hasBattle || running;
    controls.opponent.disabled = running;
    controls.pause.disabled = !running;
    controls.pause.textContent = paused ? "Resume" : "Pause";
    controls.pause.setAttribute("aria-pressed", String(paused));
    controls.skip.disabled = !running;
    controls.speed.textContent = `${speed}× speed`;
    controls.sound.textContent = sound ? "Sound on" : "Sound off";
    controls.sound.setAttribute("aria-pressed", String(sound));
    controls.hat.setAttribute("aria-pressed", String(skullHat));
    element("hat-label").textContent = skullHat ? "Skull hat on" : "Try skull hat";
    status.textContent = !ready ? "LOADING" : paused ? "PAUSED" : running ? "IN BATTLE" : view.finished ? view.outcome.toUpperCase() : "READY";
    status.dataset.result = view.finished ? view.outcome : "";
    element("battle-count").textContent = hasBattle ? `PRACTICE ${String(state.count).padStart(3, "0")}` : "THE FOREST CLEARING";

    if (view.finished) {
      message.textContent = view.outcome === "victory" ? "A small victory." : view.outcome === "defeat" ? "A learning experience." : "Evenly matched.";
      hint.textContent = view.outcome === "victory" ? "Your wizard lives to make another questionable decision." : "No progress lost. Try another battle.";
    } else if (running) {
      message.textContent = paused ? "Take your time." : "Let the little wizard cook.";
      hint.textContent = paused ? "Resume whenever you’re ready." : "The wizard and chicken fight automatically.";
    } else {
      message.textContent = "A wizard. A chicken. Trouble.";
      hint.textContent = "Choose an opponent and watch the battle unfold.";
    }

    const recent = view.history.slice(-3).reverse();
    const entries = recent.map(event => {
      const row = document.createElement("li");
      const attacker = TRAINING_CHARACTERS[view.actors[event.actorId].kind].name;
      const defender = TRAINING_CHARACTERS[view.actors[event.targetId].kind].name;
      row.textContent = `${attacker} → ${defender}: ${event.damage} damage${event.remainingHealth === 0 ? " · defeated" : ""}`;
      return row;
    });
    log.replaceChildren(...entries);
    if (entries.length === 0) {
      const row = document.createElement("li");
      row.textContent = "Your next very short adventure starts here.";
      log.append(row);
    }
  }

  function error() {
    for (const control of Object.values(controls)) control.disabled = true;
    status.textContent = "LOAD FAILED";
    message.textContent = "The sprites got lost.";
    hint.textContent = "Reload the page to try again.";
    controls.fight.textContent = "Sprites unavailable";
    controls.fight.disabled = true;
  }

  return { canvas, controls, resize, update, error };
}
