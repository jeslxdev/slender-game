// Lugares onde uma página pode aparecer. Cada partida sorteia oito deles e três
// pontos para as pilhas a partir de uma semente. Em grupo, a semente vem do
// servidor, então todos veem o mesmo sorteio.
import { MAP, rng } from "./maps.js";
import { trail, landmarks } from "./highway.js";
import { sceneryPlan } from "./sceneryPlan.js";
import {
  PLAN, PAGES, SPAWN, EXIT, TILE,
  breakerTile, center, free, furnished, mountPoint,
} from "./level.js";

const LIMIT = 24;
const steps = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const apart = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
const wallOf = ([x, z]) => {
  const { yaw } = mountPoint(x, z);
  return [x - Math.round(Math.sin(yaw)), z - Math.round(Math.cos(yaw))];
};

/** Passos a pé de um bloco até todos os outros. */
export function flood(start) {
  const far = new Map([[start.join(","), 0]]), queue = [start];
  for (const [x, z] of queue)
    for (const [dx, dz] of steps) {
      const next = [x + dx, z + dz], key = next.join(",");
      if (!free(...next) || far.has(key)) continue;
      far.set(key, far.get(x + "," + z) + 1);
      queue.push(next);
    }
  return far;
}

const HOME = PAGES.map(([x, z]) => [x, z]);
const walk = flood(SPAWN);

// Os oito lugares originais vêm primeiro: a decoração deles não muda.
export const SITES = (() => {
  const highway = MAP.id === "mercado";
  const { walls, solids } = sceneryPlan();
  const breaker = breakerTile(), exitWall = wallOf(EXIT);
  const options = [];
  PLAN.forEach((row, z) => [...row].forEach((v, x) => {
    const spot = [x, z];
    if (v !== "." || furnished(x, z) || !(walk.get(x + "," + z) >= 4)) return;
    if (apart(spot, breaker) < 2 || apart(spot, EXIT) < 2) return;
    const { partition } = mountPoint(x, z), wall = wallOf(spot);
    if (partition) {
      // Na rodovia não há paredes: quadros de aviso ao longo da trilha.
      if (!highway || !trail(x, z) || steps.some(([dx, dz]) => !free(x + dx, z + dz))) return;
      if (landmarks.some(([a, b]) => Math.hypot(a - x, b - z) < 3)) return;
    } else {
      const solid = PLAN[wall[1]][wall[0]];
      if (highway ? solid !== "B" : solid !== "#") return;
      if (PLAN[z][x - 1] === "B" && PLAN[z][x + 1] === "B") return;
      if (apart(wall, exitWall) < 2 || solids.has(wall.join(","))) return;
      if (walls.has([x, z, wall[0] - x, wall[1] - z].join(","))) return;
    }
    options.push({ spot, rank: ((x * 73856093) ^ (z * 19349663) ^ (x * z * 4049)) >>> 0 });
  }));
  options.sort((a, b) => (a.rank % 9973) - (b.rank % 9973));
  const sites = [...HOME];
  for (const spacing of highway ? [6, 5] : [5, 4])
    for (const { spot } of options)
      if (sites.length < LIMIT && sites.every(s => apart(s, spot) >= spacing)) sites.push(spot);
  return sites;
})();

const reach = SITES.map(flood);
const between = (a, b) => reach[a].get(SITES[b].join(","));

// Tamanho de um percurso razoável: sempre a página mais próxima e depois a saída.
function route(picks) {
  const left = new Set(picks);
  let total = 0, at = null;
  while (left.size) {
    const cost = i => (at === null ? walk.get(SITES[i].join(",")) : between(at, i));
    const next = [...left].reduce((a, b) => (cost(b) < cost(a) ? b : a));
    total += cost(next);
    left.delete(next);
    at = next;
  }
  return total + reach[at].get(EXIT.join(","));
}
const usual = route(HOME.map((_, i) => i));

function shuffled(list, random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function batteryTiles(pages, random) {
  const corners = [], tiles = [];
  PLAN.forEach((row, z) => [...row].forEach((v, x) => {
    if (v !== "." || furnished(x, z) || apart([x, z], SPAWN) < 8) return;
    const exits = steps.filter(([dx, dz]) => free(x + dx, z + dz)).length;
    (exits === 1 ? corners : tiles).push([x, z]);
  }));
  // Três pares, de preferência em becos sem saída, longe das páginas.
  const taken = [...pages, EXIT], spots = [];
  for (const [pool, gap] of [[corners, 5], [tiles, 5], [tiles, 3]])
    for (const tile of shuffled(pool, random)) {
      if (spots.length === 3) break;
      if (taken.some(t => apart(t, tile) < gap)) continue;
      spots.push(tile);
      taken.push(tile);
    }
  // Encostadas num canto do bloco, não no meio do caminho.
  const shift = () => (random() - 0.5) * TILE * 0.7;
  return spots.map(([x, z]) => ({ x: center(x) + shift(), z: center(z) + shift() }));
}

/** Páginas e pilhas de uma partida. Sem semente, as páginas ficam no lugar original. */
export function layout(seed = null) {
  const random = rng(seed ?? 613);
  // Sementes vizinhas começam com números parecidos: descarta os primeiros.
  for (let i = 0; i < 8; i++) random();
  let picks = HOME.map((_, i) => i);
  if (seed !== null) {
    // No Nível 0 a primeira página fica na triagem e ensina a recolher.
    const fixed = MAP.id === "nivel0" ? [0] : [];
    const nearby = SITES.map((s, i) => [walk.get(s.join(",")), i])
      .sort((a, b) => a[0] - b[0]).slice(0, 6).map(s => s[1]);
    let best = Infinity;
    for (let tries = 0; tries < 24 && best > 0.12; tries++) {
      const order = shuffled(SITES.map((_, i) => i).filter(i => !fixed.includes(i)), random);
      // Uma página perto do início; as outras espalhadas pelo mapa.
      const chosen = fixed.length ? [...fixed] : [order.find(i => nearby.includes(i))];
      for (let gap = 8; chosen.length < 8; gap -= 2)
        for (const i of order)
          if (chosen.length < 8 && !chosen.includes(i) && chosen.every(c => between(c, i) >= gap)) chosen.push(i);
      const error = Math.abs(route(chosen) / usual - 1);
      if (error < best) (best = error), (picks = chosen);
    }
    picks = [...fixed, ...shuffled(picks.filter(i => !fixed.includes(i)), random)];
  }
  const pages = picks.map(i => SITES[i]);
  return { pages, batteries: batteryTiles(pages, random), steps: route(picks) };
}
