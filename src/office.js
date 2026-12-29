import { wallSpace } from "./architecture.js";
import { HEIGHT, TILE, PLAN, center, free, furnished } from "./level.js";

// Faces seen from the corridor. The booth occupies two solid bays. Its
// concrete back and side walls stay inside those same collision volumes.
export const booth = {x:7,z:12,dx:-1,dz:0,width:2.74,sill:1.01,top:2.39};
export const staffDoor = {x:7,z:13,dx:-1,dz:0};
export const faceKey = ({x,z,dx,dz}) => [x,z,dx,dz].join(",");
export const receptionFaces = new Set([faceKey(booth),faceKey(staffDoor)]);

function wallAt(add,{x,z,dx,dz}) {
  return wallSpace(add,{x:center(x)+dx*TILE/2,z:center(z)+dz*TILE/2,yaw:Math.atan2(-dx,-dz)});
}

export function reception(add,m,sign) {
  const {box,point,rod,yaw}=wallAt(add,booth);
  const {width:w,sill,top}=booth;
  const h=top-sill, mid=(top+sill)/2;
  // Reveal, rubber gasket and two offset sliding panes.
  for(const side of [-1,1]){
    box(.09,h+.12,.22,side*w/2,mid,-.065,m.pole);
    box(.039,h+.08,.03,side*w/2,mid,.053,m.cabinet);
    box(.042,h,.045,side*.033,mid,-.055+side*.023,m.metal);
    add.card(w/2,h,...point(side*w/4,mid,-.055+side*.023),m.pane,0,0,yaw);
  }
  for (const y of [sill,top]) box(w+.09,.083,.22,0,y,-.066,m.pole);
  box(w+.28,.08,.37,0,sill-.034,.004,m.counter);
  box(w+.28,.022,.37,0,sill+.014,.004,m.cabinet);
  box(w,.062,.09,0,top-.066,-.179,m.cabinet);
  // Half-raised on one side, with both cords held by the headrail.
  for(const side of [-1,1]){
    const n=side>0 ? 3 : 7;
    for(let j=0;j<n;j++) box(w/2-.026,.036,.055,side*w/4,top-.148-j*.066,-.19,m.paper);
    for(const shift of [-.48,.48]){
      const u=side*w/4+shift;
      rod([u,top-.07,-.19],[u,top-.148-(n-1)*.066,-.19],.005,m.cabinet);
    }
  }
  for(const side of [-1,1])box(.365,2.92,.062,side*1.55,1.49,-.104,m.fence);
  box(w,sill,.061,0,sill/2,-.104,m.fence);
  box(w,2.96-top,.061,0,(top+2.96)/2,-.104,m.fence);
  // Finished room inside the wall. Furniture is behind the glass.
  box(7,3,.08,-1.8,1.5,-3.28,m.fence);
  for(const u of [-5.29,1.69])box(.09,3,3.33,u,1.5,-1.67,m.roadSign);
  for(const y of [.05,2.96])box(7,.08,3.26,-1.8,y,-1.69,m.pole);
  box(3.29,2.86,.05,-3.6,1.46,-.035,m.fence);
  box(2.92,.093,.92,0,.956,-.7,m.counter);
  box(1.44,.08,.49,0,2.87,-1.39,m.tire);
  box(1.32,.035,.36,0,2.814,-1.39,m.bulb);
  // CRT at the clerk's station, paperwork, a pegboard and records.
  box(.52,.094,.34,-.68,1.04,-.72,m.shelf);
  box(.61,.49,.44,-.68,1.324,-.72,m.cabinet);
  box(.516,.394,.02,-.68,1.335,-.495,m.tire);
  box(.468,.35,.013,-.68,1.335,-.48,m.screen);
  box(.029,.013,.012,-.46,1.117,-.49,m.tail);
  for(let i=0;i<4;i++)box(.34,.052,.24,.55+.05*Math.sin(i*4),1.02+i*.054,-.54,i===1?m.counter:m.paper);
  box(1.73,1.03,.061,.18,1.79,-3.204,m.pole);
  box(1.66,.96,.048,.18,1.79,-3.163,m.counter);
  for(let i=0;i<6;i++){
    const u=(i%3)*.41-.25,y=1.61+.39*Math.floor(i/3);
    box(.262,.331,.01,u,y,-3.131,i%2?m.cabinet:m.paper,.1*Math.sin(i*9));
    box(.028,.027,.02,u,y+.13,-3.122,m.stripe);
  }
  for(const u of [-1.21,1.24]){
    box(.62,1.94,.69,u,1.04,-2.86,m.shelf);
    for(let j=0;j<5;j++){
      box(.58,.352,.036,u,.292+j*.363,-2.5,m.metal);
      box(.17,.052,.02,u,.34+j*.363,-2.47,m.pole);
    }
  }
  const door=wallAt(add,staffDoor);
  door.box(1.26,2.36,.116,0,1.18,.057,m.pole);
  door.box(1.113,2.27,.069,0,1.135,.091,m.roadSign);
  door.box(1.09,.21,.017,0,.113,.135,m.metal);
  door.box(.09,.23,.034,-.436,1,.14,m.pole);
  door.box(.174,.032,.072,-.389,1.03,.176,m.metal);
  for(const y of [.22,1.04,2.04]) door.box(.027,.116,.04,.564,y,.128,m.metal);
  add.card(.83,.19,...door.point(0,1.64,.13),sign("RESTRITO"),0,0,door.yaw);
}

