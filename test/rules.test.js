import test from "node:test";
import assert from "node:assert/strict";
import { LEVELS, addRecord, batteryDrain, chaseRules, levelOf } from "../src/rules.js";
import { pressure } from "../src/haunting.js";
import { SPRINT } from "../src/physics.js";
import { clean } from "../src/settings.js";
import { readingTime } from "../src/reader.js";

test("Normal mantém a perseguição original", () => {
  for (let n = 0; n <= 8; n++) {
    assert.deepEqual(chaseRules(n, true), pressure(n));
    assert.equal(chaseRules(n, false).speed, 1.3 + n * .27);
    assert.equal(chaseRules(n, false).stalk, 24 - n * 2);
  }
  assert.equal(batteryDrain("normal"), 1 / 150);
});

test("Cada dificuldade aperta todas as regras e correr sempre escapa", () => {
  for (const haunted of [true, false])
    for (let n = 1; n <= 8; n++) {
      const [a, b, c] = Object.keys(LEVELS).map(id => chaseRules(n, haunted, id));
      assert.ok(a.speed < b.speed && b.speed < c.speed && c.speed < SPRINT - .1);
      assert.ok(a.repel < b.repel && b.repel < c.repel);
      assert.ok(a.grace > b.grace && b.grace > c.grace && c.grace > .5);
      assert.ok(a.stalk > b.stalk && b.stalk > c.stalk && c.stalk > 3);
    }
  assert.ok(batteryDrain("facil") < batteryDrain("dificil"));
});

test("Dificuldade desconhecida, inclusive da rede, cai em Normal", () => {
  for (const id of [undefined, null, "x", "toString", "__proto__"]) assert.equal(levelOf(id), "normal");
});

test("Recorde separado por mapa e dificuldade", () => {
  let r = addRecord({}, "floresta", "normal", 300);
  assert.ok(r.fresh);
  assert.equal(addRecord(r.records, "floresta", "normal", 320).fresh, false);
  assert.equal(addRecord(r.records, "floresta", "normal", 320).best, 300);
  r = addRecord(r.records, "floresta", "dificil", 400);
  assert.deepEqual(r.records, { floresta: { normal: 300, dificil: 400 } });
  assert.ok(addRecord(null, "garagem", "facil", 10).fresh);
});

test("Opções guardadas são corrigidas antes de usar", () => {
  assert.deepEqual(clean(null), { look: 100, volume: 100, blur: 45, light: 100, level: "normal" });
  assert.deepEqual(clean({ look: 9999, volume: -4, light: "x", level: "dificil" }),
    { look: 250, volume: 0, blur: 45, light: 100, level: "dificil" });
  assert.ok(readingTime("a".repeat(86)) > readingTime("a".repeat(35)));
});
