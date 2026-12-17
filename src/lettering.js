// Pen paths on a 6 x 10 grid. Each pair is x,y and spaces lift the pen.
const paths = {
  A: "093059 1544", B: "0009 004051432504 2455683909", C: "512001070958",
  D: "0009 003052561909", E: "50010958 0434", F: "091150 0544",
  G: "5120020719595425", H: "0009 5059 0544", I: "1019", J: "50481907",
  K: "0009 500659", L: "100958", M: "0900255059", N: "09005950",
  O: "30100207193957524030", P: "09004052442505", Q: "30100207193957524030 3659",
  R: "09004052441404 2459", S: "5110021424555809", T: "0050 3029",
  U: "0008194850", V: "001950", W: "0009254950", X: "0059 5009",
  Y: "002550 2519", Z: "00500958", 0: "20100207193957524020 4802",
  1: "022029 0949", 2: "011050530958", 3: "005024554809", 4: "300555 4049",
  5: "50000444563909", 6: "501203071949564414", 7: "005019 1545",
  8: "245351300113245648190624", 9: "1957513001132554", "-": "0544",
};
const accents = {
  "\u0301": [[2,-1.3],[4,-3.4]],
  "\u0302": [[.5,-1.3],[2.5,-3.2],[5,-1.6]],
  "\u0303": [[0,-1.6],[1,-2.8],[3.6,-1.5],[5,-2.6]],
  "\u0327": [[2.5,9],[3.3,10.6],[1.5,11.7]],
};

function scratch(g, points, weight, random) {
  // Retrace just off the first stroke. Thin, uneven ends catch the wall grain.
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i - 1], [u, v] = points[i];
    const bend = (random() - .5) * .65;
    for (let pass = 0; pass < 2; pass++) {
      const dx = pass ? (random() - .5) * 1.35 : 0;
      g.lineWidth = weight * (pass ? .22 : .74 + .47 * random());
      g.beginPath();
      g.moveTo(x + dx, y);
      g.quadraticCurveTo((x + u) / 2 + bend + dx, (y + v) / 2, u, v + (pass ? (v - y) * .12 : 0));
      g.stroke();
    }
  }
}

export function handwriting(g, text, x, y, size, color, random, tilt = 0, wall = false) {
  const letters = Array.from(text.toUpperCase().normalize("NFC").replace(/[—–]/g, "-"));
  const advance = ch => ch === " " || ch === "I" ? 3.9 : 7.25;
  const width = letters.reduce((total, ch) => total + advance(ch), 0);
  const available = wall ? 226 : 256 - x - 13;
  const horizontal = Math.min(size / 10, available / width);
  g.save();
  g.translate(x, y);
  g.rotate(tilt);
  g.scale(horizontal, size / 10);
  if (wall) g.translate(-width / 2, 4.7);
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineCap = "round";
  for (const ch of letters) {
    const [letter, mark] = ch.normalize("NFD");
    g.save();
    g.translate(0, -9 + (random() - .5) * 1.2);
    g.transform(1, random() * .14 - .07, -.16 + random() * .18, .94 + random() * .13, 0, 0);
    const weight = wall ? 1.06 : .39;
    for (const stroke of paths[letter]?.split(" ") ?? []) {
      const points = stroke.match(/../g).map(([a, b]) =>
        [Number(a) + (random() - .5) * .42, Number(b) + (random() - .5) * .55]);
      scratch(g, points, weight, random);
      if (!wall) {
        // Keep the pencil marks close to the first pass even on large letters.
        for (let k = 0; k < 3; k++) {
          const rough = points.map(([x,y]) => [x + (random()-.5)*.91, y + (random()-.5)*1.3]);
          scratch(g, rough, .13, random);
        }
      }
      if (wall && random() < .45) {
        const [u, v] = points.reduce((a, b) => a[1] > b[1] ? a : b);
        const length = 1 + random() ** 2 * 6;
        g.fillRect(u - .14, v, .28, length);
        g.beginPath();
        g.ellipse(u, v + length, .24, .38, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
    if (accents[mark]) {
      if (letter === "I") g.translate(-1.3, 0);
      scratch(g, accents[mark], weight * .8, random);
    }
    g.restore();
    g.translate(advance(ch), 0);
  }
  g.restore();
}
