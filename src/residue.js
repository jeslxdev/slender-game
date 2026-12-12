// Traços de pressão irregular. As falhas deixam o papel e o carpete expostos.
export function residue(g, random, type) {
  const full = Math.PI * 2;
  function stroke(path, width, density = 1) {
    const samples = path.getTotalLength();
    for (let i = 0; i < samples; i += 0.95) {
      const t = i / samples;
      const p = path.getPointAtLength(i);
      const radius = width * (0.18 + 0.82 * Math.sin(t * Math.PI) ** 0.5)
        * (0.78 + 0.24 * Math.sin(i / 12) + random() * 0.22);
      for (let k = 0; k < radius * density; k++) {
        const a = random() * full, d = random() ** 0.7 * radius;
        g.fillStyle = random() < 0.65 ? "rgba(163,17,9,.57)" : "rgba(215,29,8,.49)";
        g.fillRect(p.x + d * Math.cos(a), p.y + d * Math.sin(a), 1 + random() * 2, 1 + random() * 3);
      }
    }
  }
  function paint(d, width, density) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    stroke(path, width, density);
  }
  function drip(x, y, length) {
    const end = y + length;
    paint("M" + x + " " + y + "q-3 23 0 " + length, 1.7, 1.5);
    g.fillStyle = "#9c130d";
    g.beginPath();
    g.ellipse(x, end, 1.8, 3, 0, 0, full);
    g.fill();
  }
  if (type === "eye") {
    paint("M41 216 Q232 15 474 193 Q235 347 45 202", 12);
    paint("M64 174 Q230 23 435 153", 4, 0.45);
    paint("M173 124 C128 306 372 301 331 124", 10);
    paint("M238 142 Q214 193 249 227 Q280 195 250 133", 27);
    paint("M240 133 L245 237", 19);
    for (const [x,y,l] of [[172,194,108],[233,246,164],[249,222,122],[324,235,73],[397,230,54]])
      drip(x,y,l);
  } else if (type === "count") {
    for (let group = 0; group < 5; group++) {
      g.save();
      g.translate(43 + group % 3 * 149 + (group > 2 ? 27 : 0), 60 + Math.floor(group / 3) * 154);
      for (let i = 0; i < 4; i++) {
        const x = 15 + i * 26 + random() * 6;
        const y = 4 + random() * 18;
        paint("M" + x + " " + y + "q-6 53 -13 " + (76 + random() * 32), 5 + random() * 4);
        if (random() > 0.55) drip(x - 11, y + 81, 45 + random() * 54);
      }
      if (group < 4) paint("M-7 111 Q38 62 121 18", 8);
      g.restore();
    }
    paint("M392 228 Q359 303 427 452", 12, 0.48);
    paint("M417 231 Q385 292 441 419", 8, 0.44);
  } else {
    // Solado incompleto. O último passo termina contra o rodapé.
    for (let i = 0; i < 5; i++) {
      const side = i % 2 ? -1 : 1;
      g.save();
      g.translate(256 + side * 53 + random() * 18, 66 + i * 95);
      g.rotate(side * (0.08 + random() * 0.25));
      g.globalAlpha = 1 - i * 0.15;
      for (let y = -48; y <= 44; y++) {
        const r = y < 6 ? 23 * Math.sqrt(1 - ((y + 19) / 30) ** 2) :
          y > 12 ? 17 * Math.sqrt(1 - ((y - 28) / 17) ** 2) : 0;
        for (let x = -r; x <= r; x++) {
          if (random() > 0.52 || (y + Math.abs(x) * 0.46 + 60) % 9 < 2.4) continue;
          g.fillStyle = random() < 0.5 ? "#b1170e" : "#770d08";
          g.fillRect(x, y, 1.5, 1 + random() * 2);
        }
      }
      g.restore();
    }
  }
  for (let n = 0; n < 180; n++) {
    const x = type === "sole" ? 256 + (random() - 0.5) * 230 : 44 + random() * 420;
    const y = 55 + random() * 390;
    g.beginPath();
    g.fillStyle = "rgba(156,12,6,.71)";
    g.ellipse(x, y, 0.5 + random() ** 4 * 2, 0.6 + random() ** 4 * 4, 0.15, 0, full);
    g.fill();
  }
}
