import { residue } from "./residue.js";
// Detalhes que deixam o cenário mais pesado: as páginas desenhadas à mão,
// marcas nas paredes e sujeira no chão. Texturas de contato e traços em canvas.
import tracesUrl from "./assets/hand-traces.png";
import * as T from "three";

function handwriting(g, text, x, y, size, color, random, tilt = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(tilt);
  g.fillStyle = color;
  g.font = "italic " + size + "px Georgia, 'Times New Roman', serif";
  let cx = 0;
  for (const ch of text) {
    g.save();
    g.translate(cx, (random() - 0.5) * size * 0.12);
    g.rotate((random() - 0.5) * 0.12);
    g.fillText(ch, 0, 0);
    g.restore();
    cx += g.measureText(ch).width * (0.92 + random() * 0.12);
  }
  g.restore();
}

function scrawl(g, x, y, w, random, color) {
  // Linha de texto ilegível: rabiscos que parecem escrita apressada.
  g.strokeStyle = color;
  g.lineWidth = 1.3;
  g.beginPath();
  g.moveTo(x, y);
  let cx = x;
  while (cx < x + w) {
    const step = 3 + random() * 5;
    g.quadraticCurveTo(cx + step / 2, y - 3 - random() * 6, cx + step, y + (random() - 0.5) * 2);
    cx += step;
    if (random() < 0.08) {
      cx += 6;
      g.moveTo(cx, y);
    }
  }
  g.stroke();
}

function figure(g, x, y, h, color) {
  // A figura alta: terno, braços compridos, sem rosto.
  g.fillStyle = color;
  g.strokeStyle = color;
  g.beginPath();
  g.ellipse(x, y - h * 0.9, h * 0.05, h * 0.075, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.moveTo(x - h * 0.06, y - h * 0.8);
  g.lineTo(x + h * 0.06, y - h * 0.8);
  g.lineTo(x + h * 0.045, y - h * 0.38);
  g.lineTo(x - h * 0.045, y - h * 0.38);
  g.closePath();
  g.fill();
  g.lineWidth = Math.max(1.5, h * 0.018);
  g.beginPath();
  g.moveTo(x - h * 0.03, y - h * 0.38);
  g.lineTo(x - h * 0.04, y);
  g.moveTo(x + h * 0.03, y - h * 0.38);
  g.lineTo(x + h * 0.04, y);
  g.moveTo(x - h * 0.06, y - h * 0.78);
  g.quadraticCurveTo(x - h * 0.2, y - h * 0.5, x - h * 0.13, y - h * 0.18);
  g.moveTo(x + h * 0.06, y - h * 0.78);
  g.quadraticCurveTo(x + h * 0.22, y - h * 0.52, x + h * 0.15, y - h * 0.2);
  g.stroke();
}

function trees(g, w, h, random, color) {
  g.strokeStyle = color;
  for (let i = 0; i < 9; i++) {
    const x = 10 + random() * (w - 20);
    g.lineWidth = 2 + random() * 3;
    g.beginPath();
    g.moveTo(x, h);
    g.lineTo(x + (random() - 0.5) * 8, h * 0.25);
    g.stroke();
    g.lineWidth = 1;
    for (let j = 0; j < 4; j++) {
      const y = h * (0.35 + random() * 0.4);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (random() < 0.5 ? -1 : 1) * (8 + random() * 14), y - 6 - random() * 10);
      g.stroke();
    }
  }
}

