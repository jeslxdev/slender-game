import { rng } from "./maps.js";
import { woodland, trail, drawLandmarks } from "./highway.js";
import { sedan, roadLights, stationSign } from "./roadside.js";
// Aparência de cada tipo de mapa: texturas pintadas em canvas, céu, névoa, luz e
// adereços low-poly. O escritório (Nível 0) continua no caminho original do world.js.

// Ponto na base da parede, do lado do caminho, deslocado d metros.
const base = (add, x, z, side, d = 1.95) => [add.center(x) + side[0] * d, add.center(z) + side[1] * d];

function highwayCar(add, x, z, body, m, wagon) {
  const { length, width, height } = sedan;
  const half = length / 2;
  const box = (w, h, d, dx, y, dz, material) =>
    add.box(w, h, d, x + dx, y, z + dz, material);
  const roofX = wagon ? -0.56 : -0.18, roofW = wagon ? 2.66 : 1.87;
  const cabinX = wagon ? -0.43 : -0.18;
  add.card(5.15,2.48,x,.016,z,m.shade,-Math.PI/2);
  box(length - 0.3, 0.17, width - 0.24, 0, 0.31, 0, m.tire);
  add.taper(x, 0.59, z, length - 0.12, 0.48, width - 0.08, length, width, 0, body);
  add.taper(x, 0.9, z, length, 0.14, width, length - 0.26, width - 0.13, -0.025, body);
  add.taper(x + cabinX, 1.195, z, wagon ? 3.18 : 2.68, 0.45, 1.7, roofW, 1.48, roofX - cabinX, m.glass);
  add.taper(x + roofX, height - 0.035, z, roofW + 0.06, 0.07, 1.53, roofW - 0.09, 1.42, 0, body);
  for (let i = 0; i < 4; i++)
    box(0.025, 0.012, 0.88, half + 0.03, 0.65 + i * 0.047, 0, m.metal);
  for (const side of [-1, 1]) {
    const edge = side * half;
    // Frisos, vinco do capô, lanternas e molduras dos para-lamas.
    box(1.06, .011, .018, 1.62, .974, side*.69, m.pole);
    box(4.23, .067, .045, 0, .38, side*.888, m.tire);
    box(.14, .105, .016, -1.85, .751, side*.921, m.pole);
    box(.118, .085, .018, -1.85, .751, side*.923, body);
    if (wagon) box(.065,.46,.035,-1.12,1.193,side*.8,m.tire);
    for(const dx of [-1.43,1.43]) {
      for(let k=0;k<7;k++) {
        const a = (k+.5)*Math.PI/7;
        add.tilt(.18,.046,.089,x+dx+.38*Math.cos(a),.345+.38*Math.sin(a),z+side*.93,
          m.tire,0,0,a-Math.PI/2);
      }
    }
    // Vidros inclinados, para-choques, grade e placas.
    const endX = cabinX + side * (wagon ? 1.59 : 1.34);
    for (const face of [-1,1])
      add.limb([x + endX, 0.97, z + face * 0.85], [x + roofX + side * roofW / 2, 1.42, z + face * 0.74], 0.052, 0.043, body);
    if (wagon) {
      box(2.32, 0.045, 0.055, roofX, 1.57, side * 0.61, m.metal);
      for (const k of [-1,1]) box(0.09, 0.1, 0.055, roofX + k, 1.52, side * 0.61, m.tire);
    }
    add.tilt(0.105, 0.47, 0.035, x - 0.24, 1.195, z + side * 0.8, m.tire, -side * 0.24);
    box(2.63, 0.028, 0.03, -0.18, 0.964, side * 0.86, m.metal);
    add.limb([x + 1.15, 0.996, z + side * 0.7], [x + 1.07, 1.07, z + side * 0.1], 0.015, 0.014, m.tire);
    box(0.14, 0.16, width + 0.03, edge, 0.43, 0, m.tire);
    box(0.05, 0.22, 0.96, edge, 0.72, 0, m.tire);
    box(0.04, 0.13, 0.43, edge + side * 0.04, 0.67, 0, m.lineWhite);
    for (const end of [-1, 1]) {
      box(.078,.223,.418,edge,.737,end*.681,m.tire);
      box(.088,.163,.355,edge,.746,end*.681,side > 0 ? m.headlamp : m.tail);
      box(.093,.14,.018,edge,.746,end*.702,m.pole);
      box(.078,.069,.223,edge,.512,end*.625,side > 0 ? m.metal : m.tail);
      box(0.07, 0.17, 0.08, edge, 0.76, end * 0.9, m.bollard);
      const axle = x + end * 1.43;
      add.cyl(0.345, 0.26, axle, 0.345, z + side * 0.86, m.tire, Math.PI / 2, 0, 14);
      add.cyl(0.21, 0.03, axle, 0.345, z + side * 0.995, m.metal, Math.PI / 2, 0, 12);
      add.cyl(0.09, 0.04, axle, 0.345, z + side * 1.01, m.pole, Math.PI / 2);
      box(0.17, 0.04, 0.035, end * 0.51 - 0.42, 0.84, side * 0.93, m.metal);
      for (let i = 0; i < 6; i++) {
        const angle = i * Math.PI / 3;
        add.cyl(0.034, 0.025, axle + 0.151 * Math.sin(angle), 0.345 + 0.151 * Math.cos(angle), z + side * 1.012, m.tire, Math.PI / 2);
      }
    }
    box(0.16, 0.12, 0.26, 0.72, 1.02, side * 0.95, body);
    box(0.03, 0.09, 0.18, 0.635, 1.02, side * 0.97, m.metal);
    box(0.016, 0.49, 0.028, -0.24, 0.66, side * 0.92, m.tire);
    for (const offset of [-1.1, 0.79])
      box(0.017, 0.49, 0.028, offset, 0.66, side * 0.92, m.tire);
    box(2.12, 0.055, 0.03, 0, 0.57, side * 0.92, m.tire);
  }
}

export function parkedCar(add, x, z, column, m, snow) {
  const wagon = column % 2 === 0;
  const body = [m.pearl, m.carRed, m.carBlue, m.drum, m.metal][(column + Math.floor(z)) % 5];
  highwayCar(add, x, z, body, m, wagon);
  if (snow) {
    add.taper(x + (wagon ? -.56 : -.18),1.56,z,wagon ? 2.79 : 2, .18,1.61,wagon ? 2.38 : 1.63,1.32,.05,m.snowCap);
    add.taper(x+1.65,1.03,z,1.12,.14,1.74,.91,1.56,-.05,m.snowCap);
    for (const side of [-1,1]) {
      for (let i=-2;i<=2;i++) add.blob(.55+.15*Math.cos(i+z),x+i*.85,.06,z+side*.83,m.snowCap,1.45);
      for (const k of [-1,1]) add.cone(.043,.27,x+k*.74,1.33,z+side*.757,m.ice,5);
    }
  } else {
    for (const side of [-1,1]) {
      add.box(5,.009,.09,x,.012,z+side*1.58,m.lineWhite);
      // Low rubber wheel stops sit directly in front of each front tire.
      add.box(.19,.115,.61,x+1.82,.0575,z+side*.85,m.tire);
      add.box(.12,.01,.35,x+1.82,.119,z+side*.85,m.bollard);
    }
  }
}

