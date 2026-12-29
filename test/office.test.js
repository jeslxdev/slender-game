import test from "node:test";
import assert from "node:assert/strict";
import { booth, staffDoor, reception, diffusers, ceilingServices } from "../src/office.js";
import { PLAN, TILE, HEIGHT, center, furnished, breakerTile } from "../src/level.js";
import { SITES } from "../src/sites.js";
import { sceneryPlan } from "../src/sceneryPlan.js";

function record() {
  const parts=[];
  const add={};
  for(const type of ["box","tilt","limb","cyl","card"])
    add[type]=(...args)=>parts.push({type,args});
  return {add,parts,m:new Proxy({},{get:(_,key)=>key})};
}

test("a sala da triagem cabe atrás da janela e da porta sem invadir o corredor",()=>{
  const {add,parts,m}=record();
  reception(add,m,x=>x);
  for (const {x,z,dx,dz} of [booth,staffDoor]){
    assert.equal(PLAN[z][x],".");
    assert.equal(PLAN[z+dz][x+dx],"#");
    assert.ok(!furnished(x,z));
    assert.ok(![...SITES,breakerTile()].some(([a,b])=>a===x && b===z));
  }
  const panes=parts.filter(({type,args})=>type==="card" && args[5]==="pane");
  assert.equal(panes.length,2);
  for(const {type,args} of parts){
    if(type!=="tilt")continue;
    const [width,,depth,x,,z]=args;
    assert.ok(x-depth/2 >= (booth.x-1)*TILE);
    assert.ok(x+depth/2 <= booth.x*TILE+.22);
    assert.ok(z-width/2>=booth.z*TILE);
    assert.ok(z+width/2<=(staffDoor.z+1)*TILE);
  }
});

test("as grelhas encaixam no forro e só há exaustores no perímetro da manutenção",()=>{
  const {add,parts,m}=record();
  ceilingServices(add,m);
  const grilles=parts.filter(({type,args})=>type==="box"&&args[0]===1.18);
  assert.equal(grilles.length,diffusers().length);
  assert.ok(grilles.length>0);
  for(const {args:[width,h,depth,x,y,z]} of grilles){
    for(const coord of [x,z])assert.ok(Math.abs((coord/1.2)%1-.5)<1e-6);
    assert.ok(y+h/2<=HEIGHT && y-h/2>3);
    assert.ok(width<1.2 && depth<1.2);
    assert.equal(PLAN[Math.floor(z/TILE)][Math.floor(x/TILE)],".");
  }
  const {items}=sceneryPlan();
  for(const {model,x,z} of items){
    const tx=Math.floor(x/TILE),tz=Math.round(z/TILE)-1;
    assert.ok(tz>=18);
    assert.equal(PLAN[tz][tx],".");
    assert.equal(PLAN[tz+1][tx],"#");
    assert.ok(!furnished(tx,tz));
    assert.ok(!SITES.some(([a,b])=>tx===a && tz===b));
    if(model==="exaustor")assert.equal(tz+1,PLAN.length-1);
  }
  for(const tz of [1,7,11,13]){
    assert.equal(PLAN[tz][16],".");
    assert.equal(PLAN[tz-1][16],"#");
    assert.equal(PLAN[tz+1][16],"#");
  }
});
