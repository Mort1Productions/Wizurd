import { TRAINING_CHARACTERS } from "./characters.js";

export const TURN_MS = 780;
export const IMPACT_MS = 330;
export const ACTION_MS = 460;

function randomSource(seed) {
  let state = seed >>> 0;
  return () => {
    state += 0x6D2B79F5;
    let value = state;
    value = Math.imul(value ^ value >>> 15, value | 1);
    value ^= value + Math.imul(value ^ value >>> 7, value | 61);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}

// Local practice only. These results never grant persistent progression or loot.
export function simulatePractice(opponent, seed, { chickenEnabled = true } = {}) {
  if (!["orc", "bat"].includes(opponent)) throw new Error("Unknown practice opponent");
  if (!Number.isInteger(seed)) throw new Error("A practice replay needs an integer seed");
  const random = randomSource(seed);
  const kinds = { wizard: "wizard", enemy: opponent };
  if (chickenEnabled) kinds.chicken = "chicken";
  const actors = Object.fromEntries(Object.entries(kinds).map(([id, kind]) => [
    id, { id, kind, health: TRAINING_CHARACTERS[kind].maxHealth }
  ]));
  const health = Object.fromEntries(Object.entries(actors).map(([id, actor]) => [id, actor.health]));
  const events = [];
  let round = 0;

  function strike(actorId, targetId) {
    if (health[actorId] <= 0 || health[targetId] <= 0) return;
    const actor = actors[actorId];
    const [min, max] = TRAINING_CHARACTERS[actor.kind].damage;
    const damage = min + Math.floor(random() * (max - min + 1));
    health[targetId] = Math.max(0, health[targetId] - damage);
    const at = 380 + events.length * TURN_MS;
    events.push({
      actorId, targetId, damage, remainingHealth: health[targetId], at,
      impactAt: at + IMPACT_MS, round, variant: round % 2 === 0
    });
  }

  while (health.wizard > 0 && health.enemy > 0 && round < 30) {
    round++;
    strike("wizard", "enemy");
    if (chickenEnabled && health.chicken > 0) strike("chicken", "enemy");
    if (health.enemy > 0) {
      const target = chickenEnabled && health.chicken > 0 && random() < .45 ? "chicken" : "wizard";
      strike("enemy", target);
    }
  }
  const outcome = health.enemy <= 0 ? "victory" : health.wizard <= 0 ? "defeat" : "draw";
  return {
    seed, opponent, actors, events, outcome,
    duration: events.at(-1).impactAt + 1000
  };
}

export function samplePractice(battle, elapsed) {
  const time = Math.max(0, Math.min(elapsed, battle.duration));
  const actors = Object.fromEntries(Object.entries(battle.actors).map(([id, actor]) => [
    id, { ...actor, action: "idle", actionAt: 0, variant: false }
  ]));
  let activeEvent = null;
  const history = [];

  for (const event of battle.events) {
    if (event.at > time) break;
    if (time < event.at + TURN_MS) activeEvent = event;
    if (time < event.at + ACTION_MS) {
      actors[event.actorId].action = "attack";
      actors[event.actorId].actionAt = event.at;
      actors[event.actorId].variant = event.variant;
    }
    if (time >= event.impactAt) {
      const target = actors[event.targetId];
      target.health = event.remainingHealth;
      if (target.health === 0) {
        target.action = "die";
        target.actionAt = event.impactAt;
      } else if (time < event.impactAt + 300) {
        target.action = "hurt";
        target.actionAt = event.impactAt;
      }
      history.push(event);
    }
  }
  return { actors, elapsed: time, finished: time >= battle.duration, outcome: battle.outcome, activeEvent, history };
}
