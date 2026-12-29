import assert from "node:assert/strict";
import test from "node:test";

globalThis.location = { search: "?mapa=mercado" };
const { createPhysics, place, TICK, SPRINT, WALK } = await import("../src/physics.js");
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

test("Rodovia 47: travessia da antiga barreira, troncos sólidos e oito páginas acessíveis", async () => {
  const { PLAN, SPAWN, EXIT, PAGES, pathBetween, mountPoint } = await import("../src/level.js");
  const { woodland } = await import("../src/highway.js");
  const p = createPhysics();
  assert.equal(createRoadside().cars.length, 6);
  assert.equal(PAGES.length, 8);
  for (const [x, z] of [EXIT, ...PAGES]) {
    assert.ok(pathBetween(SPAWN, [x, z]).length);
    const target = mountPoint(x, z);
    assert.ok(p.clearSight(center(x), center(z), target.x, target.z), [x,z].join(","));
  }
  place(p.player, center(4), center(6));
  run(p, 5, SPRINT);
  assert.ok(p.player.position.z > center(12));
  const tree = woodland(PLAN, center).find(t => t.z > center(22) && t.x > center(20));
  place(p.player, tree.x, tree.z - 1);
  // A cápsula pode deslizar ao redor do tronco, mas nunca por dentro.
  for (let i = 0; i < 45; i++) {
    p.player.velocity.z = WALK;
    p.world.step(TICK);
    assert.ok(Math.hypot(p.player.position.x - tree.x, p.player.position.z - tree.z) > 0.44);
  }
  assert.equal(p.clearSight(tree.x, tree.z - 1, tree.x, tree.z + 1), false);
});

test("as vitrines, geladeiras e seções mantêm livres as portas e os locais das páginas", async()=>{
  const { windows, chillers, aisles, islandNumber }=await import("../src/station.js");
  const { PLAN }=await import("../src/level.js");
  const { SITES }=await import("../src/sites.js");
  for(const [row,cols] of [[12,windows],[19,chillers]]){
    for(const x of cols){
      assert.equal(PLAN[row][x],"B");
      assert.ok(!SITES.some(([a,b])=>a===x && Math.abs(row-b)===1));
    }
  }
  for(const [x] of aisles)for(let z=14;z<=16;z++)assert.equal(PLAN[z][x],"A");
  const pumps=[];
  PLAN.forEach((row,z)=>[...row].forEach((tile,x)=>{
    if(tile==="P")pumps.push(islandNumber(x,z));
  }));
  assert.deepEqual(pumps,[1,2,3,4,5,6,7,8]);
});

test("a passada muda nos dois tapetes e volta ao piso da loja logo depois",async()=>{
  const { stepAt }=await import("../src/foley.js");
  for(const [i,{x,z}] of entrances.entries()){
    const dir=i===0 ? 1 : -1;
    assert.equal(stepAt("market",x,z+dir*.93),"mat");
    assert.equal(stepAt("market",x+1.16,z+dir*.93),"vinyl");
    assert.equal(stepAt("market",x,z+dir*1.7),"vinyl");
    assert.equal(stepAt("office",x,z+dir*.93),"office");
  }
});
