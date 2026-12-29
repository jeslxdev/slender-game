import test from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { figureMesh, figureParts, openMouth, softBox } from "../src/figures.js";
import { model } from "../src/survivor.js";

// Malha íntegra: índices válidos, normais unitárias e faces viradas para fora.
function check(geometry) {
  const { position, normal } = geometry.attributes, index = geometry.index.array;
  assert.ok(index.length > 0 && index.length % 3 === 0);
  const [a, b, c, n] = Array.from({ length: 4 }, () => new Vector3());
  let agree = 0;
  for (let i = 0; i < index.length; i += 3) {
    for (let k = 0; k < 3; k++) assert.ok(index[i + k] < position.count);
    a.fromBufferAttribute(position, index[i]);
    b.fromBufferAttribute(position, index[i + 1]).sub(a);
    c.fromBufferAttribute(position, index[i + 2]).sub(a);
    n.fromBufferAttribute(normal, index[i]);
    assert.ok(Math.abs(n.length() - 1) < .02);
    if (b.cross(c).dot(n) >= 0) agree++;
  }
  assert.ok(agree / (index.length / 3) > .97, "faces invertidas");
  geometry.computeBoundingBox();
  return geometry.boundingBox;
}

test("carros, bomba e cadeira chegam inteiros, com uma peça por material", () => {
  const sizes = { sedan: [4.6, 1.5, 1.9], wagon: [4.6, 1.6, 1.9], pump: [.9, 2, .8], chair: [.7, 1.1, .7] };
  for (const [name, size] of Object.entries(sizes)) {
    const parts = figureParts(name);
    assert.ok(parts.length >= 2, name);
    assert.equal(new Set(parts.map((p) => p.slot)).size, parts.length);
    const box = parts.map((p) => check(p.geometry)).reduce((a, b) => a.union(b));
    box.getSize(new Vector3()).toArray().forEach((v, i) =>
      assert.ok(Math.abs(v - size[i]) < .3, `${name}: ${v} em vez de ${size[i]}`));
    // A bomba assenta na ilha de concreto, a 25 cm do chão.
    assert.ok(Math.abs(box.min.y - (name === "pump" ? .25 : 0)) < .03, name + " fora do chão");
  }
});

test("personagens e equipamento descompactam sem perder a forma", () => {
  assert.ok(Math.abs(check(figureMesh("slenderBody")).min.y) < .01);
  for (const name of ["clerk", "clerkHead"]) check(figureMesh(name));
  check(figureMesh("slenderHead", 1e-5));
  for (const name of ["portrait","hand","relaxed","lid"]) check(model(name).geometry);
  const lighter=check(model("case").geometry);
  assert.ok(Math.abs(lighter.max.y-.064)<.002);
  assert.ok(Math.abs(lighter.min.y+.033)<.002);
});

test("a caixa macia mantém as medidas e os 24 vértices", () => {
  const geometry = softBox(1, .5, .8, .03);
  assert.equal(geometry.attributes.position.count, 24);
  assert.deepEqual(check(geometry).getSize(new Vector3()).toArray().map((v) => +v.toFixed(4)), [1, .5, .8]);
});

test("a boca do atendente abre só o queixo, sem mexer nos olhos nem no boné", () => {
  const head = openMouth(figureMesh("clerkHead").rotateY(Math.PI));
  const { position } = head.attributes, [open] = head.morphAttributes.position;
  let moved = 0;
  for (let i = 0; i < position.count; i++) {
    if (!open.getY(i)) continue;
    moved++;
    assert.ok(open.getY(i) < 0 && open.getY(i) >= -.05);
    assert.ok(position.getY(i) < -.02 && position.getZ(i) < .021);
  }
  assert.ok(moved > 30 && moved < position.count / 2, String(moved));
});
