import test from "node:test";
import assert from "node:assert/strict";
import { ROOMS, colour, impulse } from "../src/space.js";

test("Som atrás é mais escuro que à frente, e a parede abafa mais", () => {
  const ear = { x: 0, z: 0, yaw: 0 };
  const hz = (x, z, muffled) => colour(ear, { x, z, muffled }).hz;
  assert.ok(hz(0, -5) > hz(5, 0) && hz(5, 0) > hz(0, 5));
  assert.equal(hz(5, 0), hz(-5, 0));
  assert.ok(hz(0, -5, true) < hz(0, 5) / 4);
  assert.ok(colour(ear, { x: 5, z: 0 }).pan > .5 && colour(ear, { x: -5, z: 0 }).pan < -.5);
  assert.ok(Math.abs(colour(ear, { x: 0, z: 5 }).pan) < 1e-9);
  // Virar para o som troca os papéis.
  assert.ok(colour({ x: 0, z: 0, yaw: Math.PI }, { x: 0, z: 5 }).hz > 17000);
});

test("Cada lugar tem um eco próprio, com energia igual e fim em silêncio", () => {
  const tail = kind => {
    const [a, b] = impulse(kind, 8000);
    assert.ok(a.every(Number.isFinite));
    assert.ok(Math.abs(a.reduce((s, v) => s + v * v, 0) - 1) < 1e-3);
    assert.ok(Math.abs(a.at(-1)) < 1e-3);
    assert.notDeepEqual(a, b);
    return a.length;
  };
  const lengths = Object.keys(ROOMS).map(tail);
  assert.equal(Math.max(...lengths), tail("garage"));
  assert.equal(Math.min(...lengths), tail("snow"));
});
