import { rng } from "./maps.js";
import { handwriting } from "./lettering.js";
import { smear, stain } from "./blood.js";

// Different voices in each location. The archive keeps the complete entries.
const warnings = {
  office: ["O TETO", "RESPIRA", "A LUZ", "MENTE", "SEM", "SAÍDA"],
  forest: ["A MATA", "ESCUTA", "NÃO", "RESPONDA", "VOLTE", "SOZINHO"],
  garage: ["SEM", "FREIOS", "NÃO", "BUZINE", "NÍVEL", "ZERO"],
  market: ["ELE", "ESPERA", "NÃO", "PARE", "KM 47", "DE NOVO"],
  snow: ["O GELO", "FALA", "NÃO", "DURMA", "SEM", "ABRIGO"],
};

function pencil(g,r) {
  // Repeated short runs with broken graphite edges and overshoot.
  function stroke(points, weight=1) {
    for (let i=0; i<weight*3; i++) {
      g.strokeStyle = i ? "rgba(21,17,16,.37)" : "#201d1bd9";
      g.lineWidth = .43 + r() * 1.11;
      g.beginPath();
      const jitter = () => (r()-.5) * (1 + weight * 1.6);
      let [x,y] = points[0];
      g.moveTo(x+jitter(),y+jitter());
      for (let p=1; p<points.length; p++) {
        const [u,v] = points[p];
        const n = Math.ceil(Math.hypot(u-x,v-y)/12);
        for(let j=1; j<=n; j++) {
          const t = j/n;
          g.lineTo(x+(u-x)*t+jitter(), y+(v-y)*t+jitter());
        }
        x=u; y=v;
      }
      g.stroke();
    }
  }
  function ring(x,y,w,h,weight=1) {
    stroke(Array.from({length:24},(_,j)=>{
      const a = j * .31;
      return [x+w*Math.cos(a), y+h*Math.sin(a)];
    }),weight);
  }
  function words(text,x,y,size,tilt=0) {
    handwriting(g,text,x,y,size,"rgba(27,24,22,.78)",r,tilt);
  }
  function slash(x,y,width) {
    for(let i=0;i<9;i++) {
      const a = x + r()*22, b=x+width-r()*21;
      stroke([[a,y+9*r()],[b,y+10*r()-9]],.34);
    }
  }
  function watcher(x,y,h) {
    g.save();
    g.translate(x,y);
    g.scale(h/200,h/200);
    ring(0,15,9,17,1.8);
    for (const s of [-1,1]) {
      stroke([[0,31],[s*19,38],[s*28,91],[s*35,148]],2.4);
      stroke([[s*15,39],[s*10,102],[s*14,197]],2.9);
      stroke([[s*8,31],[0,53],[s*5,104],[s*6,191]],1.35);
      for(let k=0;k<9;k++) stroke([[s*(9+r()*9),40],[s*r()*10,111]],.5);
      for(let k=0;k<4;k++) stroke([[s*35,146],[s*(31+k*3),154+r()*7]],.39);
    }
    g.restore();
  }
  function tree(x,y,h) {
    const drift=r()*18-9;
    stroke([[x+drift,y-h],[x,y]],1.7);
    for (let j=0; j<5; j++) {
      const f=.98-j*.14, top=y-h*f;
      for (const s of [-1,1]) {
        const dx=x+drift*f;
        stroke([[dx,top],[dx+s*(7+j*2),top+h*.17],[dx,top+9]],.81);
      }
    }
  }
  return { stroke,ring,words,slash,watcher,tree };
}

