import test from "node:test";
import assert from "node:assert/strict";
import { WALK, SPRINT, TICK } from "../src/physics.js";
import {
  freshStamina,
  sprintSpeed,
  updateStamina,
  READY_AT,
} from "../src/stamina.js";

function advance(stamina, speed, seconds) {
  for (let i = 0; i < Math.round(seconds / TICK); i++)
    updateStamina(stamina, speed, TICK);
}

test("andar e pressionar corrida sem sair do lugar preservam o fôlego", () => {
  const stamina = freshStamina();
  for (const speed of [0, WALK * 0.5, WALK]) advance(stamina, speed, 15);
  assert.equal(stamina.reserve, 1);
  const fast = freshStamina();
  advance(fast, SPRINT, 2);
  advance(stamina, (SPRINT + WALK) / 2, 2);
  assert.ok(fast.reserve < stamina.reserve && stamina.reserve < 1);
});

test("a corrida desacelera, chega à exaustão e só destrava aos 35%", () => {
  const stamina = freshStamina();
  let slowed = false;
  for (let i = 0; i < 15 / TICK && !stamina.exhausted; i++) {
    const speed = sprintSpeed(stamina);
    slowed ||= speed < SPRINT && speed > WALK;
    updateStamina(stamina, speed, TICK);
  }
  assert.ok(slowed && stamina.exhausted);
  assert.equal(stamina.reserve, 0);
  advance(stamina, 0, 1.5);
  assert.equal(stamina.reserve, 0);
  while (stamina.reserve < READY_AT) {
    assert.equal(sprintSpeed(stamina), WALK);
    updateStamina(stamina, 0, TICK);
  }
  assert.ok(!stamina.exhausted && sprintSpeed(stamina) > WALK);
});

test("o repouso recupera fôlego mais rápido que caminhar após o intervalo", () => {
  const idle = freshStamina();
  advance(idle, SPRINT, 3);
  const walk = { ...idle },
    before = idle.reserve;
  advance(idle, 0, 0.8);
  advance(walk, WALK, 0.8);
  assert.equal(idle.reserve, before);
  advance(idle, 0, 1);
  advance(walk, WALK, 1);
  assert.ok(idle.reserve > walk.reserve && walk.reserve > before);
  advance(idle, 0, 30);
  assert.equal(idle.reserve, 1);
});
