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
    background: 0x10131a,
    fog: [0x141821, 0.05],
    hemi: [0xb9c4e0, 0x3a3328, 0.9],
    rim: 0.9,
    baseLight: 0.05,
    tint: [1.05, 0.93, 0.74],
    wallRepeat: 1,
    floorScale: 3,
    wall(g, w, h, { grain, random }) {
      // Portas de enrolar das barracas, com pichações e ferrugem.
      grain(g, w, h, [108, 112, 104], 22);
      const colors = ["#7b3a2c", "#2f5a63", "#6d6a34", "#4a4f57"];
      for (let x = 0; x < w; x += 128) {
        g.fillStyle = colors[(x / 128) % colors.length];
        g.globalAlpha = 0.55;
        g.fillRect(x, 60, 128, h - 120);
        g.globalAlpha = 1;
        for (let y = 60; y < h - 60; y += 10) {
          g.fillStyle = "#00000033";
          g.fillRect(x, y, 128, 2);
        }
        g.fillStyle = "#2a2a26";
        g.fillRect(x, 60, 4, h - 120);
      }
      for (let i = 0; i < 60; i++) {
        g.fillStyle = "rgba(120,62,30," + (0.05 + random() * 0.1) + ")";
        g.fillRect(random() * w, h - 60 - random() * 140, 2 + random() * 5, 10 + random() * 80);
      }
      g.font = "bold 46px monospace";
      g.fillStyle = "#c9c08a55";
      g.fillText("ABERTO", 40, 170);
      g.fillStyle = "#30302c";
      g.fillRect(0, 0, w, 60);
      g.fillRect(0, h - 60, w, 60);
    },
    floor(g, w, h, { grain, random }) {
      grain(g, w, h, [58, 58, 60], 30);
      for (let i = 0; i < 18; i++) {
        g.strokeStyle = "#1e1e1f";
        g.lineWidth = 1;
        g.beginPath();
        let x = random() * w,
          y = random() * h;
        g.moveTo(x, y);
        for (let j = 0; j < 5; j++) g.lineTo((x += (random() - 0.5) * 40), (y += (random() - 0.5) * 40));
        g.stroke();
      }
      g.fillStyle = "#c8b25a55";
      for (let y = 0; y < h; y += 64) g.fillRect(w / 2 - 3, y, 6, 32);
    },
    lamp: (x, z, circuit, open) => open && circuit % 6 === 0,
    fixture(add, lx, lz, mats, height, [ox, oz]) {
      // Poste rente à barraca, com o braço da luz por cima da rua.
      const at = (d) => [lx + ox * d, lz + oz * d];
      const [px, pz] = at(1.68),
        [ax, az] = at(1.2),
        [hx, hz] = at(0.75);
      add.box(0.12, 4.6, 0.12, px, 2.3, pz, mats.pole);
      add.box(ox ? 1.0 : 0.1, 0.08, oz ? 1.0 : 0.1, ax, 4.55, az, mats.pole);
      add.box(ox ? 0.5 : 0.28, 0.12, oz ? 0.5 : 0.28, hx, 4.48, hz, mats.sodium);
    },
    prop(add, x, z, random, mats, side, height) {
      const cx = add.center(x),
        cz = add.center(z);
      if (random() < 0.5) {
        // Toldo rasgado por cima da barraca, com tiras penduradas.
        const color = random() < 0.5 ? mats.awningRed : mats.awningBlue;
        add.box(3.4, 0.08, 1.4, cx, height + 0.2, cz, color);
        for (let k = 0; k < 5; k++)
          if (random() < 0.6)
            add.tilt(0.3, 0.5 + random() * 0.6, 0.03, cx - 1.4 + k * 0.7, height - 0.2, cz + 0.7, color, 0, 0, (random() - 0.5) * 0.4);
      } else if (random() < 0.5) {
        // Caixa d'água e antena torta no telhado.
        add.cyl(0.7, 1.2, cx, height + 0.6, cz, mats.drum, 0, 0, 8);
        add.tilt(0.05, 2.2, 0.05, cx + 0.9, height + 1.1, cz, mats.pole, 0, 0, 0.3);
        add.tilt(0.9, 0.04, 0.04, cx + 1.1, height + 1.8, cz, mats.pole, 0, 0, 0.3);
      } else {
        // Letreiro apagado caído para o lado.
        add.tilt(2.6, 0.7, 0.1, cx, height + 0.6, cz, mats.neon, 0, random() * 3, 0.25);
      }
      if (side) {
        // Caixotes, tambores e lixo na base da barraca.
        const [bx, bz] = base(add, x, z, side);
        if (random() < 0.5) {
          add.box(0.6, 0.6, 0.6, bx, 0.3, bz, mats.crate);
          if (random() < 0.6) add.tilt(0.6, 0.6, 0.6, bx + 0.1, 0.9, bz, mats.crate, 0, 0.5, 0);
        } else if (random() < 0.5) {
          add.cyl(0.32, 0.95, bx, 0.475, bz, mats.rust, 0, 0, 8);
          if (random() < 0.5)
            add.cyl(0.32, 0.95, bx + side[1] * 0.75, 0.32, bz + side[0] * 0.75, mats.rust, Math.PI / 2, 0, 8);
        }
      }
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
        // Pinheiro: tronco fino com raízes e cinco camadas de galhos,
        // cada uma um pouco torta e girada em relação à de baixo.
        add.cyl(0.2, tall * 0.62, cx, tall * 0.31, cz, mats.bark, 0, 0, 6);
        for (let k = 0; k < 3; k++) {
          const a = random() * Math.PI * 2;
          add.tilt(0.12, 0.12, 0.9, cx + Math.cos(a) * 0.35, 0.05, cz + Math.sin(a) * 0.35, mats.bark, 0.15, -a + Math.PI / 2, 0);
        }
        for (let k = 0; k < 5; k++)
          add.cone(
            2.15 - k * 0.38,
            tall * 0.24,
            cx + (random() - 0.5) * 0.25,
            tall * (0.32 + k * 0.135),
            cz + (random() - 0.5) * 0.25,
            k % 2 ? mats.pine : mats.pineDark,
            7,
            random() * Math.PI,
          );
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
        add.box(0.3, tall * 0.4, 0.3, cx, tall * 0.2, cz, mats.bark);
        add.cone(1.6, tall * 0.5, cx, tall * 0.5, cz, mats.pineSnow);
        add.cone(1.1, tall * 0.4, cx, tall * 0.78, cz, mats.snowCap);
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

// Mata fechada: em vez de um bloco com textura, o bloco de parede vira três ou
// quatro árvores e uma fileira de arbustos que tapa as frestas na altura dos
// olhos. A colisão continua a mesma caixa do bloco.
export function thicket(add, x, z, random, mats, snowy, edges) {
  const cx = add.center(x),
    cz = add.center(z),
    count = 3 + Math.floor(random() * 2);
  for (let k = 0; k < count; k++) {
    const tx = cx + (random() - 0.5) * 2.6,
      tz = cz + (random() - 0.5) * 2.6,
      tall = 6 + random() * 4;
    add.cyl(0.16 + random() * 0.1, tall * 0.7, tx, tall * 0.35, tz, mats.bark, 0, 0, 6);
    const layers = 4 + Math.floor(random() * 2);
    for (let l = 0; l < layers; l++)
      add.cone(
        (2.0 - l * 0.32) * (0.85 + random() * 0.3),
        tall * 0.26,
        tx + (random() - 0.5) * 0.2,
        tall * (0.3 + l * 0.14),
        tz + (random() - 0.5) * 0.2,
        snowy ? (l % 2 ? mats.pineSnow : mats.snowCap) : l % 2 ? mats.pine : mats.pineDark,
        7,
        random() * Math.PI,
      );
  }
  // Arbustos e galhos baixos voltados para cada lado aberto do bloco.
  for (const [dx, dz] of edges) {
    for (let k = -1; k <= 1; k++) {
      const along = k * 1.15 + (random() - 0.5) * 0.4;
      const bx = cx + dx * 1.45 + (dz ? along : 0),
        bz = cz + dz * 1.45 + (dx ? along : 0),
        r = 0.7 + random() * 0.45;
      add.blob(r, bx, r * 0.75, bz, snowy ? mats.snowCap : k % 2 ? mats.bush : mats.bushDark, 1 + random() * 0.4);
      if (random() < 0.5)
        add.blob(r * 0.7, bx + (random() - 0.5) * 0.6, r * 1.5, bz + (random() - 0.5) * 0.6, snowy ? mats.pineSnow : mats.pineDark, 1.2);
    }
  }
}
