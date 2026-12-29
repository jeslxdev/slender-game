import { roadLights } from "./roadside.js";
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
    for (const {x,z} of roadLights) items.push({model:"transformador",x,y:0,z,yaw:0,scale:1});
    return { items, solids, walls };
  }
  if (kind === "office") {
    // The two risers terminate the pipe runs. Both fans exhaust through
    // the south perimeter of the maintenance bay, away from the archive.
    for (const [tx,tz,model] of [[9,19,"coletor"],[17,19,"coletor"],
        [10,23,"exaustor"],[21,23,"exaustor"]]) {
      items.push({model,x:center(tx),y:0,z:(tz+1)*TILE,yaw:Math.PI,scale:1});
      solids.add(tx+","+(tz+1));
      walls.add([tx,tz,0,1].join(","));
    }
    return {items,solids,walls};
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
      const score = ((x*73856093 ^ z*19349663 ^ tx*83492791 ^ tz*4049) >>> 0) % 997;
      candidates.push({x,z,dx,dz,d,score});
    }
  }));
  const [limit, spacing] = { garage:[12,5], snow:[5,8], forest:[18,4] }[kind];
  const chosen = [];
  // Place one near the starting area, then distribute the rest across the map.
  candidates.sort((a,b) => a.d-b.d || a.score-b.score);
  function place({x,z,dx,dz,score}) {
    if (items.length >= limit || chosen.some(([i,j]) => Math.hypot(x-i,z-j) < spacing)) return;
    const model = wild ? (kind === "snow" ? "estacao" : "tronco")
      : (items.length % 2 ? "coletor" : "exaustor");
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
  // Space overhead silhouettes along occupied corridors, avoiding objectives.
  const spans = [];
  const middle = [];
  PLAN.forEach((row,z)=>[...row].forEach((cell,x)=>{
    if(cell!=="." || furnished(x,z) || keep.some(([a,b])=>Math.abs(a-x)+Math.abs(b-z)<=1)) return;
    if(kind==="garage" && z%6===3) return;
    const across = PLAN[z][x-1]==="#" && PLAN[z][x+1]==="#";
    const along = PLAN[z-1]?.[x]==="#" && PLAN[z+1]?.[x]==="#";
    if(wild && !across && !along) return;
    middle.push({x,z,yaw:along?Math.PI/2:0,rank:(x*91+z*173+x*z*47)%311});
  }));
  for (const {x,z,yaw} of middle.sort((a,b)=>a.rank-b.rank)){
    if(spans.length >= (wild?10:18)) break;
    if(spans.some(([a,b])=>Math.hypot(a-x,b-z)<4)) continue;
    spans.push([x,z]);
    items.push({model:wild?"galho":"eletrocalha",x:center(x)+Math.sin(yaw)*.79,
      y:0,z:center(z)+Math.cos(yaw)*.79,yaw,scale:1});
  }
  return { items, solids, walls };
}
