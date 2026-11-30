import test from "node:test";
import assert from "node:assert/strict";
import { simulatePractice, samplePractice, TURN_MS } from "../public/js/training.js";
import { frameAt } from "../public/js/sprites.js";
import { SPRITE_SHEETS, TRAINING_CHARACTERS } from "../public/js/characters.js";

test("a saved seed produces the same full replay", () => {
  assert.deepEqual(simulatePractice("orc", 42), simulatePractice("orc", 42));
  assert.notDeepEqual(simulatePractice("orc", 42).events, simulatePractice("orc", 43).events);
});

test("practice battles conserve HP, stop defeated actors, and reach a bounded result", () => {
  const seen = new Set();
  for (const opponent of ["orc", "bat"]) {
    for (let seed = 0; seed < 200; seed++) {
      const battle = simulatePractice(opponent, seed);
      const health = Object.fromEntries(Object.entries(battle.actors).map(([id, actor]) => [id, actor.health]));
      for (const event of battle.events) {
        assert.ok(health[event.actorId] > 0, "defeated actors cannot attack");
        assert.ok(health[event.targetId] > 0, "defeated targets cannot be attacked");
        const damage = TRAINING_CHARACTERS[battle.actors[event.actorId].kind].damage;
        assert.ok(event.damage >= damage[0] && event.damage <= damage[1]);
        health[event.targetId] = Math.max(0, health[event.targetId] - event.damage);
        assert.equal(event.remainingHealth, health[event.targetId]);
      }
      assert.ok(battle.events.length <= 90);
      assert.ok(battle.duration < 90000);
      const expected = health.enemy === 0 ? "victory" : health.wizard === 0 ? "defeat" : "draw";
      assert.equal(battle.outcome, expected);
      const final = samplePractice(battle, battle.duration);
      assert.equal(final.finished, true);
      for (const [id, hp] of Object.entries(health)) assert.equal(final.actors[id].health, hp);
      seen.add(battle.outcome);
    }
  }
  assert.ok(seen.has("victory") && seen.has("defeat"), "exercise both win and loss paths");
});

test("replay does not reveal damage before its impact or mutate stored events", () => {
  const battle = simulatePractice("orc", 42);
  const saved = structuredClone(battle);
  const first = battle.events[0];
  const before = samplePractice(battle, first.impactAt - 1);
  const after = samplePractice(battle, first.impactAt);
  assert.equal(before.actors.enemy.health, battle.actors.enemy.health);
  assert.equal(after.actors.enemy.health, first.remainingHealth);
  assert.equal(before.history.length, 0);
  assert.equal(after.history.length, 1);
  samplePractice(battle, battle.duration);
  assert.deepEqual(battle, saved);
});

test("death poses persist through the end and past the replay duration", () => {
  const battle = simulatePractice("orc", 1);
  const last = battle.events.at(-1);
  assert.equal(last.remainingHealth, 0);
  assert.equal(samplePractice(battle, last.impactAt).actors[last.targetId].action, "die");
  assert.deepEqual(samplePractice(battle, battle.duration + TURN_MS), samplePractice(battle, battle.duration));
});

test("the chicken can be disabled and unknown opponents are rejected", () => {
  const battle = simulatePractice("bat", 2, { chickenEnabled: false });
  assert.equal(battle.actors.chicken, undefined);
  assert.ok(battle.events.every(event => event.actorId !== "chicken" && event.targetId !== "chicken"));
  assert.throws(() => simulatePractice("missing", 2), /Unknown/);
});

test("direction groups loop independently and death animations clamp", () => {
  const idle = SPRITE_SHEETS.playerIdle;
  assert.equal(frameAt(idle, idle.frameMs * 4, { count: 3 }), 1);
  assert.equal(frameAt(SPRITE_SHEETS.playerAttack, 5000, { count: 4, loop: false }), 3);
  for (const key of ["chickenDie", "orcDie", "batDie"]) {
    const sheet = SPRITE_SHEETS[key];
    assert.equal(frameAt(sheet, 5000, { loop: false }), sheet.frames - 1);
    assert.equal(frameAt(sheet, 0, { loop: false, reducedMotion: true }), sheet.frames - 1);
  }
});
