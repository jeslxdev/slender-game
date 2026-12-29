import assert from "node:assert/strict";
import { statSync } from "node:fs";
import test from "node:test";

const { PRODUCTS, STOCK, COLD, IMPULSE, product, priceText, shelfPlan, shelfScale, productParts, plate, tagAt, cellAt, ATLAS, FRONT, CELL, SLOTS, POSTERS } = await import("../src/products.js");
const { ITEMS } = await import("../src/roadside.js");
const { SPEECH, pickLine, thankFor } = await import("../src/clerk.js");
const { default: cues } = await import("../src/clerkCues.js");

test("cada produto tem nome, marca e preço, e a loja cobra o mesmo da etiqueta", () => {
  assert.equal(new Set(PRODUCTS.map(p => p.id)).size, PRODUCTS.length);
  assert.equal(new Set(PRODUCTS.map(p => p.name + p.brand)).size, PRODUCTS.length);
  for (const p of PRODUCTS) assert.ok(p.name && p.brand && p.size && p.price > 0, p.id);
  for (const it of ITEMS) if (it.product) assert.equal(product[it.product].price, it.price, it.id);
  for (const id of [...Object.values(STOCK).flat(), ...COLD, ...IMPULSE]) assert.ok(product[id], id);
  assert.equal(priceText(8), "8,00");
  assert.equal(priceText(11.9), "11,90");
});

test("as prateleiras têm etiqueta certa, cabem no vão e ficam com stock", () => {
  for (const x of [10, 12, 14, 16]) for (const z of [14, 15, 16]) {
    let total = 0;
    for (let level = 0; level < 4; level++) for (const side of [-1, 1]) {
      const { items, tags } = shelfPlan(x, z, level, side);
      assert.equal(tags.length, 3);
      total += items.length;
      for (const { id, slot } of items) {
        assert.ok(slot >= 0 && slot < SLOTS);
        // A etiqueta mais próxima é a do produto que está por cima dela.
        const nearest = tags.reduce((a, b) => Math.abs(a.slot - slot) <= Math.abs(b.slot - slot) ? a : b);
        assert.equal(nearest.id, id);
      }
    }
    assert.ok(total > 30, x + "," + z + ": " + total);
  }
  for (const { id, w, h } of PRODUCTS) {
    const scale = shelfScale(id);
    assert.ok(w * scale <= .3 && h * scale * (id === "sardinha" ? 3 : 1) < .4, id);
  }
});

test("a geometria de cada embalagem usa só a sua célula do atlas", () => {
  const inside = (geo, [x, y, w, h]) => {
    const { uv, position, normal } = geo.attributes;
    assert.ok(geo.index && position && normal);
    for (let i = 0; i < uv.count; i++) {
      const px = uv.getX(i) * ATLAS, py = (1 - uv.getY(i)) * ATLAS;
      assert.ok(px >= x && px <= x + w && py >= y && py <= y + h, [px, py, x, y].join(" "));
      assert.ok(Number.isFinite(position.getX(i) + position.getY(i) + position.getZ(i)));
    }
  };
  assert.ok(FRONT < CELL && PRODUCTS.length <= 32);
  for (const { id, index, h } of Object.values(product)) {
    for (const part of productParts(id)) {
      inside(part, [...cellAt(index), CELL, CELL]);
      part.computeBoundingBox();
      assert.ok(part.boundingBox.min.y > -.01 && part.boundingBox.max.y < h + .02, id);
    }
    inside(plate(.2, .1, tagAt(index)), tagAt(index));
  }
  for (const at of Object.values(POSTERS)) inside(plate(1, 1, [...at, 512, 512]), [...at, 512, 512]);
});

test("todas as falas do atendente têm voz gravada, sem sobreposição", () => {
  const ids = Object.values(SPEECH).flatMap(Object.keys);
  assert.deepEqual(Object.keys(cues), ids);
  let end = 0;
  for (const id of ids) {
    const [start, duration] = cues[id];
    assert.ok(start >= end + .15 && duration > 1 && duration < 9, id);
    end = start + duration;
  }
  // 48 kbit/s: o ficheiro tem de cobrir a última fala.
  const seconds = statSync(new URL("../src/assets/clerk-voice.mp3", import.meta.url)).size / 6000;
  assert.ok(Math.abs(seconds - end) < 1.5, seconds + " / " + end);
});

test("o atendente não repete a fala anterior e responde a cada compra", () => {
  let previous;
  for (let i = 0; i < 60; i++) {
    const { id, text } = pickLine("greet");
    assert.notEqual(id, previous);
    assert.equal(SPEECH.greet[id], text);
    previous = id;
  }
  for (const it of ITEMS) {
    assert.ok(SPEECH[it.id], it.id);
    assert.ok(SPEECH[it.id][thankFor(it.id, () => 0).id]);
    assert.ok(thankFor(it.id, () => .9).text);
  }
});
