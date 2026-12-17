export const landmarks = [
  [28, 9, "stop", 3.5, 1.35, 2.6],
  [6, 30, "logs", 3.3, 1.9, 1.46],
  [30, 26, "tent", 2.8, 2.5, 1.65],
  [37, 33, "tower", 2.4, 2.4, 2.2],
];

export function trail(x, z) {
  // Preenche as curvas entre células para a trilha não se romper na diagonal.
  const between = (v, a, b) => v === Math.round(a) || v === Math.round(b);
  const east = t => 28 + 2 * Math.sin(t / 4);
  const south = t => 28 + 2 * Math.sin(t / 5);
  const west = t => 5 + 1.5 * Math.sin(t / 3);
  return z >= 7 && (between(x, east(z), east(z-1)) ||
    (x >= 4 && x <= 38 && between(z, south(x), south(x-1))) ||
    (z <= 30 && between(x, west(z), west(z-1))));
}

// Shared by rendering and sound. Coordinates are tile indices, not metres.
export function highwayFloor(x, z) {
  if (z >= 3 && z <= 6) return "road";
  if (z >= 7 && z <= 11 && x >= 7 && x <= 19) return "lot";
  if (z >= 12 && z <= 19 && x >= 9 && x <= 17) return "vinyl";
  return trail(x, z) ? "trail" : "floor";
}

// Mesma distribuição para renderização, física e todos os participantes.
export function woodland(plan, center) {
  let seed = 47029;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const trees = [];
  plan.forEach((row, z) => [...row].forEach((v, x) => {
    if (v !== "." || (z >= 3 && z <= 6) || (x >= 6 && x <= 20 && z >= 7 && z <= 20)
      || trail(x, z) || landmarks.some(([a,b]) => Math.hypot(a-x,b-z) < 2.6)
      || (z === 23 && Math.abs(x - 32) <= 1) || random() > 0.49) return;
    // Deixa os eixos centrais livres para a perseguição.
    const offset = () => (random() < 0.5 ? -1 : 1) * (0.83 + random() * 0.58);
    trees.push({ x: center(x) + offset(), z: center(z) + offset(), h: 6 + random() * 6 });
  }));
  return trees;
}

export function drawLandmarks(add, m, sign) {
  for (const [tx, tz, kind] of landmarks) {
    const x = add.center(tx), z = add.center(tz);
    if (kind === "stop") {
      add.box(3.5, 2.55, 0.12, x, 1.275, z + 0.6, m.roadSign);
      add.box(3.7, 0.14, 1.65, x, 2.57, z, m.metal);
      add.box(3.1, 0.12, 0.58, x, 0.51, z, m.fence);
      for (const side of [-1,1]) {
        add.box(0.09, 2.5, 0.09, x + side * 1.66, 1.25, z - 0.6, m.pole);
        add.box(0.12, 0.5, 0.48, x + side * 1.3, 0.25, z, m.pole);
      }
      add.box(2.1,.44,.14,x,2.38,z-.77,m.pole);
      sign("LINHA 47", "#213431", "#f6deb0", x, 2.38, z - 0.85, Math.PI, 2, 0.4);
    } else if (kind === "logs") {
      for (let row = 0; row < 3; row++) for (let i = 0; i < 4-row; i++) {
        const y = 0.24 + row * 0.42, dz = (i - (3-row)/2) * 0.48;
        add.cyl(0.24, 3.3, x, y, z+dz, m.bark, 0, Math.PI/2, 10);
        add.cyl(0.19, 3.32, x, y, z+dz, m.fence, 0, Math.PI/2, 10);
      }
    } else if (kind === "tent") {
      for (const side of [-1,1])
        add.tilt(2.2, 0.07, 2.5, x+side*0.7, 0.83, z, m.tent, 0, 0, -side*0.87);
      for (const side of [-1,1]) {
        const end = z+side*1.24;
        const apex = [x,1.66,end];
        add.triangle([x-side*1.4,0,end],[x-side*.63,0,end],apex,m.tent);
        add.triangle([x-side*.63,0,end],[x+side*.63,0,end],apex,m.tire);
        add.triangle([x+side*.63,0,end],[x+side*1.4,0,end],apex,m.tent);
        for(const u of [-1,1]) add.limb(apex,[x+u*1.34,.04,end],.033,.033,m.fence);
      }
      add.box(0.06, 1.72, 2.65, x, 0.86, z, m.fence);
    } else {
      add.box(2.4, 2.2, 2.4, x, 1.1, z, m.roof);
      for (let i=0; i<8; i++) for (const side of [-1,1]) {
        const y = 3.2+i*2, mat = i%2 ? m.lineWhite : m.stripe;
        add.box(0.1, 2, 0.1, x+side*0.57, y, z, mat);
        add.tilt(0.065, 2.3, 0.065, x, y, z, mat, 0, 0, side*0.52);
      }
      add.cyl(0.18, 0.35, x, 18.35, z, m.sodium);
      sign("REPETIDORA", "#421910", "#dfcf98", x, 1.5, z-1.21, Math.PI, 1.9, 0.46);
    }
  }
}
