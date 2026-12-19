import test from "node:test";
import assert from "node:assert/strict";
import { intake } from "../src/intake.js";
import { TILE, SPAWN, center, PAGES, EXIT, mountPoint } from "../src/level.js";

test("triagem mantém o centro dos corredores e as interações livres",()=>{
  const pieces=[];
  const add={};
  for (const type of ["tilt","box","cyl","limb","card"])
    add[type]=(...values)=>pieces.push({type,values});
  const m=new Proxy({}, {get:(_,k)=>k});
  const breaker=mountPoint(11,13);
  intake(add,m,breaker,text=>text);
  const labels=pieces.filter(o=>o.type==="card");
  assert.equal(labels.length,2);
  assert.equal(labels[0].values[2],center(SPAWN[0]));
  const reserved=[breaker, ...[EXIT,...PAGES].map(([x,z])=>mountPoint(x,z))];
  for(const {type,values} of pieces) {
    assert.ok(values.flat().every(n=>typeof n==="string" || Number.isFinite(n)));
    if(type!=="tilt" && type!=="box") continue;
    const [,h,,x,y,z]=values;
    if(y-h/2>2.44 || y+h/2<.02) continue;
    const edge=n=>Math.abs(n/TILE-Math.round(n/TILE))*TILE;
    assert.ok(Math.min(edge(x),edge(z))<.21);
    for(const point of reserved)
      assert.ok(Math.hypot(x-point.x,z-point.z)>.4);
  }
});
