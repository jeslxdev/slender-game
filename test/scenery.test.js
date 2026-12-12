import test from "node:test";
import assert from "node:assert/strict";
import { MAPS } from "../src/maps.js";
import { center, furniture, EXIT, SPAWN, PAGES, furnished } from "../src/level.js";
import { createPhysics, TICK, place, WALK } from "../src/physics.js";

for (const map of MAPS.filter(m => ["garagem","nevasca"].includes(m.id))) {
  test(map.title + ": carros preservam o acesso a todas as áreas e objetivos", () => {
    const queue = [map.spawn], seen = new Set([map.spawn.join(",")]);
    assert.ok(map.plan.some(row => row.includes("C")));
    for (const [x,z] of queue) {
      for (const next of [[x+1,z],[x-1,z],[x,z+1],[x,z-1]]) {
        const [a,b] = next, key = next.join(",");
        if (map.plan[b]?.[a] !== "." || seen.has(key)) continue;
        seen.add(key);
        queue.push(next);
      }
    }
    for (const [x,z] of [map.exit, map.enemy, ...map.pages]) assert.ok(seen.has(x+","+z));
    assert.equal(seen.size, map.plan.join("").split(".").length-1);
  });
}

test("Nível 0: arquivos e armários barram a passagem sem esconder as páginas", () => {
  const p = createPhysics();
  for (const [x,z] of [SPAWN,EXIT,...PAGES]) assert.equal(furnished(x,z),false);
  for (const [min,max] of [[.18,.34],[.34,.44]]) {
    const {tx,tz,side:[dx,dz]} = furniture.find(f => f.roll >= min && f.roll < max);
    place(p.player,center(tx),center(tz));
    for (let i=0; i<1/TICK; i++) {
      p.player.velocity.x = -dx*WALK;
      p.player.velocity.z = -dz*WALK;
      p.world.step(TICK);
    }
    const d = (center(tx)-p.player.position.x)*dx + (center(tz)-p.player.position.z)*dz;
    assert.ok(d > .4 && d < 1.05);
  }
});