const drawings = [
  // Cada página tem um desenho diferente.
  (g, w, h, r, ink) => {
    trees(g, w, h * 0.55 + 90, r, ink);
    figure(g, w * 0.55, 90 + h * 0.5, 120, ink);
  },
  (g, w, h, r, ink) => {
    for (let i = 0; i < 6; i++) handwriting(g, "NÃO OLHE", 18 + r() * 10, 100 + i * 22, 19, ink, r, (r() - 0.5) * 0.15);
  },
  (g, w, h, r, ink) => {
    g.strokeStyle = ink;
    g.lineWidth = 3;
    g.beginPath();
    g.arc(w / 2, 150, 44, 0, Math.PI * 2);
    g.moveTo(w / 2 - 31, 119);
    g.lineTo(w / 2 + 31, 181);
    g.moveTo(w / 2 + 31, 119);
    g.lineTo(w / 2 - 31, 181);
    g.stroke();
    figure(g, w / 2, 190, 90, ink);
  },
  (g, w, h, r, ink) => {
    handwriting(g, "ELE ME VÊ", 26, 115, 28, ink, r, -0.06);
    g.strokeStyle = ink;
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(w / 2, 170, 48, 24, 0, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.arc(w / 2, 170, 13, 0, Math.PI * 2);
    g.fillStyle = ink;
    g.fill();
  },
  (g, w, h, r, ink) => {
    // Um corredor em perspectiva com a figura no fundo.
    g.strokeStyle = ink;
    g.lineWidth = 1.6;
    const cx = w / 2,
      cy = 150;
    for (const [x, y] of [[20, 90], [w - 20, 90], [20, 230], [w - 20, 230]]) {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(cx + (x - cx) * 0.2, cy + (y - cy) * 0.2);
      g.stroke();
    }
    g.strokeRect(cx - 32, cy - 28, 64, 56);
    figure(g, cx, cy + 24, 44, ink);
  },
  (g, w, h, r, ink) => {
    for (let i = 0; i < 40; i++) {
      g.strokeStyle = ink;
      g.lineWidth = 1 + r() * 2;
      g.beginPath();
      const x = 20 + r() * (w - 40),
        y = 95 + r() * 130;
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 60);
      g.stroke();
    }
    handwriting(g, "SOCORRO", 40, 180, 30, "#5a1d17", r, 0.1);
  },
  (g, w, h, r, ink) => {
    trees(g, w, 240, r, ink);
    for (let i = 0; i < 3; i++) figure(g, 40 + i * 55, 230, 70 + i * 22, ink);
  },
  (g, w, h, r, ink) => {
    // Uma porta e uma seta: a saída.
    g.strokeStyle = ink;
    g.lineWidth = 3;
    g.strokeRect(w / 2 - 30, 100, 60, 110);
    g.beginPath();
    g.arc(w / 2 + 18, 158, 3, 0, Math.PI * 2);
    g.stroke();
    handwriting(g, "SAIA", w / 2 - 34, 238, 26, ink, r, 0);
  },
];

export function pageTexture(i, title, canvasTexture, random) {
  return canvasTexture(
    256,
    340,
    (g, w, h) => {
      // Papel amarelado com fibras, manchas e cantos rasgados.
      g.fillStyle = "#d9cfae";
      g.fillRect(0, 0, w, h);
      for (let k = 0; k < 2500; k++) {
        g.fillStyle = random() < 0.5 ? "rgba(120,100,60,.06)" : "rgba(255,250,230,.07)";
        g.fillRect(random() * w, random() * h, 1 + random() * 3, 1);
      }
      for (let k = 0; k < 7; k++) {
        const x = random() * w,
          y = random() * h,
          rad = 14 + random() * 46;
        const s = g.createRadialGradient(x, y, rad * 0.4, x, y, rad);
        s.addColorStop(0, "rgba(140,105,55,.10)");
        s.addColorStop(0.85, "rgba(120,85,40,.22)");
        s.addColorStop(1, "transparent");
        g.fillStyle = s;
        g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
      }
      const edge = g.createRadialGradient(w / 2, h / 2, w * 0.35, w / 2, h / 2, w * 0.85);
      edge.addColorStop(0, "transparent");
      edge.addColorStop(1, "rgba(80,55,25,.45)");
      g.fillStyle = edge;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "rgba(90,110,150,.25)";
      g.lineWidth = 1;
      for (let y = 70; y < h - 20; y += 18) {
        g.beginPath();
        g.moveTo(14, y);
        g.lineTo(w - 10, y);
        g.stroke();
      }
      g.strokeStyle = "rgba(170,60,60,.35)";
      g.beginPath();
      g.moveTo(34, 0);
      g.lineTo(34, h);
      g.stroke();
      const ink = "#26221c";
      handwriting(g, String(i + 1).padStart(2, "0") + " — " + title, 40, 44, 19, ink, random, -0.02);
      drawings[i % drawings.length](g, w, h, random, ink);
      for (let y = 262; y < h - 16; y += 18) scrawl(g, 42, y, w - 70 - random() * 40, random, "rgba(38,34,28,.75)");
      // Uma digital suja num canto.
      g.fillStyle = "rgba(70,30,22,.28)";
      g.beginPath();
      g.ellipse(w - 40, h - 46, 13, 17, 0.4, 0, Math.PI * 2);
      g.fill();
      // Fita adesiva no topo.
      g.fillStyle = "rgba(225,220,190,.75)";
      g.save();
      g.translate(w / 2, 6);
      g.rotate(-0.05);
      g.fillRect(-34, -8, 68, 18);
      g.restore();
      // Cantos rasgados.
      g.globalCompositeOperation = "destination-out";
      g.beginPath();
      g.moveTo(w, h);
      for (let k = 0; k <= 8; k++) g.lineTo(w - k * 5 - random() * 4, h - (8 - k) * 5 - random() * 4);
      g.lineTo(w, h - 50);
      g.fill();
      g.beginPath();
      g.moveTo(0, 0);
      for (let k = 0; k <= 5; k++) g.lineTo(k * 5 + random() * 3, (5 - k) * 4 + random() * 3);
      g.fill();
      g.globalCompositeOperation = "source-over";
    },
    false,
  );
}

