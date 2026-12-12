// Aparência de cada tipo de mapa: texturas pintadas em canvas, céu, névoa, luz e
// adereços low-poly. O escritório (Nível 0) continua no caminho original do world.js.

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
    prop(add, x, z, random, mats) {
      if (random() < 0.5) {
        // Toldo listrado por cima da barraca.
        const color = random() < 0.5 ? mats.awningRed : mats.awningBlue;
        add.box(3.4, 0.08, 1.4, add.center(x), 3.35, add.center(z), color);
        add.box(3.4, 0.4, 0.06, add.center(x), 3.15, add.center(z) + 0.7, color);
      }
      if (random() < 0.35) add.box(0.9, 0.7, 0.9, add.center(x), 3.5, add.center(z), mats.crate);
    },
  },
  forest: {
    outdoor: true,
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
    prop(add, x, z, random, mats) {
      // Pinheiro low-poly: tronco e três cones de cinco faces.
      const cx = add.center(x) + (random() - 0.5) * 1.2,
        cz = add.center(z) + (random() - 0.5) * 1.2,
        tall = 5.5 + random() * 3.5;
      add.box(0.36, tall * 0.5, 0.36, cx, tall * 0.25, cz, mats.bark);
      for (let k = 0; k < 3; k++)
        add.cone(1.9 - k * 0.45, tall * 0.34, cx, tall * (0.42 + k * 0.17), cz, k ? mats.pine : mats.pineDark);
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
    prop(add, x, z, random, mats) {
      if (random() < 0.55) {
        const cx = add.center(x),
          cz = add.center(z),
          tall = 4.5 + random() * 2.5;
        add.box(0.3, tall * 0.4, 0.3, cx, tall * 0.2, cz, mats.bark);
        add.cone(1.6, tall * 0.5, cx, tall * 0.5, cz, mats.pineSnow);
        add.cone(1.1, tall * 0.4, cx, tall * 0.78, cz, mats.snowCap);
      } else if (random() < 0.5) {
        add.box(1.4, 0.9, 1.1, add.center(x) + 0.5, 3.4, add.center(z), mats.rock);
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
    lamp: (x, z, circuit) => circuit % 4 === 0,
    fixture(add, lx, lz, mats, height) {
      add.box(1.2, 0.06, 0.2, lx, height - 0.04, lz, mats.pole);
      add.box(1.1, 0.04, 0.12, lx, height - 0.09, lz, mats.sodium);
    },
  },
};
