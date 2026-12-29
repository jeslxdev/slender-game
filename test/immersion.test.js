import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { addScenery, adaptiveScale, pixelRatio } from "../src/rendering.js";
import {
  lighterRefill,
  breakerTrim,
  curledPage,
  serviceDoor,
} from "../src/details.js";
import {
  chooseTarget,
  exitAction,
  focusTime,
  interactionPoints,
} from "../src/interaction.js";

test("resolução reage a carga contínua, respeita o teto e recupera a nitidez", () => {
  const sample = adaptiveScale();
  const run = (ms, n) => {
    let result;
    for (let i = 0; i < n; i++) result = sample(ms);
    return result;
  };
  assert.equal(run(50, 10), 1);
  assert.equal(sample(2000), 1);
  assert.equal(run(40, 40), 0.9);
  assert.equal(run(40, 200), 0.7);
  assert.equal(run(16, 299), 0.7);
  assert.equal(sample(16), 0.8);
  assert.equal(run(16, 900), 1);
  assert.equal(pixelRatio(3840, 2160, 2, 1), 0.5);
  assert.equal(pixelRatio(640, 360, 1, 0.7), 0.7);
});

for (const multiDraw of [false, true]) {
  test("setores mantêm todos os triângulos com multi-draw " + multiDraw, () => {
    const scene = new T.Scene();
    const parts = Array.from({ length: 160 }, (_, i) =>
      new T.BoxGeometry().translate(i % 2 ? 60 : 3, 0, 2 + (i % 7)),
    );
    parts.push(new T.IcosahedronGeometry(1).translate(3, 0, 4));
    addScenery(scene, new T.MeshBasicMaterial(), parts, multiDraw);
    assert.equal(scene.children.length, multiDraw ? 1 : 2);
    if (multiDraw) assert.equal(scene.children[0].instanceCount, 2);
    assert.equal(
      scene.children.reduce((n, m) => n + m.geometry.index.count / 3, 0),
      160 * 12 + 20,
    );
    assert.equal(parts.length, 0);
  });
}

test("detalhes rígidos usam uma malha por objeto e as folhas curvam para fora", () => {
  for (const model of [serviceDoor(), lighterRefill(), breakerTrim()]) {
    assert.ok(model.isMesh && !Array.isArray(model.material));
    assert.equal(
      model.geometry.attributes.color.count,
      model.geometry.attributes.position.count,
    );
    model.geometry.computeBoundingSphere();
    assert.ok(Number.isFinite(model.geometry.boundingSphere.radius));
  }
  const paper = curledPage(1);
  paper.computeBoundingBox();
  assert.ok(paper.boundingBox.min.z > 0 && paper.boundingBox.max.z > 0.05);
});

test("mira prioriza o centro, respeita obstáculos e ignora itens recolhidos", () => {
  const points = interactionPoints(
    {
      notes: [{ position: { x: 0, z: -1.7 } }],
      batteries: [{ position: { x: 1, z: -1 } }],
      breaker: { x: 0, z: -3 },
      door: { x: 0, z: 1 },
    },
    null,
  );
  const s = {
    points,
    x: 0,
    z: 0,
    yaw: 0,
    power: true,
    pages: new Set(),
    batteries: new Set(),
    physics: { clearSight: () => true },
  };
  assert.equal(chooseTarget(s), 0);
  s.physics.clearSight = (x, z, tx) => tx !== 0;
  assert.equal(chooseTarget(s), "bat-0");
  s.physics.clearSight = () => true;
  s.pages.add(0);
  s.batteries.add(0);
  assert.equal(chooseTarget(s), null);
  s.yaw = Math.PI;
  assert.equal(chooseTarget(s), "exit");
  s.dead = true;
  assert.equal(chooseTarget(s), null);
});

test("o foco decai aos poucos sem aumentar quando se perde a mira", () => {
  assert.equal(focusTime(0.5, true, 0.125), 0.625);
  assert.equal(focusTime(0.5, false, 0.1), 0.25);
  assert.equal(focusTime(0.1, false, 0.2), 0);
});

test("a saída respeita a energia, o combustível e as páginas", () => {
  const s = {
    power: false,
    pages: new Set(),
    errands: { gallon: 2, fueled: false },
  };
  assert.match(exitAction(false, s), /sem energia/);
  assert.match(exitAction(true, s), /Abastecer/);
  s.errands.fueled = true;
  assert.match(exitAction(true, s), /Inspecionar/);
  s.pages = new Set([0, 1, 2, 3, 4, 5, 6, 7]);
  assert.match(exitAction(true, s), /Fugir/);
  s.power = true;
  assert.match(exitAction(false, s), /Abrir/);
});