// A diferença entre vermelho e verde separa a impressão do papel.
// Cada recorte usa uma área de contato distinta da referência.
function handTraces(canvasTexture, rng) {
  const image = new Image();
  const crops = [
    [0.015, 0, 0.49, 0.85],
    [0.52, 0, 0.48, 1],
    [0, 0, 1, 1],
  ];
  const textures = crops.map(() => canvasTexture(512, 768, () => {}, false));
  image.onload = () => {
    const { width, height } = image;
    crops.forEach(([left, top, sw, sh], i) => {
      const texture = textures[i], canvas = texture.image;
      const g = canvas.getContext("2d"), random = rng(782 + i);
      const w = canvas.width, h = canvas.height;
      const span = i === 2 ? 480 : 338;
      const start = (w - span) / 2;
      g.drawImage(image, left * width, top * height, sw * width, sh * height,
        start, 28, span, 590);
      const pixels = g.getImageData(0, 0, w, h), data = pixels.data;
      for (let y = 28; y < 618; y++) {
        for (let x = start; x < start + span; x++) {
          const p = (y * w + x) * 4;
          const pigment = Math.max(0, (data[p] - data[p + 1] - 18) / 135);
          const edge = Math.min(1, (x - start) / 29, (start + span - x) / 38,
            (y - 28) / 26, (618 - y) / (25 + random() * 50));
          const pressure = Math.min(1, pigment * 1.3) * edge;
          data[p] = 250 - pressure * 46 - random() * 22;
          data[p + 1] = 55 - pressure * 46;
          data[p + 2] = 35 - pressure * 20;
          data[p + 3] = 255 * pressure;
        }
      }
      g.putImageData(pixels, 0, 0);
      // Fios de espessura variável a partir de pontos de contato reais.
      for (let k = 0; k < 26; k++) {
        const x = Math.floor(start + random() * span);
        let y = 610;
        while (y > 320 && data[(y * w + x) * 4 + 3] < 190) y--;
        if (y <= 320 || random() < 0.55) continue;
        const len = 22 + random() ** 2 * 125;
        let drift = 0;
        g.fillStyle = "rgba(175,18,12,.76)";
        for (let t = 0; t < len; t++) {
          drift += (random() - 0.49) * 0.48;
          g.fillRect(x + drift, y + t, 1.2 + 2 * (1 - t / len), 1.4);
        }
        g.beginPath();
        g.ellipse(x + drift + 1, y + len, 2, 3.4, 0, 0, Math.PI * 2);
        g.fill();
      }
      texture.needsUpdate = true;
    });
  };
  image.src = tracesUrl;
  return textures;
}

