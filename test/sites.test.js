import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

// O mapa é escolhido ao carregar os módulos: um processo por mapa.
const script = `
  globalThis.location = { search: "?mapa=" + process.argv[1] };
  const { SITES, layout } = await import("./src/sites.js");
  const L = await import("./src/level.js");
  const { createPhysics } = await import("./src/physics.js");
  const physics = createPhysics();
  const seen = SITES.map(([x, z]) => {
    const p = L.mountPoint(x, z), out = .05;
    return physics.clearSight(L.center(x), L.center(z), p.x + Math.sin(p.yaw) * out, p.z + Math.cos(p.yaw) * out);
  });
  const draws = Array.from({ length: 150 }, (_, i) => layout(1766600000000 + i));
  const blocked = L.PLAN.map(row => [...row]);
  console.log(JSON.stringify({
    sites: SITES, seen, draws, home: layout(), again: layout(1766600000000),
    pages: L.PAGES.map(p => p.slice(0, 2)), spawn: L.SPAWN, exit: L.EXIT, tile: L.TILE,
    reach: SITES.map(s => L.pathBetween(L.SPAWN, s).length), blocked,
  }));`;
const load = async id => JSON.parse((await promisify(execFile)(process.execPath,
  ["--input-type=module", "-e", script, id], { maxBuffer: 1 << 26 })).stdout);

for (const id of ["nivel0", "mercado", "floresta", "nevasca", "garagem"]) {
  test("Sorteio de páginas e pilhas: " + id, async () => {
    const m = await load(id);
    assert.ok(m.sites.length >= 20);
    assert.ok(m.seen.every(Boolean), "página tapada por um obstáculo");
    assert.ok(m.reach.every(n => n > 0));
    assert.deepEqual(m.home.pages, m.pages);
    // A mesma semente dá a mesma partida a todos os jogadores do grupo.
    assert.deepEqual(m.again, m.draws[0]);
    const used = new Set();
    for (const { pages, batteries, steps } of m.draws) {
      assert.equal(new Set(pages.map(String)).size, 8);
      assert.equal(batteries.length, 3);
      for (const { x, z } of batteries)
        assert.equal(m.blocked[Math.floor(z / m.tile)][Math.floor(x / m.tile)], ".");
      assert.ok(Math.abs(steps / m.home.steps - 1) < .4, "percurso desequilibrado: " + steps);
      pages.forEach(p => used.add(String(p)));
    }
    assert.equal(used.size, m.sites.length, "há lugares que nunca saem");
    assert.ok(new Set(m.draws.map(d => d.pages.join("|"))).size > 145, "partidas repetidas");
    if (id === "nivel0") assert.ok(m.draws.every(d => String(d.pages[0]) === String(m.pages[0])));
  });
}