function illustration(g,i,kind,r) {
  const {stroke,ring,words,slash,watcher,tree} = pencil(g,r);
  const [a,b,c,d,e,f] = warnings[kind];
  switch (i) {
    case 0:
      words(a,23,96,51,-.055);
      words(b,17,156,50,-.035);
      slash(19,161,209);
      watcher(128,181,140);
      if (kind === "forest" || kind === "snow") {
        for(const x of [31,70,177,211]) tree(x,313,82+r()*54);
      } else {
        for(const x of [10,244]) {
          const edge = x<128 ? 95 : 161;
          stroke([[x,189],[edge,218],[edge,284],[x,324]]);
          stroke([[x,308],[edge,272]]);
        }
      }
      break;
    case 1:
      words("ELE",41,99,59,.045);
      words("ME VÊ",24,188,54,-.055);
      stroke([[22,251],[68,215],[109,207],[153,203],[192,214],[230,243],[173,276],[119,286],[82,280],[22,251]],2);
      ring(124,246,40,40,1.6);
      for(let j=0;j<20;j++) ring(119+r()*11,244+r()*7,r()*20,r()*25,.45);
      slash(46,308,160);
      break;
    case 2:
      for(let j=0;j<6;j++) for(const x of [13,171]) words("NÃO",x+r()*4,68+j*48,27+r()*3,r()*.19-.09);
      watcher(128,39,277);
      break;
    case 3:
      words(c,28,121,72,-.12);
      words(d,12,207,71,-.06);
      slash(10,221,226);
      for(let j=0;j<4;j++) stroke([[42+j*13,255],[27+j*12,312]],1.1);
      stroke([[21,271],[99,293]],1.5);
      break;
    case 4:
      words("ME",22,114,78,.09);
      words("TIRA",15,216,71,-.083);
      words("DAQUI",30,304,65,-.036);
      slash(35,316,172);
      break;
    case 5:
      words("ATRÁS",21,108,64,-.055);
      if (kind === "office" || kind === "garage") {
        // Converging rows of filing cabinets or striped parking columns.
        for (const side of [-1,1]) {
          for (let n=0; n<3; n++) {
            const x=125+side*(99-25*n), w=side*(21-5*n);
            const y=119+20*n, bottom=293-12*n;
            stroke([[x,y],[x,bottom],[x-w,bottom-7],[x-w,y+8],[x,y]],1.5);
            if (kind === "office") {
              const h=(bottom-y)/4;
              for (let row=0; row<4; row++) {
                const t=y+row*h;
                stroke([[x,t],[x-w,t+7]]);
                stroke([[x-w*.3,t+14],[x-w*.7,t+16]],2);
              }
            } else {
              for (let line=0; line<5; line++) {
                const t=207+line*8;
                stroke([[x,t],[x-w,t-9]],2.7);
              }
            }
          }
        }
      } else {
        for(let j=0;j<5;j++) {
          tree(29+r()*53,281-r()*27,98+r()*57);
          tree(171+r()*55,292-r()*44,86+r()*77);
        }
      }
      watcher(124,125,173);
      slash(19,307,187);
      break;
    case 6:
      words("NEM",24,92,57,.08);
      words("UM SOM",14,174,51,-.066);
      ring(113,239,53,54,2);
      stroke([[60,190],[175,298]],2.6);
      stroke([[171,182],[54,303]],2.1);
      break;
    case 7:
      words(e,19,104,55,-.029);
      words(f,23,174,53,.016);
      stroke([[68,307],[70,207],[161,199],[166,309],[68,307]],1.7);
      stroke([[164,198],[213,183],[218,319],[166,309]],1.7);
      ring(203,252,3,4);
      watcher(114,217,86);
      break;
  }
}

export function pageTexture(index, kind, canvasTexture) {
  const r = rng(557 + index*307 + kind.charCodeAt(0));
  return canvasTexture(512,680,(g,w,h)=>{
    const pixels = g.createImageData(w,h);
    for (let j=0;j<pixels.data.length;j+=4) {
      const tone = r()*32 - 16;
      pixels.data[j]=217+tone;
      pixels.data[j+1]=209+tone;
      pixels.data[j+2]=186+tone;
      pixels.data[j+3]=255;
    }
    g.putImageData(pixels,0,0);
    g.scale(2,2);
    g.fillStyle="rgba(58,86,120,.22)";
    for(let y=11; y<340; y+=12) g.fillRect(0,y,256,.77);
    for(let j=0;j<12;j++) {
      const x=r()*256,y=r()*340,rad=18+r()*105;
      const wash=g.createRadialGradient(x,y,0,x,y,rad);
      wash.addColorStop(0,"#6c49271b");
      wash.addColorStop(.81,"#7b522211");
      wash.addColorStop(1,"#82542a00");
      g.fillStyle=wash;
      g.fillRect(x-rad,y-rad,rad*2,rad*2);
    }
    illustration(g,index,kind,r);
    // Keep the pin and the most saturated stains outside the lettering.
    if(index%3===0) smear(g,r,211,index===0 ? 201 : 242,74);
    const x=index%2 ? 9 : 247, y=[247,31,326,244,48,303,229,258][index];
    // A few small transfers, a few soaked edges. Keep the heads of letters clear.
    const amount=[7,16,8,11,6,14,10,15][index];
    stain(g,r,x,y,amount,1.45,.11);
    for (let k=0; k<11; k++) {
      stain(g,r,x+(r()-.5)*amount*1.9,y+(r()-.5)*amount*3.7,1+r()*amount*.41,1.2);
    }
    for(let j=0;j<54;j++) stain(g,r,x+(r()-.5)*106,y+(r()-.5)*132,.34+r()**4*3,1.27);
    g.fillStyle="#63503041";
    g.fillRect(0,169,256,1);
    g.fillStyle="#fffad84a";
    g.fillRect(0,170,256,1);
    g.globalCompositeOperation="destination-out";
    for(let j=0;j<340;j++) {
      g.fillRect(0,j,r()*2,1);
      g.fillRect(256,j,-r()*2,1);
    }
    for(let j=0;j<24;j++) g.fillRect(0,j,22-j+r()*4,1);
    for(let j=0;j<19;j++) g.fillRect(256,340-j,-18+j-r()*4,-1);
    g.globalCompositeOperation="source-over";
  },false);
}