function deadTree(add, cx, cz, random, mats, tall) {
  add.cyl(0.2, tall, cx, tall / 2, cz, mats.deadwood, (random() - 0.5) * 0.1, (random() - 0.5) * 0.1, 5);
  for (let k = 0; k < 5; k++) {
    const y = tall * (0.45 + random() * 0.5),
      a = random() * Math.PI * 2,
      len = 0.9 + random() * 1.4;
    add.tilt(0.08, len, 0.08, cx + Math.cos(a) * len * 0.4, y, cz + Math.sin(a) * len * 0.4, mats.deadwood, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
  }
}

export const THEMES = {
  market: {
    outdoor: true,
    natural: true,
    trees: "broad",
    freeLamp: true,
    background: 0x0c0f15,
    fog: [0x121620, 0.045],
    hemi: [0xb9c4e0, 0x3a3328, 0.9],
    rim: 0.9,
    baseLight: 0.06,
    tint: [1.05, 0.95, 0.8],
    wallRepeat: 2,
    floorScale: 3,
    // Zonas do chão: pista, pátio do posto, piso do mercado e mato.
    floorType(x, z) {
      if (z >= 3 && z <= 6) return "road";
      if (z >= 7 && z <= 11 && x >= 7 && x <= 19) return "lot";
      if (z >= 12 && z <= 19 && x >= 9 && x <= 17) return "vinyl";
      return trail(x, z) ? "trail" : "floor";
    },
    indoor: (x, z) => z >= 12 && z <= 19 && x >= 9 && x <= 17,
    wallBucket: "store",
    surfaces: {
      trail(g, w, h, { grain, random }) {
        grain(g, w, h, [68, 54, 38], 38);
        for (let i = 0; i < 190; i++) {
          g.fillStyle = i % 2 ? "#31291d" : "#544931";
          g.fillRect(random() * w, random() * h, 1 + random() * 5, 2);
        }
      },
      road(g, w, h, { grain, random }) {
        grain(g, w, h, [44, 45, 48], 26);
        for (let i = 0; i < 6; i++) {
          g.fillStyle = "rgba(20,20,22," + (0.3 + random() * 0.3) + ")";
          g.fillRect(random() * w, random() * h, 30 + random() * 70, 20 + random() * 50);
        }
        g.strokeStyle = "#1a1a1b";
        for (let i = 0; i < 14; i++) {
          g.beginPath();
          let x = random() * w, y = random() * h;
          g.moveTo(x, y);
          for (let j = 0; j < 6; j++) g.lineTo((x += (random() - 0.5) * 40), (y += (random() - 0.5) * 40));
          g.stroke();
        }
      },
      lot(g, w, h, { grain, random }) {
        grain(g, w, h, [96, 96, 92], 20);
        g.strokeStyle = "#5a5a56";
        g.lineWidth = 2;
        for (let x = 0; x <= w; x += w / 2) (g.beginPath(), g.moveTo(x, 0), g.lineTo(x, h), g.stroke());
        for (let y = 0; y <= h; y += h / 2) (g.beginPath(), g.moveTo(0, y), g.lineTo(w, y), g.stroke());
        for (let i = 0; i < 2; i++) {
          g.fillStyle = "rgba(15,12,10," + (0.08 + random() * 0.09) + ")";
          g.beginPath();
          g.ellipse(random() * w, random() * h, 10 + random() * 30, 6 + random() * 18, random() * 3, 0, 7);
          g.fill();
        }
      },
      vinyl(g, w, h, { grain }) {
        grain(g,w,h,[120,116,104],30);
        g.globalAlpha = .65;
        const n = 8, s = w / n;
        for (let i = 0; i < n; i++)
          for (let j = 0; j < n; j++) {
            g.fillStyle = (i + j) % 2 ? "#8c8a80" : "#b9b6a6";
            g.fillRect(i * s, j * s, s-1, s-1);
          }
        g.globalAlpha = 1;
      },
      store(g, w, h, { grain, random }) {
        // Parede de bloco pintado: faixa vermelha embaixo, sujeira escorrendo.
        grain(g, w, h, [176, 172, 160], 16);
        g.strokeStyle = "#8f8b80";
        for (let y = 0; y < h; y += 32) {
          g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
          for (let x = (y / 32) % 2 ? 0 : 32; x < w; x += 64) (g.beginPath(), g.moveTo(x, y), g.lineTo(x, y + 32), g.stroke());
        }
        g.fillStyle = "#7d2a22";
        g.fillRect(0, h - 110, w, 70);
        g.fillStyle = "#3a3632";
        g.fillRect(0, h - 40, w, 40);
        for (let i = 0; i < 40; i++) {
          g.fillStyle = "rgba(60,48,30," + (0.06 + random() * 0.12) + ")";
          g.fillRect(random() * w, random() * 40, 3 + random() * 6, 40 + random() * 200);
        }
      },
    },
    wall(g, w, h, { grain }) {
      grain(g, w, h, [60, 70, 52], 30);
    },
    floor(g, w, h, { grain, random }) {
      // Mato baixo e terra com folhas secas.
      grain(g, w, h, [46, 52, 34], 34);
      for (let i = 0; i < 260; i++) {
        g.strokeStyle = "rgba(" + (60 + random() * 40) + "," + (80 + random() * 40) + ",40,0.8)";
        const x = random() * w, y = random() * h;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + (random() - 0.5) * 6, y - 4 - random() * 8); g.stroke();
      }
      for (let i = 0; i < 40; i++) {
        g.fillStyle = "rgba(" + (90 + random() * 50) + ",60,25,0.7)";
        g.beginPath(); g.ellipse(random() * w, random() * h, 3, 1.6, random() * 3, 0, 7); g.fill();
      }
    },
    lamp(x, z) {
      if (z >= 13 && z <= 18 && x >= 9 && x <= 17) return (x === 9 || x === 13 || x === 17) && (z === 13 || z === 17);
      if (z >= 8 && z <= 11 && x >= 7 && x <= 19) return [8,11,14,17].includes(x) && (z === 9 || z === 11);
      return z === 3 && roadLights.some(light => light.column === x);
    },
    fixture(add, lx, lz, mats, height, side, x, z) {
      if (z >= 13 && z <= 18) {
        // Calha fluorescente do mercado.
        add.box(0.3, 0.08, 2.2, lx, height - 0.06, lz, mats.sodium);
        return;
      }
      if (z >= 8 && z <= 11) return; // a luz do posto vem da marquise
      // Lamps stand on the verge, even when there is no neighbouring wall.
      const { z: pz } = roadLights.find(light => light.column === x);
      add.box(.14,6.2,.14,lx,3.1,pz,mats.pole);
      add.box(.28,.42,.28,lx,.21,pz,mats.curb);
      add.box(.1,.09,1.68,lx,6.15,pz+.8,mats.pole);
      add.limb([lx,5.47,pz],[lx,6.13,pz+1],.045,.045,mats.pole);
      add.box(.45,.15,.82,lx,6.06,pz+1.63,mats.pole);
      add.box(.38,.045,.72,lx,5.97,pz+1.63,mats.sodium);
    },
    prop(add, x, z, random, mats, side) {
      if (!side || z < 2 || z > 7) return;
      // Beira da pista: guard-rail amassado e placas.
      const [bx, bz] = base(add, x, z, side, 1.6);
      if (side[1] !== 0) {
        add.box(3.6, 0.32, 0.06, bx, 0.62, bz, mats.metal || mats.pole);
        for (const k of [-1.5, 0, 1.5]) add.box(0.1, 0.7, 0.1, bx + k, 0.35, bz, mats.pole);
      }
      if (random() < 0.15) {
        add.box(0.08, 2.4, 0.08, bx, 1.2, bz, mats.pole);
        add.box(0.9, 0.6, 0.04, bx, 2.3, bz, mats.roadSign);
      }
    },
    // Peças desenhadas uma a uma: marquise, bombas, carros, prateleiras, letreiros.
    special(add, plan, mats, height, sign) {
      const c = add.center, T = 3.6;
      drawLandmarks(add, mats, sign);
      // A saída fica junto à grade dianteira da viatura.
      const patrol = T - sedan.length / 2 - 0.08;
      highwayCar(add, patrol, c(4), mats.pearl, mats, false);
      add.box(0.34, 0.07, 1.3, patrol, 1.52, c(4), mats.tire);
      for (const side of [-1, 1]) {
        add.box(0.31, 0.14, 0.55, patrol, 1.62, c(4) + side * 0.34, side > 0 ? mats.pump : mats.prodC);
        add.box(4.49, 0.17, 0.025, patrol, 0.73, c(4) + side * 0.92, mats.carBlue);
      }
      // A copa usa uma semente separada para não deslocar os troncos da física.
      const branches = rng(47219);
      for (const { x, z, h } of woodland(plan, c))
        broadTree(add, x, z, h, branches, mats, true);
      const x0 = c(7) - T / 2, x1 = c(19) + T / 2, z0 = c(8) - T / 2, z1 = c(11) + T / 2;
      const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
      // Marquise do posto com faixa vermelha e luzes embutidas.
      add.box(x1 - x0, 0.5, z1 - z0, mx, 5.3, mz, mats.canopy);
      add.box(x1 - x0 + 0.05, 0.3, z1 - z0 + 0.05, mx, 5.25, mz, mats.stripe);
      for (const lx of [c(8), c(11), c(14), c(17)]) for (const lz of [c(9), c(11)]) add.box(1.2, 0.04, 0.6, lx, 5.03, lz, mats.sodium);
      plan.forEach((row, z) =>
        [...row].forEach((v, x) => {
          const cx = c(x), cz = c(z);
          if (v === "P") {
            const number = String(1 + (x - 9) / 3 + (z - 8) * 2).padStart(2, "0");
            add.box(.97,.69,.4,cx,3.32,cz,mats.pole);
            for (const face of [-1,1])
              sign(number,"#90281d","#fff1cb",cx,3.32,cz+face*.204,face>0?0:Math.PI,.91,.63);
            add.card(4.18,3.26,cx,.015,cz,mats.shade,-Math.PI/2);
            add.box(3.2, 0.25, 2.4, cx, 0.125, cz, mats.curb);
            add.box(0.35, 5.0, 0.35, cx, 2.6, cz, mats.canopy);
            for (const d of [-0.95, 0.95]) {
              add.box(0.7, 1.7, 0.55, cx + d, 1.1, cz, mats.pump);
              add.box(0.5, 0.35, 0.57, cx + d, 1.55, cz, mats.screen);
              add.box(0.72, 0.2, 0.57, cx + d, 1.95, cz, mats.canopy);
              const px = cx + d;
              add.box(0.56, 0.13, 0.58, px, 1.16, cz, mats.metal);
              add.box(0.43, 0.21, 0.59, px, 1.57, cz, mats.dial);
              for (const offset of [-0.15, 0, 0.15])
                add.box(0.085, 0.06, 0.6, px + offset, 1.16, cz, mats.tire);
              const side = Math.sign(d);
              const hose = [[0.34, 1.79], [0.55, 1.61], [0.62, 0.66],
                [0.58, 0.43], [0.43, 0.36], [0.27, 0.51], [0.26, 1.02]]
                .map(([u, y], i) => [px + u * side, y, cz - Math.min(i * 0.1, 0.34)]);
              for (let i = 1; i < hose.length; i++)
                add.limb(hose[i - 1], hose[i], 0.026, 0.026, mats.tire);
              add.tilt(0.1, 0.26, 0.1, px + side * 0.23, 1.07, cz - 0.35, mats.prodD, 0, 0, side * 0.45);
              add.box(0.74, 0.1, 0.6, px, 0.38, cz, mats.tire);
            }
            for (const [ex, ez] of [[-1.5, -1.1], [1.5, -1.1], [-1.5, 1.1], [1.5, 1.1]])
              add.cyl(0.11, 0.9, cx + ex, 0.45, cz + ez, mats.bollard, 0, 0, 8);
          } else if (v === "C") {
            highwayCar(add, cx, cz, x % 3 === 1 ? mats.carBlue : x < 10 ? mats.carRed : mats.metal, mats, x % 2 === 0);
          } else if (v === "A") {
            add.box(0.2, 1.92, T, cx, 0.96, cz, mats.shelf);
            const goods = [mats.prodA, mats.prodB, mats.prodC, mats.prodD];
            for (const side of [-1, 1])
              add.box(0.08, 1.92, 0.08, cx + side * 0.75, 0.96, cz - 1.75, mats.metal);
            for (let level = 0; level < 4; level++) {
              const y = 0.18 + level * 0.47;
              add.box(1.62, 0.065, T, cx, y - 0.033, cz, mats.shelf);
              for (const side of [-1, 1]) for (let k = 0; k < 10; k++) {
                const seed = x * 13 + z * 7 + k * 5 + level + side;
                const px = cx + side * 0.62, pz = cz - 1.56 + k * 0.345;
                if (k % 3 === 1)
                  add.box(0.03, 0.05, 0.15, cx + side * 0.815, y - 0.03, pz, mats.lineWhite);
                if (seed % 7 < 2) continue;
                const label = goods[(level + x + Math.floor(k / 3)) % 4];
                if (level === 1 || level === 2) {
                  const bottle = level === 1;
                  const h = bottle ? 0.27 : 0.22;
                  add.cyl(0.09, h, px, y + h / 2, pz, label, 0, 0, 8);
                  add.cyl(0.094, 0.05, px, y + 0.13, pz, mats.lineWhite, 0, 0, 8);
                  add.cyl(bottle ? 0.045 : 0.092, bottle ? 0.1 : 0.018, px, y + h, pz, mats.metal);
                  if (bottle) add.cyl(0.048, 0.04, px, y + 0.34, pz, mats.stripe);
                } else {
                  add.box(0.26, 0.34, 0.27, px, y + 0.17, pz, label);
                  add.box(0.27, 0.1, 0.21, px, y + 0.21, pz, mats.lineWhite);
                  add.box(.275,.032,.155,px,y+.221,pz,mats.screen);
                  add.box(.275,.016,.113,px,y+.184,pz,label);
                  add.box(0.27, 0.035, 0.27, px, y + 0.06, pz, mats.prodB);
                }
              }
            }
          } else if (v === "K") {
            add.box(T, 0.05, 1.44, cx, 1.07, cz, mats.metal);
            add.box(0.54, 0.12, 0.46, cx + 0.6, 1.14, cz - 0.16, mats.tire);
            add.box(0.38, 0.17, 0.02, cx + 0.6, 1.29, cz - 0.21, mats.prodD);
            add.box(3.6, 1.05, 1.4, cx, 0.525, cz, mats.counter);
            add.box(0.5, 0.35, 0.4, cx + 0.6, 1.25, cz, mats.screen);
          }
        }),
      );
      // Telhado do mercado.
      add.box(c(18) - c(8) + T + 0.4, 0.35, c(19) - c(12) + T + 0.4, (c(8) + c(18)) / 2, height + 0.17, (c(12) + c(19)) / 2, mats.roof);
      // Faixas da rodovia.
      for (let x = 0.6; x < (plan[0].length - 1) * T; x += 4) add.box(2.2, 0.02, 0.16, x, 0.012, 5 * T, mats.lineYellow);
      for (const zz of [3 * T + 0.3, 7 * T - 0.3]) add.box((plan[0].length - 2) * T, 0.02, 0.14, plan[0].length * T / 2, 0.012, zz, mats.lineWhite);
      // Totem do posto e letreiro do mercado.
      const { x: sx, z: sz } = stationSign;
      add.box(.3,7,.3,sx,3.5,sz,mats.pole);
      add.box(2.9,2.08,.32,sx,6.73,sz,mats.pole);
      for(const dir of [-1,1]) {
        const yaw = dir > 0 ? 0 : Math.PI;
        sign("POSTO 47","#9b2a22","#f2e6c8",sx,7.2,sz+dir*.17,yaw,2.8,1.05);
        sign("GAS 6,49","#101010","#e8c040",sx,6.3,sz+dir*.17,yaw,2.8,.8);
      }
      // Both sliding entrances have a raised fascia, a threshold and a mat.
      for (const [column,edge,face,title] of [[13,12,-1,"MERCADO"],[16,20,1,"SERVIÇO"]]) {
        const x = c(column), z = edge*T, yaw = face < 0 ? Math.PI : 0;
        add.box(4.6,1.17,.31,x,height+.8,z,mats.pole);
        sign(title,"#1f3a5a","#f2e8cb",x,height+.8,z+face*.162,yaw,4.4,1.04);
        add.box(3.6,.03,.27,x,.015,z,mats.metal);
        add.box(2.08,.027,1.24,x,.016,z-face*.93,mats.tire);
        for(const side of [-1,1]) {
          add.box(.13,1.34,.12,x+side*1.53,height+.7,z-face*.17,mats.metal);
          add.box(.12,2.72,.18,x+side*1.75,1.36,z,mats.pole);
          add.box(.29,.51,.18,x+side*2.12,2.22,z+face*.06,mats.pole);
          add.box(.19,.4,.18,x+side*2.12,2.22,z+face*.095,mats.sodium);
        }
        add.box(4.99,.1,.97,x,height-.04,z+face*.39,mats.roof);
        add.box(4.99,.08,.06,x,height-.08,z+face*.87,mats.stripe);
        add.box(2.52,.045,.21,x,height-.113,z+face*.59,mats.sodium);
      }
      // Checkout identification hangs above the actual clerk.
      for (const u of [-.8,.8]) add.box(.024,.42,.024,c(10)+.6+u,height-.2,c(18),mats.metal);
      add.box(1.89,.43,.07,c(10)+.6,height-.6,c(18),mats.pole);
      sign("CAIXA","#224033","#ffe8be",c(10)+.6,height-.6,c(18)-.04,Math.PI,1.84,.39);
    },
  },
  forest: {
    outdoor: true,
    natural: true,
    background: 0x07090c,
    fog: [0x0a0f12, 0.075],
    hemi: [0x7f93b8, 0x1f2a1c, 0.75],
    rim: 0.6,
    baseLight: 0.11,
    tint: [0.78, 0.95, 0.85],
    wallRepeat: 2,
    floorScale: 2.4,
    wall(g, w, h, { grain, random }) {
      // Mata fechada: troncos verticais na frente de folhagem escura.
      grain(g, w, h, [34, 52, 33], 26);
      for (let i = 0; i < 220; i++) {
        g.fillStyle = random() < 0.5 ? "#1d2d1c" : "#3b5634";
        const x = random() * w,
          y = random() * h * 0.7;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + 10 + random() * 16, y + 18 + random() * 20);
        g.lineTo(x - 10 - random() * 16, y + 18 + random() * 20);
        g.fill();
      }
      for (let x = 10; x < w; x += 40 + random() * 50) {
        const tw = 10 + random() * 14;
        g.fillStyle = "#2a2018";
        g.fillRect(x, h * 0.25, tw, h);
        g.fillStyle = "#3d2f22";
        g.fillRect(x + 2, h * 0.25, 3, h);
      }
      g.fillStyle = "#1a1d12";
      g.fillRect(0, h - 40, w, 40);
    },
    floor(g, w, h, { grain, random }) {
      grain(g, w, h, [62, 52, 36], 34);
      for (let i = 0; i < 900; i++) {
        g.fillStyle = ["#5b3d1f66", "#3a4a2466", "#7a5a2a55", "#22201855"][i % 4];
        g.fillRect(random() * w, random() * h, 2 + random() * 4, 1 + random() * 2);
      }
    },
    prop(add, x, z, random, mats, side) {
      const cx = add.center(x) + (random() - 0.5) * 1.2,
        cz = add.center(z) + (random() - 0.5) * 1.2,
        tall = 5.5 + random() * 3.5;
      if (random() < 0.55) {
        if (random() < 0.6) pineTree(add, cx, cz, tall, random, mats, false);
        else broadTree(add, cx, cz, tall * 0.8, random, mats);
      } else {
        // Árvore morta, só galhos secos.
        deadTree(add, cx, cz, random, mats, tall * 0.85);
      }
      if (!side) return;
      const [bx, bz] = base(add, x, z, side, 1.7),
        detail = random();
      if (detail < 0.25) {
        // Totem de galhos amarrados em X, de frente para a trilha.
        const yaw = Math.atan2(side[0], side[1]);
        add.tilt(0.06, 1.7, 0.06, bx, 0.85, bz, mats.deadwood, 0, yaw, 0.55);
        add.tilt(0.06, 1.7, 0.06, bx, 0.85, bz, mats.deadwood, 0, yaw, -0.55);
        add.tilt(0.06, 1.2, 0.06, bx, 0.6, bz, mats.deadwood, 0, yaw, 0);
        for (let j=0;j<5;j++) add.cyl(.091,.018,bx,.80+j*.025,bz,mats.crate,0,0,8);
      } else if (detail < 0.45) {
        add.cyl(.32,.45,bx,.22,bz,mats.stump,0,0,8);
        for (let i=0;i<5;i++) {
          const a = i*1.26;
          add.limb([bx,.25,bz],[bx+.62*Math.cos(a),.015,bz+.62*Math.sin(a)],.13,.03,mats.bark);
          add.cyl(.28-.05*i,.013,bx,.45+i*.004,bz,i%2?mats.crate:mats.fence,0,0,9);
        }
      } else if (detail < 0.6) {
        const end = d => [bx+side[1]*d,.22,bz-side[0]*d];
        add.limb(end(-1.3),end(1.3),.22,.19,mats.deadwood);
        for(const d of [-1,1]) add.limb(end(d*1.3),end(d*1.32),.16,.16,mats.crate);
      } else if (detail < 0.68) {
        // A entrada acompanha a direção da trilha.
        const yaw=Math.atan2(side[0],side[1]);
        const point=(u,y,v)=>[bx+side[1]*u+side[0]*v,y,bz-side[0]*u+side[1]*v];
        for (const d of [-1,1]) {
          add.tilt(1.43,.047,1.75,...point(d*.43,.57,-.66),mats.tent,0,yaw,-d*.92);
          add.limb(point(0,1.15,.24),point(d*.86,.02,.24),.024,.024,mats.fence);
          add.limb(point(0,1.15,.24),point(d*1.22,.02,.47),.009,.009,mats.paper);
        }
        const apex = point(0,1.14,.21);
        add.triangle(point(-.83,.04,.21),point(-.42,.04,.21),apex,mats.tent);
        add.triangle(point(-.42,.04,.21),point(.42,.04,.21),apex,mats.tire);
        add.triangle(point(.42,.04,.21),point(.83,.04,.21),apex,mats.tent);
        add.tilt(1.67,.06,1.72,...point(0,.04,-.65),mats.tire,0,yaw,0);
        add.tilt(.54,.12,1.35,...point(.16,.118,-.12),mats.drum,0,yaw,0);
        add.limb(point(-.15,.23,.41),point(.47,.23,.41),.12,.12,mats.crate);
      } else if (detail < 0.8) {
        add.tilt(0.8, 0.5, 0.7, bx, 0.25, bz, mats.rock, 0, random() * 3, 0.1);
      }
    },
  },
  snow: {
    outdoor: true,
    background: 0x9aa3ab,
    fog: [0x9ea7af, 0.082],
    hemi: [0xe6eef7, 0x8a96a3, 1.3],
    rim: 1.2,
    baseLight: 0.3,
    tint: [0.94, 0.98, 1.06],
    wallRepeat: 1,
    floorScale: 3,
    snow: true,
    natural: true,
    wall(g, w, h, { grain, random }) {
      // Montes de neve com gelo azulado e camadas de vento.
      grain(g, w, h, [150, 164, 180], 22);
      for (let i = 0; i < 40; i++) {
        g.strokeStyle = "rgba(150,170,190," + (0.15 + random() * 0.25) + ")";
        g.lineWidth = 1 + random() * 3;
        g.beginPath();
        const y = random() * h;
        g.moveTo(0, y);
        g.bezierCurveTo(w * 0.3, y - 20 + random() * 40, w * 0.7, y - 20 + random() * 40, w, y);
        g.stroke();
      }
      g.fillStyle = "#f4f8fb";
      g.fillRect(0, 0, w, 50);
    },
    floor(g, w, h, { grain, random }) {
      grain(g, w, h, [226, 232, 238], 14);
      for (let i = 0; i < 300; i++) {
        g.fillStyle = "rgba(160,175,190,.25)";
        g.fillRect(random() * w, random() * h, 3 + random() * 10, 1);
      }
    },
    prop(add, x, z, random, mats, side) {
      const cx = add.center(x),
        cz = add.center(z),
        tall = 4.5 + random() * 2.5,
        roll = random();
      if (roll < 0.45) {
        pineTree(add, cx, cz, tall * 1.2, random, mats, true);
      } else if (roll < 0.7) {
        deadTree(add, cx, cz, random, { deadwood: mats.ice }, tall * 0.8);
      } else if (roll < 0.85) {
        add.blob(1.25,cx,.43,cz,mats.rock);
        add.blob(1.23,cx,.9,cz,mats.snowCap,1.7);
      }
      if (!side) return;
      const [bx, bz] = base(add, x, z, side, 1.5),
        detail = random(),
        yaw = Math.atan2(side[1], -side[0]);
      if (detail < 0.12) {
        add.blob(.81,bx,.17,bz,mats.snowCap,1.25);
        add.blob(.52,bx+side[1]*.64,.1,bz+side[0]*.64,mats.ice,1.2);
      } else if (detail < 0.4) {
        // Cerca quebrada.
        for (let k = -1; k <= 1; k++)
          add.tilt(0.1, 1.1, 0.1, bx + side[1] * k * 0.9, 0.5, bz + side[0] * k * 0.9, mats.fence, (random() - 0.5) * 0.4, 0, (random() - 0.5) * 0.4);
        for (const y of [.42,.83]) {
          add.tilt(2.1,.11,.08,bx,y,bz,mats.fence,0,Math.atan2(side[0],side[1]),.12);
          add.tilt(2.08,.047,.095,bx,y+.071,bz,mats.snowCap,0,Math.atan2(side[0],side[1]),.12);
        }
      } else if (detail < 0.5) {
        // Placa de estrada entortada pelo vento.
        add.tilt(0.08, 1.8, 0.08, bx, 0.9, bz, mats.pole, 0.2, 0, 0.1);
        add.tilt(0.8, 0.4, 0.05, bx, 1.7, bz, mats.neon, 0.2, 0.6, 0.1);
      }
    },
  },
  garage: {
    outdoor: false,
    background: 0x15120d,
    fog: [0x17130d, 0.06],
    hemi: [0xffd9a0, 0x4a3f30, 1.0],
    rim: 1.0,
    baseLight: 0.05,
    tint: [1.08, 0.9, 0.66],
    wallRepeat: 1,
    floorScale: 3.6,
    wall(g, w, h, { grain, random }) {
      grain(g, w, h, [128, 126, 118], 26);
      for (let i = 0; i < 120; i++) {
        g.fillStyle = "#5d5a5222";
        g.fillRect(random() * w, random() * h, 1 + random() * 4, 20 + random() * 120);
      }
      // Faixa de segurança e número do pilar.
      for (let x = -40; x < w; x += 40) {
        g.fillStyle = "#c9a227";
        g.beginPath();
        g.moveTo(x, h - 70);
        g.lineTo(x + 20, h - 70);
        g.lineTo(x + 50, h - 20);
        g.lineTo(x + 30, h - 20);
        g.fill();
      }
      g.fillStyle = "#1b1b1a";
      g.fillRect(0, h - 20, w, 20);
      g.font = "bold 64px monospace";
      g.fillStyle = "#2c2c2a99";
      g.fillText("B3", 70, 200);
    },
    floor(g, w, h, { grain, random }) {
      grain(g, w, h, [92, 92, 90], 22);
      for (let i = 0; i < 20; i++) {
        const x = random() * w,
          y = random() * h,
          r = 10 + random() * 40;
        const a = g.createRadialGradient(x, y, 0, x, y, r);
        a.addColorStop(0, "#1f1d1a55");
        a.addColorStop(1, "transparent");
        g.fillStyle = a;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      }

    },
    ceiling(g, w, h, { grain }) {
      grain(g, w, h, [96, 95, 90], 20);
      g.fillStyle = "#4a4945";
      g.fillRect(0, h / 2 - 8, w, 16);
    },
    prop(add, x, z, random, mats, side) {
      if (!side) return;
      const [bx, bz] = base(add, x, z, side, 1.9),
        roll = random();
      if (roll < 0.3) {
        // Cones e tambores esquecidos perto dos pilares.
        for (const d of [0,.53]) {
          const px=bx+side[1]*d,pz=bz+side[0]*d;
          add.box(.445,.045,.445,px,.023,pz,mats.tire);
          add.cone(.2,.61,px,.34,pz,mats.cone,9);
          for (const h of [.24,.41]) add.cyl((.69-h)*.33,.066,px,h,pz,mats.lineWhite,0,0,9);
        }
      } else if (roll < 0.5) {
        add.cyl(.32,.95,bx,.475,bz,mats.drum,0,0,12);
        for (const h of [.03,.31,.64,.94]) add.cyl(.334,.037,bx,h,bz,mats.rust,0,0,12);
        add.cyl(.052,.025,bx+.18,.96,bz,mats.tire);
        add.cyl(.322,.13,bx,.5,bz,mats.bollard,0,0,12);
      } else if (roll < 0.62) {
        // Porta de carro arrancada encostada no pilar.
        const yaw = Math.atan2(side[0],side[1]);
        add.tilt(1.1,.63,.105,bx,.345,bz,mats.carRed,-.25,yaw,0);
        add.tilt(1.04,.44,.065,bx-side[0]*.137,.861,bz-side[1]*.137,mats.tire,-.25,yaw,0);
        add.tilt(.945,.375,.07,bx-side[0]*.137,.861,bz-side[1]*.137,mats.glass,-.25,yaw,0);
        add.tilt(.22,.04,.13,bx,.56,bz,mats.metal,0,yaw,0);
      } else if (roll < 0.75) {
        // Caixas de mudança largadas e papéis.
        add.box(0.5, 0.4, 0.5, bx, 0.2, bz, mats.crate);
        add.tilt(0.4, 0.02, 0.3, bx + 0.4, 0.01, bz + 0.3, mats.paper, 0, 0.7, 0);
      }
    },
    special(add, plan, m, height, sign) {
      // Linhas de serviço com abraçadeiras sob a laje e orientação por setor.
      for(const [i,z] of [3,9,15,21].entries()) {
        const cz = add.center(z), mid=add.center(13);
        for(const side of [-1,1]) {
          const dz=cz+side*.19;
          add.cyl(.083,90,mid,height-.19,dz,side<0?m.rust:m.pole,0,Math.PI/2,8);
          for(let x=2;x<26;x+=3) {
            add.cyl(.105,.08,add.center(x),height-.19,dz,m.metal,0,Math.PI/2,8);
            add.box(.057,.16,.062,add.center(x),height-.08,dz,m.metal);
          }
        }
        for(const x of [6,18]) {
          const cx=add.center(x);
          for(const side of [-1,1]) add.box(.033,.53,.033,cx+side*.91,height-.27,cz,m.metal);
          add.box(2.17,.42,.065,cx,height-.66,cz,m.pole);
          // Each sign identifies the row under it, with the same colour on both faces.
          const colour = ["#23493b","#324568","#733321","#634f20"][i];
          for(const side of [-1,1])
            sign("B3 / SETOR " + "ABCD"[i],colour,"#efe4c6",cx,height-.66,cz+side*.036,side===1?0:Math.PI,2.14,.39);
        }
      }
    },
    lamp: (x, z, circuit) => circuit % 4 === 0,
    fixture(add, lx, lz, mats, height) {
      add.box(1.2, 0.06, 0.2, lx, height - 0.04, lz, mats.pole);
      add.box(1.1, 0.04, 0.12, lx, height - 0.09, lz, mats.sodium);
    },
  },
};

