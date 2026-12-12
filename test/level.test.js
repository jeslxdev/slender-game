import assert from "node:assert/strict";
import test from "node:test";
import {
  PLAN,
  SPAWN,
  EXIT,
  PAGES,
  pathBetween,
  pursuitTiles,
  free,
} from "../src/level.js";

test("oito páginas distintas e a saída são alcançáveis a partir do início", () => {
  assert.equal(PAGES.length, 8);
  assert.equal(new Set(PAGES.map(([x, z]) => x + "," + z)).size, 8);
  for (const [x, z] of [...PAGES, EXIT]) {
    const path = pathBetween(SPAWN, [x, z]);
    assert.deepEqual(path.at(-1), [x, z]);
    let last = SPAWN;
    for (const point of path) {
      assert.ok(free(...point));
      assert.equal(
        Math.abs(last[0] - point[0]) + Math.abs(last[1] - point[1]),
        1,
      );
      last = point;
    }
  }
});

test("há locais de reaparição a uma distância segura em todas as alas", () => {
  for (let z = 0; z < PLAN.length; z++)
    for (let x = 0; x < PLAN[z].length; x++) {
      if (!free(x, z)) continue;
      for (const pages of [1, 8]) {
        const choices = pursuitTiles([x, z], pages);
        assert.ok(choices.length > 0);
        assert.ok(choices.every(([a, b]) => Math.hypot(a - x, b - z) >= 3));
        const steps = pathBetween([x, z], choices[0]).length,
          nearest = pages >= 5 ? 4 : 6;
        assert.ok(steps >= nearest && steps <= nearest + 3);
      }
    }
});

test("os corredores formam uma área conectada para a perseguição", () => {
  PLAN.forEach((row, z) =>
    [...row].forEach((cell, x) => {
      if (cell === "." && (x !== SPAWN[0] || z !== SPAWN[1]))
        assert.ok(pathBetween([x, z], SPAWN).length);
    }),
  );
});
