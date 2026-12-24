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

  function observation(wall, damaged) {
    const { box, rod } = wall;
    // Deep sill, aluminium mullions and bent Venetian blinds.
    box(2.93,1.57,.037,0,1.72,.022,m.pole);
    box(2.78,1.41,.025,0,1.72,.05,m.screen);
    for (const x of [-1.41,0,1.41]) box(.054,1.5,.084,x,1.72,.082,m.metal);
    for(const y of [.982,2.456]) box(2.9,.07,.084,0,y,.082,m.metal);
    box(3.06,.066,.188,0,.927,.094,m.cabinet);
    box(2.94,.038,.093,0,.873,.048,m.pole);
    for (const side of [-1,1]) {
      for(let i=0;i<13;i++) {
        const bent = damaged && side<0 && i>5;
        const y=2.36-i*.099;
        if (bent && (i===6 || i===9)) continue;
        box(1.338,.062,.024,side*.705,y,bent ? .084 : .073,
          i%4===1?m.cabinet:m.shelf,bent ? .13*Math.sin(i*.9):0);
      }
      rod([side*.27,2.39,.104],[side*.27,1.09,.104],.005,m.tire);
    }
    box(.124,.18,.05,1.57,1.29,.043,m.pearl);
    box(.061,.077,.02,1.57,1.31,.075,m.stripe);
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
      if (occupied.has([x,z,dx,dz].join(","))) continue;
      const wx=center(x)+dx*half, wz=center(z)+dz*half;
      if(Math.hypot(wx-breaker.x,wz-breaker.z)<.5) continue;
      const wall=wallSpace(add,{x:wx,z:wz,yaw:Math.atan2(-dx,-dz)});
      const reception = (x===7 && z===12 && dx===-1) ||
                        (x===11 && z===14 && dx===1) ||
                        (x===10 && z===11 && dz===-1);
      const sector=(id+3*dx+5*dz)%29;
      if (reception || sector===1) observation(wall,(x+z)%2===1);
      else if (sector===3 || (x===7 && z===13 && dx===-1)) cabinet(wall);
      else if (sector===7 || sector===16) {
        wall.box(1.18,.56,.052,0,2.42,.027,m.shelf);
        wall.box(1.07,.45,.025,0,2.42,.062,m.tire);
        for(let j=-3;j<=3;j++) wall.box(1.05,.025,.045,0,2.42+j*.057,.085,m.metal);
      }
      if (sector%4===0 || reception) {
        wall.box(TILE-.01,.09,.041,0,.73,.022,m.pole);
        wall.box(TILE-.01,.036,.052,0,.74,.026,m.cabinet);
      }
    }
  }));

  // Suspension points in the ceiling grid, above the first page.
  const left=7*TILE, right=12*TILE;
  for(const side of [-1,1]) {
    const z=gate+.14*side;
    add.box(right-left,.082,.067,(right+left)/2,2.994,z,m.pole);
    add.cyl(.043,right-left,(right+left)/2,2.895,z,m.awningRed,0,Math.PI/2,10);
    for(let n=0;n<10;n++) {
      const x=left+.13+n*(right-left-.26)/9;
      add.box(.047,.285,.049,x,HEIGHT-.142,z,m.metal);
      add.cyl(.057,.063,x,2.895,z,m.metal,0,Math.PI/2,10);
    }
  }
  for(let j=0;j<=10;j++) add.box(.048,.072,.355,left+.08+j*1.78,2.953,gate,m.pole);
  for (const x of [mid-.92,mid+.92]) add.box(.035,.31,.055,x,2.965,gate,m.pole);
  add.box(2.62,.434,.13,mid,2.693,gate,m.tire);
  add.box(2.66,.025,.166,mid,2.92,gate,m.metal);
  for(const side of [-1,1]) {
    plate("A   /   TRIAGEM",mid,2.693,gate+side*.069,side===1?0:Math.PI,2.54,.377);
    const x=mid+side*1.58;
    add.box(.22,.19,.155,x,2.797,gate,m.pole);
    add.cyl(.077,.14,x,2.64,gate,m.tail,0,0,12);
    add.box(.176,.03,.176,x,2.57,gate,m.pole);
  }
  // Loose cable and tilting ceiling panel over one edge of the intake.
  for(let k=0;k<2;k++){
    const wire=t=>[mid-3.93+t*2.38,2.99-(.31+.125*k)*Math.sin(Math.PI*t),gate+.18+.12*k+.11*Math.sin(5*t)];
    for(let j=0;j<14;j++) add.limb(wire(j/14),wire((j+1)/14),.014,.014,m.tire);
  }
  add.box(1.17,.035,1.17,mid+2.4,HEIGHT-.023,gate-1.2,m.tire);
  add.tilt(.98,.035,1.12,mid+2.4,HEIGHT-.223,gate-1.2,m.cabinet,.34,0,.043);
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
