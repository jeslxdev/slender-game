import test from "node:test";
import assert from "node:assert/strict";
import { Group, PerspectiveCamera } from "three";
import { haunting, pressure } from "../src/haunting.js";
import { SPRINT } from "../src/physics.js";

test("Nível 0: três páginas seguras e pressão crescente até a saída", () => {
  for (let n = 0; n <= 8; n++) {
    const current = pressure(n);
    assert.equal(current.harmless, n <= 3);
    if (n <= 4) continue;
    const last = pressure(n - 1);
    assert.ok(current.speed > last.speed && current.speed < SPRINT);
    assert.ok(current.repel > last.repel);
    assert.ok(current.stalk < last.stalk && current.grace < last.grace);
  }
});

for (const aspect of [0.55, 1.6, 2.35]) {
  test("Aparição periférica sem atravessar paredes, aspecto " + aspect, () => {
    const camera = new PerspectiveCamera(69, aspect, 0.05, 86);
    camera.position.y = 1.58;
    const enemy = new Group();
    const s = {
      time: 0, x: 0, z: 0, pages: new Set([1, 2, 3]), interference: 0,
      physics: { clearSight: () => false },
    };
    const haunt = haunting();
    const frame = time => {
      s.time = time;
      return haunt(s, { camera, enemy, pose() {} }, { effect() {}, step() {} });
    };
    frame(7);
    frame(7.1);
    assert.equal(enemy.visible, false);
    s.physics.clearSight = () => true;
    frame(8);
    assert.ok(frame(8.2) > 0);
    assert.equal(enemy.visible, true);
    const head = enemy.position.clone().setY(1.8);
    assert.ok(Math.abs(head.clone().project(camera).x) > 0.78);
    camera.lookAt(head);
    frame(8.3);
    assert.equal(enemy.visible, false);
    assert.equal(frame(11), 0);
  });
}

test("Alucinações tardias não reposicionam nem escondem o perseguidor", () => {
  const enemy = new Group(), haunt = haunting();
  enemy.position.set(3, 0, 4);
  const s = { pages: new Set([1, 2, 3, 4]), interference: 0, time: 7 };
  const sounds = [];
  for (const time of [7, 7.3, 7.8, 8.3, 10]) {
    s.time = time;
    haunt(s, { enemy }, { step: kind => sounds.push(kind) });
  }
  assert.deepEqual(sounds, ["office", "office", "office"]);
  assert.deepEqual(enemy.position.toArray(), [3, 0, 4]);
  assert.equal(enemy.visible, true);
});