const marks = [
  // Arranhões de unha.
  (g, w, h, random) => {
    const lean = random() * 62 - 31;
    for (let k = 0; k < 4; k++) {
      const x = 87 + k * 18 + random() * 6;
      const start = 9 + random() * 25, end = 145 - random() * 35;
      const bend = 6 + random() * 5;
      for (let y = start; y < end; y += 0.75) {
        const t = (y - start) / (end - start);
        const px = x + t * lean + bend * Math.sin(t * 3) + random() * 1.3;
        const width = Math.sin(t * Math.PI) * (1 + random() * 2.4);
        g.fillStyle = "rgba(41,20,11,.86)";
        g.fillRect(px, y, width, 1.2);
        g.fillStyle = "rgba(107,25,13,.45)";
        if (random() < 0.4) g.fillRect(px - random() * 4, y, width, 0.8);
      }
    }
  },
  // Frase escrita na parede.
  (g, w, h, random) => {
    const phrases = ["ELE ESTÁ AQUI", "NÃO CORRA", "8 PÁGINAS", "SEM SAÍDA", "ATRÁS DE VOCÊ", "NÃO OLHE"];
    const text = phrases[Math.floor(random() * phrases.length)];
    g.font = "italic 30px Georgia, serif";
    const size = Math.min(31, 30 * (w - 30) / g.measureText(text).width);
    g.save();
    g.translate(w / 2, h / 2);
    g.rotate((random() - 0.5) * 0.3);
    g.font = "italic " + size + "px Georgia, serif";
    const left = -g.measureText(text).width / 2;
    handwriting(g, text, left, 9, size, "rgba(62,13,8,.92)", random);
    handwriting(g, text, left + 1, 10, size, "rgba(90,18,9,.32)", random);
    g.restore();
  },
  // Mancha que escorre do alto.
  (g, w, h, random) => {
    for (let i = 0; i < 36; i++) {
      const x = 50 + random() * 144, y = 24 + random() * 32;
      const len = 22 + random() ** 3 * 75;
      const grad = g.createRadialGradient(x, y, 0, x, y, 23);
      grad.addColorStop(0, "rgba(45,24,12,.38)");
      grad.addColorStop(1, "rgba(60,40,16,0)");
      g.fillStyle = grad;
      g.fillRect(x - 23, y - 23, 46, 46);
      g.fillStyle = "rgba(47,23,10,.33)";
      for (let j = 0; j < len; j++)
        g.fillRect(x + Math.sin(j / 12) + random(), y + j, 3 * (1 - j / len), 1);
    }
  },
  // O símbolo riscado: círculo com X.
  (g, w, h) => {
    g.strokeStyle = "rgba(20,16,12,.85)";
    g.lineWidth = 6;
    g.beginPath();
    g.arc(w / 2, h / 2, h * 0.36, 0, Math.PI * 2);
    g.moveTo(w / 2 - h * 0.26, h / 2 - h * 0.26);
    g.lineTo(w / 2 + h * 0.26, h / 2 + h * 0.26);
    g.moveTo(w / 2 + h * 0.26, h / 2 - h * 0.26);
    g.lineTo(w / 2 - h * 0.26, h / 2 + h * 0.26);
    g.stroke();
  },
];

