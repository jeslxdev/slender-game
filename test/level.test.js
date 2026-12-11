import assert from "node:assert/strict";
import test from "node:test";
import { PLAN, SPAWN, EXIT, PAGES, pathBetween, free } from "../src/level.js";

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

test("os corredores formam uma área conectada para a perseguição", () => {
  PLAN.forEach((row, z) =>
    [...row].forEach((cell, x) => {
      if (cell === "." && (x !== SPAWN[0] || z !== SPAWN[1]))
        assert.ok(pathBetween([x, z], SPAWN).length);
    }),
  );
});
