import test from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { createSlender } from "../src/slender.js";

test("Tentáculos se movem com a figura parada, sem soltar as raízes ou depender do FPS", t => {
  let seed = 23;
  t.mock.method(Math, "random", () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
  const { enemy, pose } = createSlender();
  const arms = enemy.children.filter(mesh => mesh.isSkinnedMesh);
  assert.equal(arms.length, 6);
  function sample(time) {
    pose(0, 0, time, 0.5);
    enemy.updateMatrixWorld(true);
    return arms.map(({ skeleton: { bones } }) => ({
      root: bones[0].getWorldPosition(new Vector3()),
      tip: bones.at(-1).getWorldPosition(new Vector3()),
    }));
  }
  const start = sample(0);
  const end = sample(4);
  const travel = arms.map(() => 0);
  let prev = start;
  for (let frame = 1; frame <= 240; frame++) {
    const current = sample(frame / 60);
    current.forEach(({ root, tip }, i) => {
      assert.deepEqual(root, start[i].root);
      const step = tip.distanceTo(prev[i].tip);
      assert.ok(step < 0.15);
      travel[i] += step;
    });
    prev = current;
  }
  assert.deepEqual(prev, end);
  assert.ok(travel.every(distance => distance > 0.2));
  assert.equal(new Set(travel).size, arms.length);
});
