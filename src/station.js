// Rodovia 47. The existing solid tiles enclose the counters and displays.
// Keep the opening at column 13 and the page on column 14 unobstructed.
import { TILE, HEIGHT, center } from "./level.js";
import { COLD, IMPULSE, STOCK, product } from "./products.js";

export const windows = [11,12,15,16];
export const chillers = [13,14,15];
export const aisles = [
  [10,"CAFÉ",0x803b28], [12,"MERCEARIA",0x646331],
  [14,"BEBIDAS",0x215267], [16,"LIMPEZA",0x385c49],
];
export const aisleLight = (x,z) => x!==16 && !(x===12 && z===15);
export const islandNumber = (x,z) => 1 + (x-9)/3 + (z-8)*2;

export function canopy(add,m){
  const {box}=add, left=7*TILE, front=8*TILE, width=13*TILE, depth=4*TILE;
  const x=left+width/2,z=front+depth/2;
  box(width,.47,depth,x,5.315,z,m.canopy);
  box(width+.04,.29,depth+.04,x,5.274,z,m.stripe);
  box(width+.055,.049,depth+.055,x,5.445,z,m.lineYellow);
  // Ribbed metal soffit, with the lights fitted between the beams.
  box(width-.28,.079,depth-.26,x,5.05,z,m.shelf);
  for(let i=1;i<39;i++)box(.027,.036,depth-.26,left+i*TILE/3,5.002,z,m.pole);
  for(const row of [8,10]){
    box(width-.36,.2,.42,x,4.916,center(row),m.pole);
    box(width-.36,.048,.48,x,4.807,center(row),m.metal);
  }
  for(const column of [8,11,14,17]) for(const row of [9,11]){
    const lx=center(column),lz=center(row);
    box(1.75,.095,.89,lx,4.968,lz,m.pole);
    box(1.56,.042,.71,lx,4.912,lz,m.sodium);
    for(const off of [-.51,0,.51]) box(.024,.047,.745,lx+off,4.9,lz,m.metal);
  }
}

export function island(add,m,sign,x,z) {
  const {box}=add, a=center(x),b=center(z);
  const number=String(islandNumber(x,z)).padStart(2,"0");
  box(.97,.69,.41,a,3.32,b,m.pole);
  box(.58,.36,.56,a,4.675,b,m.shelf);
  box(.43,1.92,.42,a,1.196,b,m.stripe);
  box(.44,.11,.43,a,2.17,b,m.lineYellow);
  box(.48,.17,.47,a,.325,b,m.pole);
  for(const side of [-1,1]){
    add.tilt(1.47,.14,.21,a+side*.677,4.397,b,m.metal,0,0,side*.59);
    box(.126,.165,.63,a+side*1.54,.168,b,m.lineYellow);
    box(3.08,.09,.023,a,.157,b+side*1.2,m.lineYellow);

    sign(number,"#90281d","#fff1cb",a,3.32,b+side*.208,side>0?0:Math.PI,.91,.63);
    for(const lateral of [-1,1]){
      const px=a+lateral*1.5,pz=b+side*1.1;
      for(const y of [.44,.67])add.cyl(.114,.094,px,y,pz,m.tire,0,0,10);
      add.cyl(.116,.042,px,.89,pz,m.metal,0,0,10);
    }
    // Short broken lines keep the pump lanes readable in the rain.
    for(let k=0;k<4;k++) box(.092,.006,.81,a+side*2,.006,b-2.58+k*1.64,m.lineYellow);
    box(.57,.04,.032,a,.96,b+side*.218,m.lineWhite);
  }
}

