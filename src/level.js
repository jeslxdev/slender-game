import { MAP, rng } from "./maps.js";

// Each traversable tile is one bay of the current map (see maps.js).
export const PLAN = MAP.plan;
export const TILE = 3.6;
export const HEIGHT = 3.15;
export const SPAWN = MAP.spawn;
export const EXIT = MAP.exit;
export const ENEMY_START = MAP.enemy;
export const PAGES = MAP.pages;
export const free = (x, z) => PLAN[z]?.[x] === ".";
export const center = (n) => (n + 0.5) * TILE;
const directions = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
export function pursuitTiles(start, pages) {
  const nearest = pages >= 5 ? 4 : 6;
  let frontier = [start];
  const seen = new Set([start.join(",")]),
    choices = [];
  for (let steps = 1; steps <= nearest + 3; steps++) {
    const next = [];
    for (const [x, z] of frontier)
      for (const [dx, dz] of directions) {
        const nx = x + dx,
          nz = z + dz,
          key = nx + "," + nz;
        if (!free(nx, nz) || seen.has(key)) continue;
        seen.add(key);
        next.push([nx, nz]);
        if (steps >= nearest && Math.hypot(nx - start[0], nz - start[1]) >= 3)
          choices.push([nx, nz]);
      }
    frontier = next;
  }
  return choices;
}
export function pathBetween(start, end) {
  const queue = [start],
    prev = new Map([[start.join(","), null]]);
  for (let i = 0; i < queue.length; i++) {
    const [x, z] = queue[i];
    if (x === end[0] && z === end[1]) {
      const path = [];
      let key = end.join(",");
      while (prev.get(key) !== null) {
        path.push(key.split(",").map(Number));
        key = prev.get(key);
      }
      return path.reverse();
    }
    for (const [dx, dz] of directions) {
      const nx = x + dx,
        nz = z + dz,
        key = nx + "," + nz;
      if (free(nx, nz) && !prev.has(key)) {
        prev.set(key, x + "," + z);
        queue.push([nx, nz]);
      }
    }
  }
  return [];
}
export function mountPoint(x, z) {
  // Interior partitions carry the notes in the few open-plan bays.
  for (const [dx, dz] of [
    [0, -1],
    [1, 0],
    [-1, 0],
    [0, 1],
  ]) {
    if (!free(x + dx, z + dz) && PLAN[z + dz]?.[x + dx] !== "L")
      return {
        x: center(x) + dx * (TILE / 2 - 0.035),
        z: center(z) + dz * (TILE / 2 - 0.035),
        yaw: Math.atan2(-dx, -dz),
        partition: false,
      };
  }
  if (PLAN[z+1]?.[x] === "L")
    return { x: center(x), z: center(z) + 0.7, yaw: Math.PI, partition: true };
  return { x: center(x), z: center(z) - 0.7, yaw: 0, partition: true };
}

// Uma lista determinística para geometria, colisões e reserva dos pontos de interação.
export const furniture = [];
if (MAP.id === "nivel0") {
  const random = rng(977);
  PLAN.forEach((row,z) => [...row].forEach((tile,x) => {
    if (tile !== "#") return;
    const side = directions.find(([dx,dz]) => free(x+dx,z+dz));
    if (!side || random() >= .35) return;
    const roll = random(), tx = x+side[0], tz = z+side[1];
    if ([SPAWN, EXIT, ...PAGES].some(([a,b]) => a === tx && b === tz)) return;
    furniture.push({x,z,side,roll,tx,tz});
  }));
}
export const furnished = (x,z) => furniture.some(f => f.tx === x && f.tz === z);

// Shared by the game and Blender so both reserve the same wall.
export function breakerTile() {
  const pick = rng(389),
    options = [];
  PLAN.forEach((row, z) =>
    [...row].forEach((v, x) => {
      const d = Math.abs(x - SPAWN[0]) + Math.abs(z - SPAWN[1]);
      if (v !== "." || furnished(x,z) || d < 5 || d > 10) return;
      if (PAGES.some(([a, b]) => Math.abs(a - x) + Math.abs(b - z) < 2)) return;
      if (!mountPoint(x, z).partition) options.push([x, z]);
    }),
  );
  return options.length
    ? options[Math.floor(pick() * options.length)]
    : SPAWN;
}