// Diffusers replace a single 1.2 m ceiling panel between the luminaires.
// The supply runs behind the suspended ceiling, never across a light fitting.
export function diffusers() {
  const points=[];
  for(let z=1;z<18;z++) for(let x=1;x<PLAN[z].length-1;x++){
    if(!free(x,z)||furnished(x,z)) continue;
    if(!(free(x+1,z)&&free(x-1,z) || free(x,z+1)&&free(x,z-1)))continue;
    if(points.some(p=>Math.hypot(p.x-x,p.z-z)<3.5))continue;
    points.push({x,z});
  }
  return points;
}

export function ceilingServices(add,m) {
  for(const {x,z} of diffusers()){
    const a=center(x),b=center(z)-TILE/3;
    add.box(1.18,.029,1.18,a,HEIGHT-.016,b,m.cabinet);
    add.box(.91,.024,.91,a,HEIGHT-.036,b,m.tire);
    for(let j=0;j<3;j++){
      const size=.78-j*.206;
      for(const side of [-1,1]){
        add.box(size,.021,.051,a,HEIGHT-.054-j*.009,b+side*size/2,m.metal);
        add.box(.051,.021,size,a+side*size/2,HEIGHT-.054-j*.009,b,m.metal);
      }
    }
    add.box(.237,.04,.237,a,HEIGHT-.078,b,m.cabinet);
  }
  // Archive transitions are mounted only where both ends meet a wall.
  for(const tz of [1,7,11,13]){
    const x=16*TILE+.185,z=center(tz);
    add.box(.37,.408,TILE,x,HEIGHT-.204,z,m.shelf);
    add.box(.39,.064,TILE,x,HEIGHT-.427,z,m.pole);
    for(const side of [-1,1])add.box(.36,2.74,.084,x,1.37,z+side*1.758,m.shelf);
    add.card(1.73,.298,x-.192,HEIGHT-.224,z,m.archiveSign,0,0,-Math.PI/2);
  }
  // The only exposed pairs of pipes feed the two actual risers.
  for(const tx of [9,17]){
    const z=18*TILE+.21,end=20*TILE-.112;
    for(const [offset,mat] of [[.59,m.rust],[-.63,m.metal]]){
      const x=center(tx)+offset;
      add.cyl(.059,end-z,x,HEIGHT-.24,(z+end)/2,mat,Math.PI/2,0,10);
      add.cyl(.06,.24,x,HEIGHT-.12,z,mat,0,0,10);
      for(const at of [z,z+1.63,z+4.98,end-.13])
        add.cyl(.081,.14,x,HEIGHT-.24,at,m.pole,Math.PI/2,0,10);
    }
    for(const at of [z+1.63,z+4.98]){
      add.box(1.59,.052,.077,center(tx),HEIGHT-.337,at,m.pole);
      for(const side of [-1,1])add.box(.03,.34,.04,center(tx)+side*.764,HEIGHT-.17,at,m.metal);
    }
  }
}