// Each window spans the depth of the facade, with a continuous sill, head
// and jambs. Both interior and exterior faces are cut out in buildingShell.
export function storefront(add,m,sign){
  const {box}=add, front=12*TILE;
  for(const tx of windows){
    const x=center(tx),z=front+TILE/2;
    box(TILE,.79,TILE,x,.395,z,m.counter);
    box(TILE,.09,TILE+.09,x,.795,z,m.metal);
    box(TILE,.67,TILE,x,HEIGHT-.335,z,m.roof);
    for (const side of [-1,1]){
      box(.115,1.76,TILE,x+side*1.745,1.63,z,m.pole);
      box(TILE,.069,.06,x,2.455,z+side*1.799,m.metal);
      box(TILE,.138,.061,x,.51,z+side*1.8,m.stripe);
    }
    for(const dx of [-.59,.59])box(.047,1.64,.07,x+dx,1.643,front+.065,m.pole);
    add.card(3.42,1.62,x,1.64,front+.07,m.pane,0,0,Math.PI);
    box(3.43,.057,.046,x,1.375,front+.055,m.stripe);
    box(3.43,.013,.045,x,1.432,front+.055,m.paper);
    const blind=tx===11?11:tx===16?6:2;
    for(let i=0;i<blind;i++)box(3.45,.093,.09,x,2.383-i*.102,front+.165,m.shelf);
    box(3.43,.05,.11,x,2.425-blind*.102,front+.165,m.pole);
    // Countertop display behind the glazing.
    for(let i=0;i<11;i++){
      if((i+tx)%5===0)continue;
      const dx=x-1.39+i*.271;
      const stock=STOCK[tx<13 ? 12 : 16];
      add.goods(stock[(Math.floor(i/3)+tx)%stock.length],dx,.84,front+.52,Math.PI);
    }
    box(2.15,.06,.23,x,2.456,z,m.tube);
  }
  // Continuous fascia above the fixed glazing.
  box(11*TILE,.29,.22,center(13),2.955,front-.085,m.roof);
  box(11*TILE,.065,.25,center(13),2.812,front-.099,m.stripe);
  for(const [tx,text] of [[11,"CAFÉ  •  24 h"],[16,"GELO  •  ÁGUA"]]){
    box(2.98,.39,.13,center(tx),2.603,front-.036,m.pole);
    sign(text,"#6c2923","#ffe7ac",center(tx),2.603,front-.107,Math.PI,2.88,.355);
  }
}

export function coldCases(add,m,sign){
  const {box}=add, z=19*TILE;
  for(const x of chillers){
    const a=center(x);
    box(TILE,HEIGHT,.07,a,HEIGHT/2,z+.79,m.roof);
    box(TILE,.246,.8,a,.123,z+.4,m.pole);
    box(TILE,.79,.8,a,HEIGHT-.395,z+.4,m.shelf);
    box(TILE,.415,.067,a,2.57,z+.015,m.roadSign);
    if(x===14)sign("BEBIDAS GELADAS","#163c45","#edf2dd",a,2.57,z-.023,Math.PI,3.36,.365);
    for(const side of [-1,1])box(.073,2.12,.795,a+side*1.76,1.3,z+.4,m.pole);
    for(let door=-1;door<=1;door++){
      const dx=a+door*1.16;
      for(const side of [-1,1]){
        box(.061,2.165,.091,dx+side*.548,1.31,z+.051,m.metal);
        box(.027,2.031,.045,dx+side*.51,1.31,z+.114,x===15?m.shelf:m.tube);
      }
      add.card(1.046,2.067,dx,1.304,z+.076,m.pane,0,0,Math.PI);
      box(.044,.68,.09,dx+.413,1.32,z+.01,m.tire);
      for(let j=0;j<5;j++){
        const y=.267+j*.42;
        box(1.13,.045,.586,dx,y,z+.434,m.metal);
        if(x===15&&j!==0||door===1&&j===2)continue;
        const id=COLD[(j+(door+1)*2+x)%COLD.length];
        for(let i=0;i<5;i++){
          if((i+j+x+door)%7===0)continue;
          add.goods(id,dx-.39+i*.195,y+.024,z+.306,Math.PI,{scale:Math.min(.98,.186/product[id].w)});
        }
        add.tag(id,dx-.12,y-.012,z+.138,Math.PI,.17);
      }
    }
  }
}