// Nível 0: mobília de escritório abandonada encostada nas paredes.
export function officeProp(add, x, z, roll, mats, side, height) {
  const bx = add.center(x) + side[0] * 2.1,
    bz = add.center(z) + side[1] * 2.1,
    yaw = Math.atan2(side[0], side[1]);
  const piece = (w,h,d,u,y,v,m,rz=0) =>
    add.tilt(w,h,d,bx+side[1]*u+side[0]*v,y,bz-side[0]*u+side[1]*v,m,0,yaw,rz);
  if (roll < 0.18) {
    // Seat, back and five casters tied to one swivel column.
    piece(.52,.09,.48,0,.47,0,mats.chair);
    piece(.49,.41,.079,0,.81,-.205,mats.chair);
    piece(.085,.39,.06,0,.6,-.19,mats.metal);
    add.cyl(.046,.37,bx,.27,bz,mats.metal,0,0,7);
    for(let i=0;i<5;i++) {
      const a=i*2*Math.PI/5;
      const px=bx+.276*Math.cos(a), pz=bz+.276*Math.sin(a);
      add.limb([bx,.13,bz],[px,.071,pz],.032,.023,mats.metal);
      add.cyl(.048,.061,px,.048,pz,mats.chair,0,0,6);
    }
  } else if (roll < 0.34) {
    // Quatro gavetas, uma aberta com pastas suspensas.
    piece(.63,1.45,.55,0,.725,0,mats.cabinet);
    piece(.65,.045,.61,0,1.47,.015,mats.metal);
    piece(.585,1.36,.023,0,.735,.28,mats.void);
    for (let i=0;i<4;i++) {
      const y=.23+i*.338, front=i===2?.575:.304;
      if(i===2) {
        piece(.55,.026,.3,0,y-.14,.43,mats.metal);
        for(const u of [-.267,.267]) piece(.022,.22,.29,u,y-.04,.43,mats.cabinet);
        for(let k=0;k<7;k++) {
          const v=.308+k*.038;
          piece(.49,.274,.026,0,y,v,k%2?mats.carton:mats.paperPile);
          piece(.12,.045,.016,(k%3-1)*.15,y+.15,v,mats.paperPile);
        }
      }
      piece(.562,.312,.035,0,y,front,mats.cabinet);
      piece(.205,.072,.012,0,y+.068,front+.022,mats.metal);
      piece(.17,.044,.014,0,y+.068,front+.025,mats.paperPile);
      piece(.126,.009,.01,0,y+.068,front+.032,mats.chair);
      for (const u of [-.097,.097]) piece(.022,.025,.06,u,y-.046,front+.04,mats.chair);
      piece(.216,.029,.025,0,y-.046,front+.073,mats.metal);
    }
  } else if (roll < 0.44) {
    // Armário duplo de vestiário, grelhas e etiquetas desencontradas.
    piece(1.03,1.91,.54,0,.98,0,mats.chair);
    piece(1.08,.052,.61,0,1.96,.015,mats.cabinet);
    for (const dir of [-1,1]) {
      const u=dir*.254;
      piece(.49,1.84,.04,u,1,.274,mats.cabinet);
      for (const y of [.24,1.63]) for(let i=0;i<5;i++)
        piece(.3,.017,.018,u,y+i*.042,.3,mats.chair);
      piece(.155,.078,.022,u,1.45+dir*.03,.3,mats.paperPile);
      piece(.102,.014,.024,u,1.45+dir*.03,.302,mats.chair);
      piece(.077,.25,.035,dir*.109,.99,.31,mats.chair);
      piece(.028,.174,.068,dir*.109,.99,.346,mats.metal);
      for (const y of [.28,1.04,1.72]) piece(.04,.092,.045,dir*.484,y,.3,mats.metal);
    }
  } else if (roll < 0.54) {
    // Hinged caution sign. Both legs meet at the handle.
    for (const dir of [-1,1]) {
      const v = .48+dir*.088;
      add.tilt(.32,.6,.03,bx+side[0]*v,.291,bz+side[1]*v,mats.warning,-dir*.3,yaw,0);
      for (const h of [.136,.376])
        piece(.22,.025,.022,0,h,.48+dir*(.198-.31*h),mats.chair);
      piece(.029,.104,.034,0,.281,.48+dir*.107,mats.chair);
      piece(.029,.029,.034,0,.192,.48+dir*.137,mats.chair);
    }
    piece(.21,.07,.055,0,.585,.48,mats.chair);
  } else if (roll < 0.66) {
    // Placa do forro caída e o buraco escuro no teto.
    add.tilt(0.6, 0.02, 0.6, bx + side[0] * 0.5, 0.02, bz + side[1] * 0.5, mats.tile, 0, yaw + 0.4, 0.05);
    add.tilt(0.6, 0.02, 0.6, bx + side[0] * 0.5, height - 0.01, bz + side[1] * 0.5, mats.void, 0, 0, 0);
  } else if (roll < 0.72) {
    // Bebedouro.
    add.tilt(0.4, 0.9, 0.35, bx, 0.45, bz, mats.metal, 0, yaw, 0);
    add.cyl(.117,.075,bx,.925,bz,mats.chair,0,0,10);
    add.cyl(.153,.37,bx,1.125,bz,mats.waterJug,0,0,10);
    for(const h of [.97,1.05,1.22,1.29]) add.cyl(.164,.025,bx,h,bz,mats.waterJug,0,0,10);
    piece(.32,.32,.014,0,.62,.18,mats.chair);
    piece(.33,.039,.163,0,.466,.24,mats.tile);
    for(const u of [-.078,.078]) {
      piece(.043,.051,.124,u,.734,.224,mats.tile);
      piece(.047,.025,.051,u,.766,.261,u<0?mats.carton:mats.waterJug);
    }
  } else if (roll < 0.8) {
    // Caixas de papelão e papéis.
    add.tilt(0.55, 0.42, 0.45, bx, 0.21, bz, mats.carton, 0, yaw + 0.2, 0);
    add.tilt(0.45, 0.36, 0.4, bx + 0.05, 0.6, bz, mats.carton, 0, yaw - 0.3, 0.1);
  }
}

