// Aparência de cada tipo de mapa: texturas pintadas em canvas, céu, névoa, luz e
// adereços low-poly. O escritório (Nível 0) continua no caminho original do world.js.

// Ponto na base da parede, do lado do caminho, deslocado d metros.
const base = (add, x, z, side, d = 1.95) => [add.center(x) + side[0] * d, add.center(z) + side[1] * d];

function car(add, cx, cz, yaw, body, mats, sunk = 0) {
  // Carro abandonado: carroceria, cabine escura e rodas.
  const along = [Math.sin(yaw), Math.cos(yaw)],
    across = [Math.cos(yaw), -Math.sin(yaw)];
  add.tilt(1.7, 0.7, 3.6, cx, 0.55 - sunk, cz, body, 0, yaw, 0);
  add.tilt(1.5, 0.6, 1.8, cx - along[0] * 0.2, 1.15 - sunk, cz - along[1] * 0.2, mats.glass, 0, yaw, 0);
  for (const a of [-1.2, 1.2])
    for (const b of [-0.86, 0.86])
      add.cyl(0.34, 0.24, cx + along[0] * a + across[0] * b, 0.34 - sunk, cz + along[1] * a + across[1] * b, mats.tire, 0, Math.PI / 2, 8);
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
      if (z >= 13 && z <= 18 && x >= 9 && x <= 17) return "vinyl";
      return "floor";
    },
    indoor: (x, z) => z >= 13 && z <= 18 && x >= 9 && x <= 17,
    wallBucket: "store",
    surfaces: {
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
        for (let i = 0; i < 5; i++) {
          g.fillStyle = "rgba(15,12,10," + (0.25 + random() * 0.3) + ")";
          g.beginPath();
          g.ellipse(random() * w, random() * h, 10 + random() * 30, 6 + random() * 18, random() * 3, 0, 7);
          g.fill();
        }
      },
      vinyl(g, w, h, { grain }) {
        const n = 8, s = w / n;
        for (let i = 0; i < n; i++)
          for (let j = 0; j < n; j++) {
            g.fillStyle = (i + j) % 2 ? "#8c8a80" : "#b9b6a6";
            g.fillRect(i * s, j * s, s, s);
          }
        g.globalAlpha = 0.5;
        grain(g, w, h, [120, 116, 104], 30);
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
      if (z >= 8 && z <= 11 && x >= 7 && x <= 19) return (x === 8 || x === 14 || x === 19) && (z === 9 || z === 11);
      return z === 3 && x % 7 === 3;
    },
    fixture(add, lx, lz, mats, height, side, x, z) {
      if (z >= 13 && z <= 18) {
        // Calha fluorescente do mercado.
        add.box(0.3, 0.08, 2.2, lx, height - 0.06, lz, mats.sodium);
        return;
      }
      if (z >= 8 && z <= 11) return; // a luz do posto vem da marquise
      if (!side) return;
      const [ox, oz] = side;
      const at = (d) => [lx + ox * d, lz + oz * d];
      const [px, pz] = at(1.68), [ax, az] = at(1.0), [hx, hz] = at(0.4);
      add.box(0.14, 6.2, 0.14, px, 3.1, pz, mats.pole);
      add.box(ox ? 1.4 : 0.1, 0.08, oz ? 1.4 : 0.1, ax, 6.15, az, mats.pole);
      add.box(ox ? 0.6 : 0.3, 0.14, oz ? 0.6 : 0.3, hx, 6.08, hz, mats.sodium);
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
            add.box(3.2, 0.25, 2.4, cx, 0.125, cz, mats.curb);
            add.box(0.35, 5.0, 0.35, cx, 2.6, cz, mats.canopy);
            for (const d of [-0.95, 0.95]) {
              add.box(0.7, 1.7, 0.55, cx + d, 1.1, cz, mats.pump);
              add.box(0.5, 0.35, 0.57, cx + d, 1.55, cz, mats.screen);
              add.box(0.72, 0.2, 0.57, cx + d, 1.95, cz, mats.canopy);
              add.tilt(0.05, 0.9, 0.05, cx + d + 0.38, 0.85, cz + 0.2, mats.tire, 0.2, 0, 0.15);
            }
            for (const [ex, ez] of [[-1.5, -1.1], [1.5, -1.1], [-1.5, 1.1], [1.5, 1.1]])
              add.cyl(0.11, 0.9, cx + ex, 0.45, cz + ez, mats.bollard, 0, 0, 8);
          } else if (v === "C") {
            const yaw = Math.PI / 2 + (x * 7 + z * 3) % 5 * 0.15 - 0.3;
            const body = (x + z) % 2 ? mats.carRed : mats.carBlue;
            const along = [Math.sin(yaw), Math.cos(yaw)], across = [Math.cos(yaw), -Math.sin(yaw)];
            add.tilt(1.8, 0.75, 4.2, cx, 0.6, cz, body, 0, yaw, 0);
            add.tilt(1.6, 0.62, 2.0, cx - along[0] * 0.3, 1.27, cz - along[1] * 0.3, mats.glass, 0, yaw, 0);
            for (const a of [-1.35, 1.35]) for (const b of [-0.9, 0.9])
              add.cyl(0.36, 0.26, cx + along[0] * a + across[0] * b, 0.36, cz + along[1] * a + across[1] * b, mats.tire, 0, Math.PI / 2, 8);
            // Porta aberta.
            add.tilt(0.06, 0.7, 1.0, cx + across[0] * 1.3, 0.85, cz + across[1] * 1.3, body, 0, yaw + 0.8, 0);
          } else if (v === "A") {
            add.box(1.3, 1.9, 3.6, cx, 0.95, cz, mats.shelf);
            const goods = [mats.prodA, mats.prodB, mats.prodC, mats.prodD];
            for (const y of [0.35, 0.85, 1.35, 1.8])
              for (const side of [-1, 1])
                for (let k = 0; k < 6; k++)
                  if ((x * 13 + z * 7 + k * 5 + y * 10) % 7 > 1)
                    add.box(0.18, 0.28, 0.42, cx + side * 0.72, y + 0.14, cz - 1.5 + k * 0.6, goods[(k + x + Math.round(y * 3)) % 4]);
          } else if (v === "K") {
            add.box(3.6, 1.05, 1.4, cx, 0.525, cz, mats.counter);
            add.box(0.5, 0.35, 0.4, cx + 0.6, 1.25, cz, mats.screen);
          }
        }),
      );
      // Telhado do mercado.
      add.box(c(18) - c(8) + T + 0.4, 0.35, c(19) - c(12) + T + 0.4, (c(8) + c(18)) / 2, height + 0.17, (c(12) + c(19)) / 2, mats.roof);
      // Faixas da rodovia.
      for (let x = 0.6; x < 27 * T; x += 4) add.box(2.2, 0.02, 0.16, x, 0.012, 5 * T, mats.lineYellow);
      for (const zz of [3 * T + 0.3, 7 * T - 0.3]) add.box(25 * T, 0.02, 0.14, 13.5 * T, 0.012, zz, mats.lineWhite);
      // Totem do posto e letreiro do mercado.
      add.box(0.3, 7, 0.3, c(6), 3.5, c(7), mats.pole);
      sign("POSTO 47", "#9b2a22", "#f2e6c8", c(6), 7.2, c(7) - 0.17, Math.PI, 2.8, 1.05);
      sign("GAS 6,49", "#101010", "#e8c040", c(6), 6.3, c(7) - 0.17, Math.PI, 2.8, 0.8);
      sign("MERCADO", "#1f3a5a", "#f0e8d0", c(13), height + 0.8, c(12) - T / 2 - 0.05, Math.PI, 4.4, 1.1);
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
      } else if (detail < 0.45) {
        add.cyl(0.32, 0.45, bx, 0.22, bz, mats.stump, 0, 0, 7);
      } else if (detail < 0.6) {
        add.cyl(0.22, 2.6, bx, 0.22, bz, mats.deadwood, Math.PI / 2, 0, 6);
      } else if (detail < 0.68) {
        // Barraca de acampamento abandonada.
        add.tilt(1.4, 0.06, 1.6, bx - side[1] * 0.3, 0.55, bz - side[0] * 0.3, mats.tent, 0, 0, 0.75);
        add.tilt(1.4, 0.06, 1.6, bx + side[1] * 0.3, 0.55, bz + side[0] * 0.3, mats.tent, 0, 0, -0.75);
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
        add.box(1.4, 0.9, 1.1, cx + 0.5, 3.4, cz, mats.rock);
      }
      if (!side) return;
      const [bx, bz] = base(add, x, z, side, 1.5),
        detail = random(),
        yaw = Math.atan2(side[1], -side[0]);
      if (detail < 0.12) {
        // Carro soterrado pela neve.
        car(add, bx, bz, yaw, random() < 0.5 ? mats.carRed : mats.carBlue, mats, 0.35);
        add.tilt(1.9, 0.3, 3.8, bx, 0.75, bz, mats.snowCap, 0, yaw, 0);
      } else if (detail < 0.4) {
        // Cerca quebrada.
        for (let k = -1; k <= 1; k++)
          add.tilt(0.1, 1.1, 0.1, bx + side[1] * k * 0.9, 0.5, bz + side[0] * k * 0.9, mats.fence, (random() - 0.5) * 0.4, 0, (random() - 0.5) * 0.4);
        add.tilt(2.0, 0.08, 0.06, bx, 0.8, bz, mats.fence, 0, Math.atan2(side[0], side[1]) + Math.PI / 2, 0.15);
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
      g.fillStyle = "#d8d3b877";
      g.fillRect(0, 0, 6, h);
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
        add.cone(0.2, 0.6, bx, 0.3, bz, mats.cone);
        add.cone(0.2, 0.6, bx + side[1] * 0.5, 0.3, bz + side[0] * 0.5, mats.cone);
      } else if (roll < 0.5) {
        add.cyl(0.32, 0.95, bx, 0.475, bz, mats.drum, 0, 0, 8);
      } else if (roll < 0.62) {
        // Porta de carro arrancada encostada no pilar.
        add.tilt(1.0, 1.0, 0.08, bx, 0.55, bz, mats.carRed, -0.25, Math.atan2(side[0], side[1]), 0);
      } else if (roll < 0.75) {
        // Caixas de mudança largadas e papéis.
        add.box(0.5, 0.4, 0.5, bx, 0.2, bz, mats.crate);
        add.tilt(0.4, 0.02, 0.3, bx + 0.4, 0.01, bz + 0.3, mats.paper, 0, 0.7, 0);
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
export function officeProp(add, x, z, random, mats, side, height) {
  const bx = add.center(x) + side[0] * 2.1,
    bz = add.center(z) + side[1] * 2.1,
    yaw = Math.atan2(side[0], side[1]),
    roll = random();
  if (roll < 0.18) {
    // Cadeira de escritório tombada.
    add.tilt(0.5, 0.08, 0.5, bx, 0.25, bz, mats.chair, 1.3, yaw, 0);
    add.tilt(0.46, 0.5, 0.07, bx, 0.3, bz + side[1] * 0.1, mats.chair, 0.2, yaw, 1.4);
    add.cyl(0.04, 0.45, bx + 0.2, 0.2, bz, mats.metal, 0, 1.4);
  } else if (roll < 0.34) {
    // Arquivo de aço com uma gaveta aberta.
    add.tilt(0.5, 1.3, 0.6, bx, 0.65, bz, mats.cabinet, 0, yaw, 0);
    add.tilt(0.44, 0.26, 0.5, bx + side[0] * 0.3, 0.9, bz + side[1] * 0.3, mats.cabinet, 0, yaw, 0);
    add.tilt(0.4, 0.06, 0.4, bx + side[0] * 0.3, 1.03, bz + side[1] * 0.3, mats.paperPile, 0, yaw, 0);
  } else if (roll < 0.44) {
    // Arquivo tombado no chão.
    add.tilt(0.5, 0.6, 1.3, bx + side[0] * 0.2, 0.3, bz + side[1] * 0.2, mats.cabinet, 0, yaw + 0.3, 0);
  } else if (roll < 0.54) {
    // Placa amarela de piso molhado.
    add.tilt(0.32, 0.6, 0.03, bx + side[0] * 0.4, 0.3, bz + side[1] * 0.4, mats.warning, 0.3, yaw, 0);
    add.tilt(0.32, 0.6, 0.03, bx + side[0] * 0.55, 0.3, bz + side[1] * 0.55, mats.warning, -0.3, yaw, 0);
  } else if (roll < 0.66) {
    // Placa do forro caída e o buraco escuro no teto.
    add.tilt(0.6, 0.02, 0.6, bx + side[0] * 0.5, 0.02, bz + side[1] * 0.5, mats.tile, 0, yaw + 0.4, 0.05);
    add.tilt(0.6, 0.02, 0.6, bx + side[0] * 0.5, height - 0.01, bz + side[1] * 0.5, mats.void, 0, 0, 0);
  } else if (roll < 0.72) {
    // Bebedouro.
    add.tilt(0.4, 0.9, 0.35, bx, 0.45, bz, mats.metal, 0, yaw, 0);
    add.cyl(0.14, 0.4, bx, 1.1, bz, mats.waterJug, 0, 0, 8);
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

export function broadTree(add, x, z, tall, random, mats) {
  const lean = [(random() - 0.5) * 0.4, (random() - 0.5) * 0.4];
  const top = [x + lean[0], tall * 0.42, z + lean[1]];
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
    for (let k = 0; k < 2; k++) {
      const b = a + (random() - 0.5) * 1.6, u = 0.5 + random() * 0.6, l = len * (0.45 + random() * 0.25);
      const mid = [(top[0] + end[0]) / 2, (top[1] + end[1]) / 2, (top[2] + end[2]) / 2];
      const tip = [mid[0] + Math.cos(b) * Math.sin(u) * l, mid[1] + Math.cos(u) * l, mid[2] + Math.sin(b) * Math.sin(u) * l];
      add.limb(mid, tip, 0.07, 0.03, mats.bark);
      leafClump(add, ...tip, 1.5 + random() * 0.6, random, mats);
    }
  }
}

export function pineTree(add, x, z, tall, random, mats, snowy) {
  add.limb([x, 0, z], [x, tall, z], 0.24, 0.04, mats.bark);
  for (let k = 0; k < 3; k++) {
    const a = random() * Math.PI * 2;
    add.limb([x, 0.35, z], [x + Math.cos(a) * 0.7, -0.05, z + Math.sin(a) * 0.7], 0.1, 0.03, mats.bark);
  }
  const needle = snowy ? mats.needleSnow : mats.needle;
  const whorls = 7;
  for (let w = 0; w < whorls; w++) {
    const y = tall * (0.22 + w * 0.105),
      len = (1 - w / whorls) * 2.1 + 0.4,
      droop = 0.35 - w * 0.03,
      n = 5,
      off = random() * Math.PI * 2;
    for (let b = 0; b < n; b++) {
      const a = off + (b / n) * Math.PI * 2 + (random() - 0.5) * 0.4;
      const cx = x + Math.cos(a) * len * 0.5,
        cz = z + Math.sin(a) * len * 0.5,
        cy = y - Math.sin(droop) * len * 0.5;
      add.tilt(len, 0.05, 0.05, cx, cy, cz, mats.bark, 0, -a, -droop);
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
  for (let k = 0; k < 3; k++) add.card(r * 2.2, r * 1.6, x, r * 0.75, z, k ? m : mats.leaf, 0, 0, turn + (k * Math.PI) / 3);
}

// Mata fechada: o bloco de parede vira três ou quatro árvores e uma fileira de
// arbustos que tapa as frestas. A colisão continua a mesma caixa do bloco.
export function thicket(add, x, z, random, mats, style, edges) {
  const cx = add.center(x),
    cz = add.center(z),
    count = edges.length ? 3 : 1;
  const snowy = style === "snow";
  for (let k = 0; k < count; k++) {
    const tx = cx + (random() - 0.5) * 2.4,
      tz = cz + (random() - 0.5) * 2.4,
      tall = 6.5 + random() * 4,
      roll = random();
    if (snowy) roll < 0.85 ? pineTree(add, tx, tz, tall, random, mats, true) : deadTree(add, tx, tz, random, { deadwood: mats.ice }, tall * 0.8);
    else if (style === "broad") roll < 0.8 ? broadTree(add, tx, tz, tall * 0.85, random, mats) : pineTree(add, tx, tz, tall, random, mats, false);
    else roll < 0.55 ? pineTree(add, tx, tz, tall, random, mats, false) : roll < 0.85 ? broadTree(add, tx, tz, tall * 0.8, random, mats) : deadTree(add, tx, tz, random, mats, tall * 0.8);
  }
  for (const [dx, dz] of edges)
    for (let k = -1; k <= 1; k++) {
      const along = k * 1.15 + (random() - 0.5) * 0.4;
      bush(add, cx + dx * 1.45 + (dz ? along : 0), cz + dz * 1.45 + (dx ? along : 0), 0.6 + random() * 0.4, random, mats, snowy);
    }
}
