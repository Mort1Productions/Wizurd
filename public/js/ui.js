import { SCENE } from "./config.js";
import { WIZARD, wizardHitbox } from "./characters.js";

// DOM updates, labels, accessibility, and responsive canvas positioning.
export function createUI(settings) {
  const canvas = document.querySelector("#world");
  const scene = document.querySelector("#scene");
  const target = document.querySelector("#wizard");
  const restart = document.querySelector("#restart");
  const status = document.querySelector("#status");
  const message = document.querySelector("#message");
  const hint = document.querySelector("#hint");
  const healthValue = document.querySelector("#health-value");
  const healthFill = document.querySelector("#health-fill");
  const statusLabel = document.querySelector("#status-label");
  const caption = document.querySelector("#scene-caption");
  const lowerName = WIZARD.name.toLowerCase();

  document.querySelector("#wizard-name").textContent = WIZARD.name;
  target.setAttribute("aria-label", `Defeat ${lowerName}`);
  if (!settings.chicken_enabled) document.querySelector("footer").textContent = "ONE WIZARD. ONE HIT POINT.";

  function resize(width, height, scale) {
    canvas.width = width;
    canvas.height = height;
    canvas.style.width = `${width * scale}px`;
    canvas.style.height = `${height * scale}px`;
    scene.style.width = `${width * scale}px`;
    scene.style.height = `${height * scale}px`;
    const box = wizardHitbox(width, SCENE.groundY, scale);
    for (const [property, value] of Object.entries(box)) target.style[property] = `${value}px`;
  }

  function renderEncounter(encounter, ready) {
    const { dead, health } = encounter;
    target.disabled = !ready || dead;
    restart.disabled = !ready || !dead || !settings.resurrection_enabled;
    healthValue.textContent = `${health} / ${WIZARD.maxHealth} HP`;
    healthFill.style.width = `${health / WIZARD.maxHealth * 100}%`;
    statusLabel.textContent = dead ? "DEAD" : "ALIVE";
    caption.textContent = dead ? "A TRULY SHORT ADVENTURE" : "THE LAST SPELL";
    status.classList.toggle("is-dead", dead);
    scene.classList.toggle("is-dead", dead);
    canvas.setAttribute("aria-label", dead
      ? `The defeated wizard lies in the forest clearing${settings.chicken_enabled ? ", with a small chicken beside him" : ""}`
      : `A pixel-art wizard${settings.chicken_enabled ? " and a small chicken" : ""} standing in a moonlit forest clearing`);
    message.textContent = dead ? `${WIZARD.name} is dead.` : `Click ${lowerName}.`;
    hint.textContent = dead ? "Well. That was quick." : "One click. One very unfortunate wizard.";
  }

  function showLoadingError() {
    message.textContent = "The wizard got lost.";
    hint.textContent = "Please reload to try loading the artwork again.";
    statusLabel.textContent = "OFFLINE";
  }

  return { canvas, target, restart, frame: document.querySelector(".scene-frame"), resize, renderEncounter, showLoadingError };
}