export function aisleEnds(add,m,sign){
  for (const [tx,title,tint] of aisles){
    const x=center(tx);
    for (const dir of [-1,1]){
      const edge=(dir<0?14:17)*TILE;
      const z=edge-dir*.084;
      add.box(1.55,1.86,.12,x,.95,z,m.counter);
      add.box(1.57,.33,.157,x,1.762,z,m.pole);
      sign(title,"#"+tint.toString(16),"#f5e6c9",x,1.762,z+dir*.089,dir<0?Math.PI:0,1.51,.291);
      for(const side of [-1,1])add.box(.072,1.94,.096,x+side*.737,.976,z,m.metal);
      // Price rails on the end caps, also visible from the back aisle.
      for(const y of [.22,.67,1.13])add.box(1.46,.048,.08,x,y,z+dir*.057,m.shelf);
      // Cartazes na ponta dos corredores, por cima dos trilhos.
      const poster=dir<0?{12:"oferta",14:"dinheiro",16:"aviso"}[tx]:{10:"dinheiro",12:"aviso",16:"oferta"}[tx];
      if(poster)add.poster(poster,1.02,1.02,x,.98,z+dir*.105,dir<0?Math.PI:0);
    }
    add.box(.24,.11,3*TILE,x,HEIGHT-.06,center(15),m.shelf);
    for(const tz of [14,15,16]){
      for(const side of [-1,1])add.box(.051,.036,2.98,x+side*.061,HEIGHT-.132,center(tz),aisleLight(tx,tz)?m.tube:m.pole);
    }
  }
}

export function checkout(add,m){
  const {box}=add,x=center(10)+.6,z=center(18);
  box(2*TILE,.06,1.48,center(10)+TILE/2,1.071,z,m.metal);
  box(2*TILE,1.05,1.4,center(10)+TILE/2,.525,z,m.counter);
  box(2*TILE,.18,1.417,center(10)+TILE/2,.09,z,m.pole);
  box(2*TILE,.115,1.414,center(10)+TILE/2,.89,z,m.stripe);
  box(.62,.14,.48,x,1.17,z-.09,m.pole);
  box(.487,.36,.33,x,1.404,z-.035,m.cabinet);
  box(.39,.197,.039,x,1.441,z-.203,m.screen);
  box(.15,.11,.14,x+.184,1.293,z-.329,m.tire);
  for(let i=0;i<7;i++)box(.018,.057,.008,x-.126+i*.04,1.45,z-.224,m.prodD);
  // Paper roll, receipt and a red power indicator on the till.
  add.cyl(.061,.186,x-.206,1.58,z-.114,m.paper,0,Math.PI/2,10);
  add.tilt(.158,.013,.189,x-.206,1.579,z-.217,m.paper,-.38,0);
  box(.021,.018,.016,x+.16,1.292,z-.413,m.tail);
  // Stalled conveyor, rubber edges and impulse display.
  const belt=center(11);
  box(2.61,.047,1,belt,1.112,z,m.tire);
  for(const side of [-1,1])box(2.72,.083,.057,belt,1.14,z+side*.51,m.metal);
  for(let i=0;i<7;i++)box(.025,.01,.99,belt-1.15+.36*i,1.139,z,m.roof);
  for(let j=0;j<3;j++){
    box(1.1,.027,.29,x-1.59,1.12+j*.222,z-.312+j*.124,m.shelf);
    for(let k=0;k<6;k++){
      const id=IMPULSE[(j*2+Math.floor(k/2))%IMPULSE.length];
      add.goods(id,x-2.034+k*.174,1.134+j*.222,z-.32+j*.124,Math.PI);
      if(k%2===0)add.tag(id,x-1.947+k*.174,1.122+j*.222,z-.463+j*.124,Math.PI,.15);
    }
  }
  // Tabela da loja na parede, à vista de quem chega ao balcão.
  box(1.46,1.46,.05,x+1.62,1.98,19*TILE-.03,m.pole);
  add.poster("tabela",1.38,1.38,x+1.62,1.98,19*TILE-.06,Math.PI);
  for(const side of [-1,1])box(.047,.67,.392,x-1.59+side*.546,1.42,z-.172,m.pole);
}
