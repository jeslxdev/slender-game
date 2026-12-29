import { faceKey, receptionFaces } from "./office.js";
import { wallSpace } from "./architecture.js";
import { PLAN, TILE, HEIGHT, center, EXIT, furnished } from "./level.js";
import { SITES } from "./sites.js";

// Shallow details are fitted to existing solids. Nothing in the walking
// lanes needs an invisible collider or changes a route through the level.
export function intake(add, m, breaker, label, occupied = new Set()) {
  const mid = center(8);
  const gate = 14*TILE + .08;
  const half = TILE*.5;
  const keepClear = new Set([EXIT,...SITES].map(([x,z])=>x+","+z));
  const signs = new Map();
  function plate(text, x, y, z, yaw, w, h) {
    if (!signs.has(text)) signs.set(text,label(text));
    add.card(w,h,x,y,z,signs.get(text),0,0,yaw);
  }

  function cabinet({box,rod}) {
    // Recessed hose reel with a valve and a protected emergency lamp.
    box(.82,1.1,.076,0,1.31,.042,m.awningRed);
    box(.68,.88,.024,0,1.31,.087,m.tire);
    box(.59,.76,.022,0,1.31,.104,m.carRed);
    for(let j=0;j<12;j++){
      const a=j*Math.PI/6,b=(j+1)*Math.PI/6;
      const p=t=>[.22*Math.cos(t),1.37+.22*Math.sin(t),.133];
      rod(p(a),p(b),.029,m.paper);
    }
    box(.21,.054,.057,0,1.37,.137,m.metal);
    rod([.22,1.37,.13],[.19,.98,.13],.022,m.paper);
    box(.073,.144,.048,.18,.992,.155,m.pole);
    box(.46,.13,.112,0,2.04,.056,m.pole);
    box(.36,.082,.076,0,2.04,.129,m.tail);
    rod([0,2.1,.04],[0,HEIGHT,.04],.018,m.pole);
  }

  PLAN.forEach((row,z)=>[...row].forEach((cell,x)=>{
    if (cell!=="." || keepClear.has(x+","+z) || furnished(x,z)) return;
    const id=31*x+17*z;
    for (const [dx,dz] of [[1,0],[0,1],[-1,0],[0,-1]]) {
      if(PLAN[z+dz]?.[x+dx]!=="#") continue;
      const key=faceKey({x,z,dx,dz});
      if (occupied.has(key) || receptionFaces.has(key)) continue;
      const wx=center(x)+dx*half, wz=center(z)+dz*half;
      if(Math.hypot(wx-breaker.x,wz-breaker.z)<.5) continue;
      const wall=wallSpace(add,{x:wx,z:wz,yaw:Math.atan2(-dx,-dz)});
      const sector=(id+3*dx+5*dz)%29;
      if (sector===3) cabinet(wall);
      if (z>=18 && sector%4===0) {
        wall.box(TILE-.01,.09,.041,0,.73,.022,m.pole);
        wall.box(TILE-.01,.036,.052,0,.74,.026,m.cabinet);
      }
    }
  }));

  // A plaster soffit carries the sign above the intake. It ends at the two
  // structural walls, leaving the floor clear all the way to the first page.
  const left=7*TILE, right=12*TILE;
  add.box(right-left,.338,.64,(right+left)/2,HEIGHT-.169,gate,m.cabinet);
  add.box(right-left,.04,.66,(right+left)/2,HEIGHT-.345,gate,m.pole);
  for(const side of [-1,1]){
    add.box(.12,2.8,.64,side<0 ? left+.06 : right-.06,1.4,gate,m.cabinet);
    add.box(.145,.156,.66,side<0 ? left+.073 : right-.073,.078,gate,m.pole);
  }

  for(const side of [-1,1]) {
    add.box(2.62,.434,.13,mid,2.693,gate+side*.326,m.tire);
    add.box(2.66,.025,.166,mid,2.92,gate+side*.326,m.metal);
    plate("A   /   TRIAGEM",mid,2.693,gate+side*.395,side===1?0:Math.PI,2.54,.377);
  }
  // One displaced acoustic panel, hinged on its grid rail.
  const cx=mid+TILE/3, cz=14*TILE-1.8;
  add.box(1.19,.022,1.19,cx,HEIGHT-.012,cz,m.tire);
  add.tilt(1.16,.032,1.16,cx,HEIGHT-.24,cz-.04,m.cabinet,.385,0,0);
  for(const offset of [-.36,.36]){
    const wire=t=>[cx+offset+.07*Math.sin(6*t),HEIGHT-.03-.38*t-.3*Math.sin(Math.PI*t),cz+.51-t*1.08];
    for(let j=0;j<10;j++) add.limb(wire(j/10),wire((j+1)/10),.012,.012,m.tire);
  }
  // Worn floor tape frames the lane. Break it up without covering clues.
  for (const side of [-1,1]) {
    const x=mid+side*1.19;
    for(let i=0;i<16;i++){
      if (i===5 || i===12 && side===1) continue;
      add.box(.064,.003,.7-(i%4)*.05,x,.004,gate+5.64-i*.78,m.lineYellow);
    }
    for(let i=0;i<6;i++)
      add.tilt(.095,.004,.43,mid+side*(1.56+i*.246),.005,gate, m.lineYellow,0,-side*.48);
  }
}