/** Marcas nas paredes, em pontos fixos de cada mapa. */
export function wallMarks(scene, plan, free, center, tile, height, canvasTexture, rng) {
  const pick = rng(1777);
  const decal = tex => new T.MeshBasicMaterial({
      // Multiplica a cor já iluminada da parede, inclusive durante apagões.
      premultipliedAlpha: true,
      blending: T.CustomBlending,
      blendSrc: T.DstColorFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      map: tex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
  const traces = ["eye", "count", "sole"].map((type, i) =>
    decal(canvasTexture(512, 512, g => residue(g, rng(193 + i), type), false)),
  );
  const hands = handTraces(canvasTexture, rng).map(decal);
  const materials = marks.flatMap((paint, i) =>
    Array.from({ length: 3 }, (_, variant) => {
      const random = rng(120 + i * 71 + variant * 997);
      return decal(canvasTexture(512, 320, (g, w, h) => {
        g.scale(2, 2);
        paint(g, w / 2, h / 2, random);
        g.globalCompositeOperation = "destination-out";
        for (let k = 0; k < 2500; k++) {
          g.fillStyle = "rgba(0,0,0,.55)";
          g.fillRect(random() * 256, random() * 160, random() * 2, 0.8);
        }
      }, false));
    }),
  );
  const geo = new T.PlaneGeometry(1.5, 0.94);
  let count = 0;
  plan.forEach((row, z) =>
    [...row].forEach((v, x) => {
      if (v !== "." || count > 110) return;
      for (const [dx, dz] of [[0, -1], [1, 0], [-1, 0], [0, 1]]) {
        if (free(x + dx, z + dz) || pick() > 0.12) continue;
        const hand = pick() < 0.29;
        const choices = hand ? hands : materials;
        const index = Math.floor(pick() * choices.length);
        const mesh = new T.Mesh(geo, choices[index]);
        if (hand) {
          const size = 0.92 + pick() * 0.34;
          mesh.scale.set((pick() > 0.5 ? 1 : -1) * size * (index === 2 ? 0.66 : 0.4), size * 1.24, 1);
          mesh.name = "hand-trace-" + index;
        }
        const along = (pick() - 0.5) * tile * 0.5;
        mesh.position.set(
          center(x) + dx * (tile / 2 - 0.02) + (dz ? along : 0),
          0.9 + pick() * (height - 1.8),
          center(z) + dz * (tile / 2 - 0.02) + (dx ? along : 0),
        );
        mesh.rotation.y = Math.atan2(-dx, -dz);
        mesh.rotation.z = (pick() - 0.5) * 0.3;
        // Intercala pistas sem alterar a sequência de geração do mapa.
        if (count % 7 === 3) {
          const index = Math.floor(count / 7) % 2;
          mesh.material = traces[index];
          mesh.name = index ? "tally" : "eye";
          mesh.scale.set(0.78, 1.24, 1);
          mesh.position.y = 1.52;
          if (count % 21 === 3) {
            const trail = new T.Mesh(geo, traces[2]);
            trail.name = "sole";
            trail.scale.set(1.55, 2.47, 1);
            trail.rotation.set(-Math.PI / 2, mesh.rotation.y, 0, "YXZ");
            trail.position.set(mesh.position.x - dx * 1.17, 0.009, mesh.position.z - dz * 1.17);
            scene.add(trail);
          }
        }
        scene.add(mesh);
        count++;
      }
    }),
  );
}

const litter = {
  office: (g, w, h, random) => {
    for (let k = 0; k < 9; k++) {
      g.save();
      g.translate(random() * w, random() * h);
      g.rotate(random() * 6);
      g.fillStyle = "rgba(220,212,180,.9)";
      g.fillRect(-14, -18, 28, 36);
      g.fillStyle = "rgba(60,55,40,.5)";
      for (let l = -12; l < 14; l += 5) g.fillRect(-10, l, 18, 1);
      g.restore();
    }
  },
  market: (g, w, h, random) => {
    for (let k = 0; k < 14; k++) {
      g.fillStyle = ["rgba(160,40,30,.85)", "rgba(220,210,190,.8)", "rgba(40,90,60,.8)", "rgba(30,30,30,.8)"][k % 4];
      g.save();
      g.translate(random() * w, random() * h);
      g.rotate(random() * 6);
      g.fillRect(-6 - random() * 8, -4, 12 + random() * 14, 8 + random() * 6);
      g.restore();
    }
  },
  forest: (g, w, h, random) => {
    for (let k = 0; k < 70; k++) {
      g.fillStyle = ["rgba(90,60,25,.9)", "rgba(60,45,25,.9)", "rgba(110,80,30,.85)", "rgba(40,50,30,.9)"][k % 4];
      g.save();
      g.translate(random() * w, random() * h);
      g.rotate(random() * 6);
      g.beginPath();
      g.ellipse(0, 0, 3 + random() * 4, 7 + random() * 6, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    g.strokeStyle = "rgba(50,35,20,.9)";
    g.lineWidth = 2;
    for (let k = 0; k < 6; k++) {
      const x = random() * w,
        y = random() * h;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (random() - 0.5) * 60, y + (random() - 0.5) * 60);
      g.stroke();
    }
  },
  snow: (g, w, h, random) => {
    g.strokeStyle = "rgba(120,135,150,.5)";
    g.lineWidth = 3;
    let x = w * 0.2,
      y = h;
    for (let k = 0; k < 8; k++) {
      g.beginPath();
      g.ellipse(x + (k % 2) * 14, y, 5, 9, 0, 0, Math.PI * 2);
      g.stroke();
      y -= h / 8;
      x += (random() - 0.5) * 10;
    }
  },
  garage: (g, w, h) => {
    const s = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w * 0.45);
    s.addColorStop(0, "rgba(10,10,12,.85)");
    s.addColorStop(0.7, "rgba(30,25,40,.55)");
    s.addColorStop(1, "transparent");
    g.fillStyle = s;
    g.fillRect(0, 0, w, h);
  },
};

/** Papéis, folhas, lixo, pegadas ou óleo pelo chão, conforme o mapa. */
export function floorLitter(scene, kind, plan, center, tile, canvasTexture, rng) {
  const paint = litter[kind] || litter.office;
  const pick = rng(4421);
  const tex = canvasTexture(128, 128, (g, w, h) => paint(g, w, h, pick), false);
  const material = new T.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const leaves = kind === "market" ? material.clone() : null;
  if (leaves) leaves.map = canvasTexture(128, 128, (g, w, h) => litter.forest(g, w, h, pick), false);
  const geo = new T.PlaneGeometry(1.6, 1.6);
  const piles = new Map();
  const mesh = new T.Object3D();
  plan.forEach((row, z) =>
    [...row].forEach((v, x) => {
      if (v !== "." || pick() > 0.3) return;
      const forest = leaves && (z < 3 || z > 20 || (z > 6 && (x < 6 || x > 20)));
      const surface = forest ? leaves : material;
      if (!piles.has(surface)) piles.set(surface, []);
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.z = pick() * Math.PI * 2;
      mesh.position.set(center(x) + (pick() - 0.5) * tile * 0.5, 0.012, center(z) + (pick() - 0.5) * tile * 0.5);
      mesh.updateMatrix();
      piles.get(surface).push(mesh.matrix.clone());
    }),
  );
  for (const [surface, transforms] of piles) {
    const batch = new T.InstancedMesh(geo, surface, transforms.length);
    transforms.forEach((matrix, i) => batch.setMatrixAt(i, matrix));
    scene.add(batch);
  }
}
