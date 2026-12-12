import assert from "node:assert/strict";
import test from "node:test";

globalThis.location = { search: "?mapa=mercado" };
const { createPhysics, place, TICK, SPRINT } = await import("../src/physics.js");
const { center, TILE } = await import("../src/level.js");
const { entrances, createRoadside } = await import("../src/roadside.js");

function run(p, seconds, speed) {
  let rings = 0;
  for (let i = 0; i < seconds / TICK; i++) {
    p.player.velocity.z = speed;
    if (p.slideDoors(TICK)) rings++;
    p.world.step(TICK);
  }
  return rings;
}

test("Rodovia 47: paredes, prateleiras, balcão, bombas e carros impedem passagem", () => {
  const p = createPhysics();
  for (const [x, z, depth] of [[12, 12, TILE], [10, 14, TILE], [10, 18, 1.42], [9, 8, 2.44], [5, 4, 1.84]]) {
    place(p.player, center(x), center(z) - 3);
    run(p, 1, SPRINT);
    assert.ok(p.player.position.z < center(z) - depth / 2, [x, z].join(","));
  }
  const { clerk, cars, pumps } = createRoadside();
  for (const target of [clerk, ...cars, pumps[0]])
    assert.ok(p.clearSight(target.x, target.z - 1.8, target.x, target.z));
});

for (const [index, { x, z }] of entrances.entries()) {
  test("Porta " + index + ": abre nos dois sentidos, mantém o vão livre e fecha", () => {
    const p = createPhysics();
    const door = p.doors[index];
    const through = () => p.clearSight(x, z - 1, x, z + 1);
    assert.equal(through(), false);
    for (const direction of [1, -1]) {
      place(p.player, x, z - direction * 3);
      assert.equal(run(p, 0.66, direction * SPRINT), 1);
      assert.equal(run(p, 2, 0), 0);
      assert.equal(door.open, 1);
      assert.ok(through());
      run(p, 0.8, direction * SPRINT);
      assert.ok((p.player.position.z - z) * direction > 3);
      run(p, 2, 0);
      assert.equal(door.open, 0);
      assert.equal(through(), false);
    }
  });
}
