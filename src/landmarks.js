import { wallSpace } from "./architecture.js";

// Attach details to the same wall as the note. Keep the centre free for
// the paper and the player's line of sight. Props stay close to the wall.
export function noteLandmark(add, p, kind, index, m, sign) {
  const { box, point, rod } = wallSpace(add,p);
  const label = (text,u,y,v,w,h,bg="#263535") =>
    sign(text,bg,"#f4e5bb",...point(u,y,v),p.yaw,w,h);
  function camera() {
    box(.19,.26,.1,1.12,2.65,0,m.pole);
    rod([1.12,2.65,0],[1.12,2.65,.4],.038,m.metal);
    add.tilt(.28,.19,.48,...point(1.12,2.54,.45),m.pearl,.34,p.yaw);
    add.tilt(.24,.145,.07,...point(1.12,2.46,.68),m.tire,.34,p.yaw);
    rod([1.12,2.46,.69],[1.12,2.43,.77],.054,m.pole);
    box(.028,.026,.023,1.2,2.48,.729,m.tail);
  }
  function intercom() {
    box(.39,.66,.13,.93,1.41,.024,m.pole);
    box(.32,.55,.03,.93,1.41,.1,m.metal);
    for(let i=0;i<6;i++) box(.24,.014,.019,.93,1.45+i*.031,.114,m.tire);
    box(.115,.086,.046,.93,1.28,.13,m.pump);
    rod([.93,1.1,.025],[.93,.06,.025],.022,m.pole);
  }
  if (kind === "garage") {
    if (index === 1) {
      box(.47,.58,.14,.96,1.32,0,m.pump);
      box(.36,.28,.022,.96,1.25,.08,m.glass);
      label("ALARME",.96,1.51,.078,.39,.13,"#811f1a");
      rod([.96,1.58,.02],[.96,3.15,.02],.025,m.metal);
      box(.36,.18,.14,.96,2.54,.05,m.pole);
      box(.29,.12,.13,.96,2.54,.103,m.tail);
    }
    if (index === 2) {
      box(.53,1.49,.21,.98,.745,.035,m.bollard);
      box(.46,.48,.065,.98,1.2,.15,m.pole);
      label("TICKET",.98,1.34,.188,.39,.13);
      box(.29,.036,.03,.98,1.18,.191,m.tire);
      box(.18,.012,.1,.98,1.18,.24,m.paper);
    }
    if (index === 4 || index === 7) camera();
    if (index === 7) intercom();
    if (index === 5) {
      // Closed elevator. Notice is taped to the left leaf.
      box(2.11,2.56,.024,.46,1.28,-.025,m.pole);
      for(const u of [-.026,.946]) box(.955,2.32,.022,u,1.16,-.014,m.metal);
      box(1.98,.028,.13,.46,.014,.024,m.pole);
      box(.49,.17,.06,.46,2.43,.01,m.screen);
      label("B3",.46,2.43,.044,.4,.145);
      box(.17,.34,.073,-.78,1.18,.005,m.pole);
      for (const y of [1.12,1.25]) box(.073,.07,.044,-.78,y,.046,m.metal);
    }
    if (index === 0 || index === 6) {
      box(.95,.45,.05,0,2.36,-.015,m.pole);
      label(index === 0 ? "VAGA 00" : "PILAR 07",0,2.36,.016,.91,.41);
    }
  }
  if (kind === "office") {
    if (index === 6) camera();
    if (index === 4) intercom();
    if (index === 1) {
      // Pipe leak, mineral streaks and a dark patch in the carpet.
      rod([1.06,.08,.041],[1.06,3.15,.041],.05,m.pole);
      for (const y of [.19,.27,1.64,2.76]) box(.145,.041,.156,1.06,y,.034,m.rust);
      add.card(1.73,1.1,...point(.9,.018,.48),m.shade,-Math.PI/2,0,p.yaw);
      for (let i=0; i<5; i++) {
        const h = .56+.43*Math.sin(i*3.47);
        box(.033,h,.015,.91+i*.069,h/2,-.031,m.fence);
      }
    }
  }
  if (kind === "market") {
    if (index === 1) camera();
    if (index === 3) {
      box(.13,2.25,.13,0,1.125,-.17,m.pole);
      box(.84,1.45,.15,0,1.71,-.08,m.roadSign);
      label("KM 47",0,2.12,.001,.8,.4);
    }
  }
  if (kind === "forest") {
    if (index === 1) {
      // Cold fire ring in the clearing, low enough to step over.
      const pit = (a,r,y) => point(.91+r*Math.cos(a),y,.73+r*Math.sin(a));
      add.card(1.47,1.47,...pit(0,0,.017),m.shade,-Math.PI/2);
      add.cyl(.45,.038,...pit(0,0,.021),m.tire,0,0,10);
      for(let i=0; i<11; i++) add.blob(.145+.023*Math.sin(i),...pit(i*Math.PI*2/11,.49,.082),m.rock);
      for(let i=0; i<4; i++)
        add.limb(pit(i*1.53,.37,.081),pit(i*1.53+2,.29,.1+i*.022),.065,.052,i%2 ? m.pole : m.bark);
    }
    if (index === 0 || index === 7) {
      for (const u of [-.4,.4]) box(.08,1.5,.09,u,.75,-.113,m.fence);
      box(1.17,.89,.11,0,1.47,-.065,m.crate);
      box(1.31,.105,.28,0,1.96,-.08,m.stump);
      label(index === 0 ? "TRILHA 01" : "GUARDA",0,1.83,-.004,1.08,.195);
    }
    if (index === 4) {
      add.cyl(.44,1.19,...point(.96,.595,.02),m.bark,0,0,9);
      add.cyl(.4,.023,...point(.96,1.2,.02),m.fence,0,0,9);
      add.cyl(.284,.025,...point(.96,1.205,.02),m.tire,0,0,8);
    }
  }
  if (kind === "snow") {
    // Survey pole with high-visibility bands and a weatherproof notice case.
    box(.12,2.43,.12,0,1.215,-.13,m.pole);
    for (const y of [.33,.71,2.12,2.35]) box(.14,.12,.14,0,y,-.13,m.stripe);
    box(.78,.88,.09,0,1.52,-.066,m.pole);
    box(.68,.77,.05,0,1.52,-.031,m.shelf);
    box(.91,.1,.32,0,2,-.056,m.canopy);
    add.blob(.51,...point(0,.03,-.05),m.snowCap,1.75);
    if (index === 3) {
      box(.47,1.94,.12,.93,.97,-.083,m.carRed);
      intercom();
      label("RÁDIO",.93,1.83,-.015,.42,.16,"#85261d");
      rod([.93,1.91,-.1],[.93,3.1,-.1],.02,m.metal);
    }
    if (index === 6) {
      rod([.81,0,-.16],[.81,5.32,-.16],.056,m.pole);
      const edge = (j,h) => point(.81+j*.28,5.13-.048*j+h,-.16+.12*Math.sin(j));
      for(let j=0; j<5; j++) {
        const a=edge(j,0), b=edge(j+1,0), c=edge(j+1,-.47), d=edge(j,-.47);
        const mat = j%2 ? m.canopy : m.stripe;
        add.triangle(a,d,b,mat);
        add.triangle(d,c,b,mat);
        add.triangle(a,b,d,mat);
        add.triangle(d,b,c,mat);
      }
    }
  }
}
