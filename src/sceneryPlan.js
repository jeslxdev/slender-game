import { MAP } from "./maps.js";
import { PLAN, TILE, PAGES, EXIT, SPAWN, free, center, furnished, breakerTile } from "./level.js";

// Deterministic selection independent of the random streams for gameplay.
export function sceneryPlan() {
  const { kind } = MAP.theme;
  const items = [];
  const solids = new Set();
  const walls = new Set();
  if (kind === "market") {
    // Across the front of the filling station canopy, facing the highway.
    items.push({ model: "letreiro", x: center(13), y: 5.55, z: 8*TILE+.54, yaw: Math.PI, scale: 1 });
    return { items, solids, walls };
  }
  const wild = kind === "forest" || kind === "snow";
  const keep = [EXIT, ...PAGES, breakerTile()];
  const candidates = [];
  const dirs = [[0,1],[1,0],[0,-1],[-1,0]];
  PLAN.forEach((row, z) => [...row].forEach((cell, x) => {
    if (cell !== "#" || keep.some(([a,b]) => Math.abs(a-x)+Math.abs(b-z) <= 1)) return;
    for (const [dx,dz] of dirs) {
      const tx = x+dx, tz = z+dz;
      if (!free(tx,tz) || furnished(tx,tz)) continue;
      const d = Math.hypot(tx-SPAWN[0],tz-SPAWN[1]);
      if (kind === "office" && tx >= 7 && tx <= 11 && tz >= 11 && tz <= 14) continue;
      const score = ((x*73856093 ^ z*19349663 ^ tx*83492791 ^ tz*4049) >>> 0) % 997;
      candidates.push({x,z,dx,dz,d,score});
    }
  }));
  const [limit, spacing] = { office:[14,5], garage:[12,5], snow:[5,8], forest:[18,4] }[kind];
  const chosen = [];
  // Place one near the starting area, then distribute the rest across the map.
  candidates.sort((a,b) => a.d-b.d || a.score-b.score);
  function place({x,z,dx,dz,score}) {
    if (items.length >= limit || chosen.some(([i,j]) => Math.hypot(x-i,z-j) < spacing)) return;
    const model = wild ? (kind === "snow" ? "estacao" : "tronco")
      : ((items.length + Number(kind === "office")) % 2 ? "coletor" : "exaustor");
    const offset = wild ? 0 : TILE/2;
    const scale = kind === "forest" ? .8+.2*(score/997) : 1;
    items.push({ model, x:center(x)+dx*offset, y:0, z:center(z)+dz*offset,
      yaw:Math.atan2(dx,dz), scale });
    chosen.push([x,z]);
    solids.add(x+","+z);
    walls.add([x+dx,z+dz,-dx,-dz].join(","));
  }
  if (candidates.length) place(candidates[0]);
  candidates.sort((a,b) => a.score-b.score).forEach(place);
  return { items, solids, walls };
}
