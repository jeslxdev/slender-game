// Each traversable tile is one bay of the abandoned office floor.
export const PLAN = [
  "###########################",
  "#.....#...........#.....#.#",
  "#.#.#.#.##.######.#.#.#.#.#",
  "#.#.#...#...#...#.....#.#.#",
  "#.####.##.#.#.#.#.....#.#.#",
  "#.........#...#.#.....#...#",
  "#########.#####.#.#######.#",
  "#.............#...#...#...#",
  "#.#.#.###.###.###.###.#.###",
  "#.#.#.......#...#...#.#...#",
  "#.#.#.##..#.###.#.#.#.###.#",
  "#.#.........#.....#...#...#",
  "#.#####....##.#######.#.###",
  "#.#...#.....#.........#...#",
  "#.###.#.....#.####.######.#",
  "#...#.....#.....#.....#...#",
  "###.###.#.#####.#.#.....###",
  "#.............#.#.#.......#",
  "#.#...###.#.#.###.#.#####.#",
  "#.#.......#.#.....#.....#.#",
  "#.#...#####.##.########.#.#",
  "#...#.......#.........#...#",
  "###.######.######.#.#.#####",
  "#.................#.......#",
  "###########################",
];
export const TILE = 3.6;
export const HEIGHT = 3.15;
export const SPAWN = [8, 15];
export const EXIT = [9, 15];
export const PAGES = [
  [
    8,
    13,
    "O zumbido",
    "As lâmpadas continuam acesas mesmo onde os fios terminam.",
  ],
  [
    1,
    23,
    "Carpete úmido",
    "As pegadas atrás de mim têm um passo a mais que as minhas.",
  ],
  [
    3,
    3,
    "Sem rosto",
    "Vi alguém na curva do corredor. O rosto era uma mancha branca.",
  ],
  [
    9,
    1,
    "Desvio",
    "Marquei a parede com um risco. Encontrei o mesmo risco na sala seguinte.",
  ],
  [
    25,
    1,
    "A frequência",
    "Por baixo da estática, ouvi o som da minha própria respiração.",
  ],
  [
    19,
    7,
    "Ponto cego",
    "A câmera registra o corredor vazio. Eu ainda consigo vê-lo.",
  ],
  [
    25,
    21,
    "O observador",
    "Quando olho de novo, ele está um pouco mais perto.",
  ],
  [
    25,
    23,
    "A saída",
    "A porta de serviço fica perto de onde a gravação começou.",
  ],
];
export const free = (x, z) => PLAN[z]?.[x] === ".";
export const center = (n) => (n + 0.5) * TILE;
const directions = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
export function pursuitTiles(start, pages) {
  const nearest = pages >= 5 ? 4 : 6;
  let frontier = [start];
  const seen = new Set([start.join(",")]),
    choices = [];
  for (let steps = 1; steps <= nearest + 3; steps++) {
    const next = [];
    for (const [x, z] of frontier)
      for (const [dx, dz] of directions) {
        const nx = x + dx,
          nz = z + dz,
          key = nx + "," + nz;
        if (!free(nx, nz) || seen.has(key)) continue;
        seen.add(key);
        next.push([nx, nz]);
        if (steps >= nearest && Math.hypot(nx - start[0], nz - start[1]) >= 3)
          choices.push([nx, nz]);
      }
    frontier = next;
  }
  return choices;
}
export function pathBetween(start, end) {
  const queue = [start],
    prev = new Map([[start.join(","), null]]);
  for (let i = 0; i < queue.length; i++) {
    const [x, z] = queue[i];
    if (x === end[0] && z === end[1]) {
      const path = [];
      let key = end.join(",");
      while (prev.get(key) !== null) {
        path.push(key.split(",").map(Number));
        key = prev.get(key);
      }
      return path.reverse();
    }
    for (const [dx, dz] of directions) {
      const nx = x + dx,
        nz = z + dz,
        key = nx + "," + nz;
      if (free(nx, nz) && !prev.has(key)) {
        prev.set(key, x + "," + z);
        queue.push([nx, nz]);
      }
    }
  }
  return [];
}
export function mountPoint(x, z) {
  // Interior partitions carry the notes in the few open-plan bays.
  for (const [dx, dz] of [
    [0, -1],
    [1, 0],
    [-1, 0],
    [0, 1],
  ]) {
    if (!free(x + dx, z + dz))
      return {
        x: center(x) + dx * (TILE / 2 - 0.035),
        z: center(z) + dz * (TILE / 2 - 0.035),
        yaw: Math.atan2(-dx, -dz),
        partition: false,
      };
  }
  return { x: center(x), z: center(z) - 0.7, yaw: 0, partition: true };
}