// Árvores no estilo dos jogos de PS1: tronco e galhos em geometria e a
// folhagem em cartões recortados (folhas pintadas com transparência),
// cruzados para ter volume de qualquer ângulo.
function leafClump(add, x, y, z, size, random, mats) {
  const turn = random() * Math.PI;
  for (let k = 0; k < 3; k++)
    add.card(size, size * 0.85, x, y, z, k % 2 ? mats.leaf : mats.leafDark, 0, 0, turn + (k * Math.PI) / 3);
  add.card(size * 0.9, size * 0.9, x, y + size * 0.12, z, mats.leaf, -Math.PI / 2, 0, turn);
  for (let k = 0; k < 2; k++) {
    const a = random() * Math.PI * 2, d = size * 0.35;
    add.card(size * 0.6, size * 0.55, x + Math.cos(a) * d, y - size * 0.15, z + Math.sin(a) * d, mats.leafDark, 0.5, 0, a);
  }
}

export function broadTree(add, x, z, tall, random, mats, trailTree = false) {
  const lean = [(random() - 0.5) * 0.4, (random() - 0.5) * 0.4];
  // Nas trilhas o tronco acompanha o colisor e a ramificação começa acima do jogador.
  const top = trailTree ? [x, tall * 0.5, z] : [x + lean[0], tall * 0.42, z + lean[1]];
  add.limb([x, 0, z], top, 0.3, 0.17, mats.bark);
  // Raízes.
  for (let k = 0; k < 3; k++) {
    const a = random() * Math.PI * 2;
    add.limb([x, 0.4, z], [x + Math.cos(a) * 0.8, -0.05, z + Math.sin(a) * 0.8], 0.12, 0.04, mats.bark);
  }
  const forks = 3 + Math.floor(random() * 2);
  for (let f = 0; f < forks; f++) {
    const a = (f / forks) * Math.PI * 2 + random() * 0.8,
      up = 0.45 + random() * 0.4,
      len = tall * (0.28 + random() * 0.1);
    const end = [top[0] + Math.cos(a) * Math.sin(up) * len, top[1] + Math.cos(up) * len, top[2] + Math.sin(a) * Math.sin(up) * len];
    add.limb(top, end, 0.14, 0.07, mats.bark);
    leafClump(add, ...end, 2.0 + random() * 0.8, random, mats);
    for (let k = 0; k < (trailTree ? 1 : 2); k++) {
      const b = a + (random() - 0.5) * 1.6, u = 0.5 + random() * 0.6, l = len * (0.45 + random() * 0.25);
      const mid = [(top[0] + end[0]) / 2, (top[1] + end[1]) / 2, (top[2] + end[2]) / 2];
      const tip = [mid[0] + Math.cos(b) * Math.sin(u) * l, mid[1] + Math.cos(u) * l, mid[2] + Math.sin(b) * Math.sin(u) * l];
      add.limb(mid, tip, 0.07, 0.03, mats.bark);
      leafClump(add, ...tip, 1.5 + random() * 0.6, random, mats);
    }
  }
}

