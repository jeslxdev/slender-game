import { MAPS } from "../src/maps.js";
import { TILE, HEIGHT } from "../src/level.js";

const maps = MAPS.map(({ id, title, plan, pages, spawn, exit }) => ({
  id, title, plan, pages, spawn, exit,
}));
console.log(JSON.stringify({ tile: TILE, height: HEIGHT, maps }));
