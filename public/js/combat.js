import { WIZARD } from "./characters.js";

// Encounter state and rules. No DOM, drawing, audio, or database work here.
export function createEncounter(now) {
  return { health: WIZARD.maxHealth, dead: false, deathTime: 0, startTime: now };
}

export function defeatWizard(encounter, now) {
  if (encounter.dead) return false;
  encounter.health = 0;
  encounter.dead = true;
  encounter.deathTime = now;
  return true;
}

export function resurrectWizard(encounter, now) {
  if (!encounter.dead) return false;
  encounter.health = WIZARD.maxHealth;
  encounter.dead = false;
  encounter.deathTime = 0;
  encounter.startTime = now;
  return true;
}