export function pineTree(add, x, z, tall, random, mats, snowy, reach = 1, base = 0.22) {
  add.limb([x, 0, z], [x, tall, z], 0.24, 0.04, mats.bark);
  for (let k = 0; k < 3; k++) {
    const a = random() * Math.PI * 2;
    add.limb([x, 0.35, z], [x + Math.cos(a) * 0.7, -0.05, z + Math.sin(a) * 0.7], 0.1, 0.03, mats.bark);
  }
  const needle = snowy ? mats.needleSnow : mats.needle;
  const whorls = 7;
  for (let w = 0; w < whorls; w++) {
    const y = tall * (base + w * ((0.955 - base) / whorls)),
      len = ((1 - w / whorls) * 2.1 + 0.4) * reach,
      droop = 0.35 - w * 0.03,
      n = 5,
      off = random() * Math.PI * 2;
    for (let b = 0; b < n; b++) {
      const a = off + (b / n) * Math.PI * 2 + (random() - 0.5) * 0.4;
      const cx = x + Math.cos(a) * len * 0.5,
        cz = z + Math.sin(a) * len * 0.5,
        cy = y - Math.sin(droop) * len * 0.5;
      // A tapered branch sits between the two needle cards.
      const reach = Math.cos(droop) * len;
      add.limb([x, y, z], [x + Math.cos(a) * reach, y - Math.sin(droop) * len,
        z + Math.sin(a) * reach], .042, .009, mats.bark);
      add.card(len * 1.1, 0.95, cx, cy + 0.04, cz, needle, -Math.PI / 2, -droop, -a);
      add.card(len * 1.0, 0.8, cx, cy, cz, needle, -Math.PI / 2 + 1.0, -droop, -a);
    }
  }
  add.card(0.9, 1.6, x, tall + 0.3, z, needle, 0, 0, 0);
  add.card(0.9, 1.6, x, tall + 0.3, z, needle, 0, 0, Math.PI / 2);
}

