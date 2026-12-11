import assert from "node:assert/strict";
import test from "node:test";
import {
  createPhysics,
  place,
  drive,
  grounded,
  TICK,
  WALK,
  SPRINT,
  steerAroundBoards,
} from "../src/physics.js";
import { center, mountPoint } from "../src/level.js";

test("a cápsula cai sob gravidade e repousa no chão", () => {
  const { world, player } = createPhysics();
  place(player, center(1), center(1), 0.8);
  world.step(TICK);
  assert.ok(player.velocity.y < 0);
  for (let i = 0; i < 150; i++) world.step(TICK);
  assert.ok(grounded(world, player));
  assert.ok(Math.abs(player.position.y - player.height / 2) < 0.002);
});

test("acelera, muda de direção e freia sem inverter instantaneamente", () => {
  const { world, player } = createPhysics();
  function tick(v) {
    drive(player, v, 0, 18);
    world.step(TICK);
  }
  tick(WALK);
  assert.ok(player.velocity.x > 0 && player.velocity.x < WALK);
  for (let i = 0; i < 25; i++) tick(WALK);
  assert.ok(Math.abs(WALK - player.velocity.x) < 0.01);
  tick(-WALK);
  assert.ok(player.velocity.x > 0 && player.velocity.x < WALK);
  for (let i = 0; i < 20; i++) tick(0);
  assert.ok(Math.abs(player.velocity.x) < 0.001);
});

test("desliza na parede e para no canto mesmo correndo em diagonal", () => {
  const { world, player } = createPhysics();
  place(player, center(1), 5);
  const speed = SPRINT / Math.sqrt(2);
  for (let i = 0; i < 180; i++) {
    drive(player, -speed, -speed, 18);
    world.step(TICK);
  }
  assert.ok(Math.abs(player.position.x - 3.87) < 0.01);
  assert.ok(Math.abs(player.position.z - 3.87) < 0.01);
  for (let i = 0; i < 45; i++) {
    drive(player, speed, -speed, 18);
    world.step(TICK);
  }
  assert.ok(player.position.x > 4.75);
  assert.ok(Math.abs(player.position.z - 3.87) < 0.01);
});

test("o quadro bloqueia a corrida e o perseguidor consegue contorná-lo", () => {
  const { world, player, enemy, clearSight } = createPhysics();
  const board = mountPoint(8, 13);
  assert.equal(clearSight(board.x, board.z - 1, board.x, board.z + 1), false);
  assert.equal(clearSight(board.x, board.z + 1, board.x, board.z), true);
  place(player, board.x, board.z + 1.4);
  for (let i = 0; i < 150; i++) {
    drive(player, 0, -SPRINT, 18);
    world.step(TICK);
  }
  assert.ok(
    player.position.z > board.z + 0.2 && player.position.z < board.z + 0.45,
  );
  place(enemy, board.x, board.z - 1.2);
  const dest = board.z + 1.5;
  for (let i = 0; i < 360; i++) {
    const p = enemy.position;
    const [x, z] = steerAroundBoards(p.x, p.z, board.x, dest);
    const dx = x - p.x,
      dz = z - p.z,
      scale = Math.min(1 / TICK, 2 / Math.max(0.001, Math.hypot(dx, dz)));
    drive(enemy, dx * scale, dz * scale, 28);
    world.step(TICK);
  }
  assert.ok(
    Math.hypot(enemy.position.x - board.x, enemy.position.z - dest) < 0.05,
  );
});
