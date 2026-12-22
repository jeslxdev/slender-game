import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

// Each process selects one map through the same URL mechanism as the game.
if (process.argv[2]) {
  globalThis.location = {search: "?mapa="+process.argv[2]};
  const { MAP } = await import("../src/maps.js");
  const { sceneryPlan } = await import("../src/sceneryPlan.js");
  const { id, title, plan, pages, spawn, exit } = MAP;
  console.log(JSON.stringify({id,title,plan,pages,spawn,exit,items:sceneryPlan().items}));
} else {
  const { MAPS } = await import("../src/maps.js");
  const { TILE, HEIGHT } = await import("../src/level.js");
  const maps = MAPS.map(({id}) => JSON.parse(
    execFileSync(process.execPath,[fileURLToPath(import.meta.url), id],{encoding:"utf8"})
  ));
  console.log(JSON.stringify({tile:TILE,height:HEIGHT,maps}));
}