function bush(add, x, z, r, random, mats, snowy) {
  const m = snowy ? mats.needleSnow : mats.leafDark;
  const turn = random() * Math.PI;
  for (let k = 0; k < 3; k++) add.card(r * 2.2, r * 1.6, x, r * 0.75, z, k || snowy ? m : mats.leaf, 0, 0, turn + (k * Math.PI) / 3);
}

// Mata fechada: o bloco de parede vira três ou quatro árvores e uma fileira de
// arbustos que tapa as frestas. A colisão continua a mesma caixa do bloco.
export function thicket(add, x, z, random, mats, style, edges, clear = false) {
  const cx = add.center(x),
    cz = add.center(z),
    count = edges.length ? 3 : 1;
  const snowy = style === "snow";
  // Na rodovia os corredores têm um bloco de largura: as árvores recuam para o
  // fundo do bloco, os galhos começam acima da cabeça e os arbustos ficam
  // dentro da caixa, senão a mata fecha o caminho e tapa o posto.
  const tidy = style === "broad";
  const away = edges.reduce((a, [dx, dz]) => [a[0] - dx, a[1] - dz], [0, 0]);
  const pull = Math.hypot(away[0], away[1]) || 1;
  for (let k = 0; k < count; k++) {
    const spread = clear ? .68 : tidy ? 1.2 : 2.1,
      tx = cx + (random() - 0.5) * spread + (tidy ? (away[0] / pull) * 0.9 : 0),
      tz = cz + (random() - 0.5) * spread + (tidy ? (away[1] / pull) * 0.9 : 0),
      tall = 6.5 + random() * 4,
      roll = random();
    if (clear) pineTree(add,tx,tz,tall,random,mats,snowy,.43,.46);
    else if (snowy) roll < 0.85 ? pineTree(add, tx, tz, tall, random, mats, true) : deadTree(add, tx, tz, random, { deadwood: mats.ice }, tall * 0.8);
    else if (tidy) roll < 0.8 ? broadTree(add, tx, tz, tall * 0.85, random, mats) : pineTree(add, tx, tz, tall, random, mats, false, 0.6, 0.42);
    else roll < 0.55 ? pineTree(add, tx, tz, tall, random, mats, false) : roll < 0.85 ? broadTree(add, tx, tz, tall * 0.8, random, mats) : deadTree(add, tx, tz, random, mats, tall * 0.8);
  }
  for (const [dx, dz] of edges)
    for (let k = -1; k <= 1; k++) {
      const along = k * 1.15 + (random() - 0.5) * 0.4;
      const r = clear ? .39 : tidy ? 0.4 + random() * 0.2 : 0.6 + random() * 0.4,
        out = tidy || clear ? 1.8 - r * 1.1 : 1.45; // 1.8 = meio bloco (TILE 3.6)
      bush(add, cx + dx * out + (dz ? along : 0), cz + dz * out + (dx ? along : 0), r, random, mats, snowy);
    }
}
