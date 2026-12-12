// Mapas jogáveis. O Nível 0 é desenhado à mão; os outros saem de um gerador com
// semente fixa, então o traçado é sempre o mesmo e sempre tem caminho até as
// oito páginas e a saída.

const W = 27,
  H = 25;

function rng(seed) {
  return () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}

const steps = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

function emptyGrid(fill) {
  return Array.from({ length: H }, () => Array(W).fill(fill));
}

function border(g) {
  for (let x = 0; x < W; x++) g[0][x] = g[H - 1][x] = "#";
  for (let z = 0; z < H; z++) g[z][0] = g[z][W - 1] = "#";
}

/** Labirinto por backtracking nas células ímpares, depois aberto em parte. */
function maze(random, openness) {
  const g = emptyGrid("#");
  const stack = [[1, 1]];
  g[1][1] = ".";
  while (stack.length) {
    const [x, z] = stack[stack.length - 1];
    const options = steps
      .map(([dx, dz]) => [x + dx * 2, z + dz * 2, dx, dz])
      .filter(([nx, nz]) => nx > 0 && nz > 0 && nx < W - 1 && nz < H - 1 && g[nz][nx] === "#");
    if (!options.length) {
      stack.pop();
      continue;
    }
    const [nx, nz, dx, dz] = options[Math.floor(random() * options.length)];
    g[z + dz][x + dx] = ".";
    g[nz][nx] = ".";
    stack.push([nx, nz]);
  }
  // Remove paredes internas para criar voltas: sem isso o Slender encurrala fácil.
  for (let z = 1; z < H - 1; z++)
    for (let x = 1; x < W - 1; x++)
      if (g[z][x] === "#" && (x + z) % 2 === 1 && random() < openness) g[z][x] = ".";
  return g;
}

function clearing(g, x0, z0, w, h) {
  for (let z = z0; z < z0 + h; z++)
    for (let x = x0; x < x0 + w; x++)
      if (x > 0 && z > 0 && x < W - 1 && z < H - 1) g[z][x] = ".";
}

function distances(g, start) {
  const dist = new Map([[start.join(","), 0]]),
    queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const [x, z] = queue[i];
    for (const [dx, dz] of steps) {
      const nx = x + dx,
        nz = z + dz,
        key = nx + "," + nz;
      if (g[nz]?.[nx] === "." && !dist.has(key)) {
        dist.set(key, dist.get(x + "," + z) + 1);
        queue.push([nx, nz]);
      }
    }
  }
  return dist;
}

// Qualquer bloco sólido serve de parede: mata, prédio, bomba, carro, prateleira.
const walled = (g, x, z) =>
  steps.some(([dx, dz]) => {
    const v = g[z + dz]?.[x + dx];
    return v && v !== ".";
  });

/** Fecha o que não se alcança, escolhe saída, páginas e onde o Slender começa. */
function finish(g, wanted, texts) {
  g[wanted[1]][wanted[0]] = ".";
  // O ponto inicial é o mais próximo do pedido que tenha uma parede ao lado
  // para a porta de saída.
  let spawn = null,
    exit = null;
  for (const key of distances(g, wanted).keys()) {
    const [x, z] = key.split(",").map(Number);
    exit = steps
      .map(([dx, dz]) => [x + dx, z + dz])
      .find(([nx, nz]) => g[nz][nx] === "." && walled(g, nx, nz));
    if (exit) {
      spawn = [x, z];
      break;
    }
  }
  if (!spawn) throw new Error("mapa sem lugar para a porta");
  const dist = distances(g, spawn);
  for (let z = 0; z < H; z++)
    for (let x = 0; x < W; x++) if (g[z][x] === "." && !dist.has(x + "," + z)) g[z][x] = "#";
  const candidates = [...dist.entries()]
    .map(([k, d]) => [...k.split(",").map(Number), d])
    .filter(([x, z, d]) => d >= 4 && walled(g, x, z));
  // Páginas espalhadas: cada nova é a mais distante das já escolhidas.
  const pages = [candidates.reduce((a, b) => (b[2] > a[2] ? b : a))];
  while (pages.length < 8) {
    let best = null,
      bestScore = -1;
    for (const c of candidates) {
      const score = Math.min(...pages.map((p) => Math.abs(p[0] - c[0]) + Math.abs(p[1] - c[1])));
      if (score > bestScore) (bestScore = score), (best = c);
    }
    pages.push(best);
  }
  const far = [...dist.entries()].reduce((a, b) => (b[1] > a[1] ? b : a))[0].split(",").map(Number);
  return {
    plan: g.map((row) => row.join("")),
    spawn,
    exit,
    enemy: far,
    pages: pages.map(([x, z], i) => [x, z, texts[i][0], texts[i][1]]),
  };
}

// Rodovia desenhada à mão. Legenda: # mata, . chão, B parede do mercado,
// P ilha de bombas, C carro largado, A prateleira, K balcão.
const HIGHWAY = [
  "###########################",
  "#...#######.......#####...#",
  "#.#.#######.#####.#####.#.#",
  "#.........................#",
  "#....C...........C........#",
  "#.........C...............#",
  "#.........................#",
  "###.###.............###.###",
  "###.###..P..P..P..P.###.###",
  "#...###.............###...#",
  "#.#.###..P..P..P..P.###.#.#",
  "#.#.###.............###.#.#",
  "#.#.####BBBBB.BBBBB####.#.#",
  "#.#.####B.........B####.#.#",
  "#...####B.A.A.A.A.B####...#",
  "###.####B.A.A.A.A.B####.###",
  "#...####B.A.A.A.A.B####...#",
  "#.#.####B.........B####.#.#",
  "#.#.####B.KK......B####.#.#",
  "#.#.####BBBBBBBB.BB####.#.#",
  "#.#.############.######.#.#",
  "#.#.....................#.#",
  "#.#.#####.#####.#####.###.#",
  "#.........................#",
  "###########################",
];

function market() {
  const g = HIGHWAY.map((row) => [...row]);
  return finish(g, [2, 4], [
    ["Bomba 3", "O contador da bomba continua girando. Ninguém está abastecendo."],
    ["Conveniência", "As prateleiras estão cheias. O caixa está aberto. A câmera aponta para a mata."],
    ["Faróis", "Um carro parou na rodovia com o motor ligado. Não havia ninguém dentro."],
    ["Km 47", "Os caminhoneiros não param mais aqui. Dizem que algo atravessa a pista à noite."],
    ["Troco", "Deixei o dinheiro no balcão. Quando voltei, estava empilhado em oito montes."],
    ["Placa", "PROIBIDO ESTACIONAR. Embaixo, à mão: PROIBIDO PARAR."],
    ["Rádio", "O rádio do posto só pega uma estação. Ela narra os meus passos."],
    ["Acostamento", "A rodovia segue nos dois sentidos. Volte para onde a viatura parou."],
  ]);
}

function forest() {
  const random = rng(2207);
  const g = maze(random, 0.34);
  clearing(g, 11, 10, 5, 4);
  clearing(g, 2, 2, 3, 3);
  clearing(g, 21, 19, 4, 4);
  clearing(g, 20, 3, 4, 3);
  border(g);
  return finish(g, [13, 12], [
    ["Trilha", "As marcas nas árvores apontam para dentro, nunca para fora."],
    ["Fogueira", "As cinzas ainda estão quentes. Ninguém acampa aqui há anos."],
    ["Corvos", "Os corvos se calaram todos ao mesmo tempo."],
    ["Galhos", "Ouço galhos quebrando atrás de mim, sempre no mesmo ritmo que eu."],
    ["Tronco oco", "Dentro do tronco havia outras páginas. Todas com o meu nome."],
    ["Clareira", "No meio da clareira, uma figura alta que não projeta sombra."],
    ["Bússola", "A agulha não aponta para o norte. Aponta para ele."],
    ["Caminho de volta", "A cabana do guarda fica na clareira onde tudo começou."],
  ]);
}

function blizzard() {
  const random = rng(5113);
  const g = maze(random, 0.62);
  for (let z = 1; z < H - 1; z++)
    for (let x = 1; x < W - 1; x++) if (g[z][x] === "#" && random() < 0.28) g[z][x] = ".";
  clearing(g, 10, 9, 7, 6);
  border(g);
  return finish(g, [13, 12], [
    ["Branco", "Não vejo meus pés. Só sei que ando porque o frio muda."],
    ["Pegadas", "As pegadas na neve vão até mim e param."],
    ["Abrigo", "Cavei um buraco na neve. Quando acordei, a entrada estava tapada por fora."],
    ["Rádio de emergência", "Repetem o mesmo aviso: não olhe para cima."],
    ["Gelo fino", "Embaixo do gelo, alguém de terno me acompanha."],
    ["Ventania", "O vento para quando ele chega perto. É assim que eu sei."],
    ["Mastro", "A bandeira do posto está rasgada em oito tiras."],
    ["Posto", "A porta do posto de observação fica no centro do descampado."],
  ]);
}

function garage() {
  const random = rng(7741);
  const g = emptyGrid(".");
  border(g);
  // Pilares a cada três vagas e muretas que formam as rampas.
  for (let z = 2; z < H - 2; z += 3) for (let x = 2; x < W - 2; x += 3) g[z][x] = "#";
  for (let x = 4; x < W - 4; x++) if (x % 9 !== 0) g[8][x] = "#";
  for (let x = 4; x < W - 4; x++) if (x % 9 !== 4) g[16][x] = "#";
  for (let z = 1; z < H - 1; z++)
    for (let x = 1; x < W - 1; x++)
      if (g[z][x] === "." && x % 3 && z % 3 && random() < 0.11) g[z][x] = "#";
  return finish(g, [13, 12], [
    ["Vaga 0", "Todas as vagas estão ocupadas por carros cobertos com lona."],
    ["Alarme", "Um alarme dispara três andares abaixo. Este é o último andar."],
    ["Ticket", "O ticket diz que entrei há 41 anos."],
    ["Rampa", "Desci a rampa quatro vezes e voltei ao mesmo andar."],
    ["Câmeras", "Os monitores da cabine mostram o estacionamento vazio. E alguém olhando para a câmera."],
    ["Elevador", "O elevador chega, abre e espera. Ninguém sai."],
    ["Pilar 7", "Atrás do pilar 7 o concreto está riscado de dentro para fora."],
    ["Cabine", "A saída de pedestres fica ao lado de onde você estacionou."],
  ]);
}

const level0 = {
  plan: [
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
  ],
  spawn: [8, 15],
  exit: [9, 15],
  enemy: [1, 1],
  pages: [
    [8, 13, "O zumbido", "As lâmpadas continuam acesas mesmo onde os fios terminam."],
    [1, 23, "Carpete úmido", "As pegadas atrás de mim têm um passo a mais que as minhas."],
    [3, 3, "Sem rosto", "Vi alguém na curva do corredor. O rosto era uma mancha branca."],
    [9, 1, "Desvio", "Marquei a parede com um risco. Encontrei o mesmo risco na sala seguinte."],
    [25, 1, "A frequência", "Por baixo da estática, ouvi o som da minha própria respiração."],
    [19, 7, "Ponto cego", "A câmera registra o corredor vazio. Eu ainda consigo vê-lo."],
    [25, 21, "O observador", "Quando olho de novo, ele está um pouco mais perto."],
    [25, 23, "A saída", "A porta de serviço fica perto de onde a gravação começou."],
  ],
};

export const MAPS = [
  {
    id: "nivel0",
    title: "Nível 0",
    place: "OS CORREDORES",
    blurb: "Luzes fluorescentes, carpete úmido e corredores que se repetem. Existe uma saída. Você não está sozinho.",
    exitLabel: "SAÍDA",
    ...level0,
    theme: { kind: "office" },
  },
  {
    id: "mercado",
    title: "Rodovia 47",
    place: "POSTO KM 47",
    blurb: "Uma rodovia no meio da mata, um posto de gasolina com as bombas acesas e o mercado de conveniência atrás. A viatura ficou no acostamento.",
    exitLabel: "VIATURA",
    ...market(),
    theme: { kind: "market" },
  },
  {
    id: "floresta",
    title: "Floresta",
    place: "A MATA FECHADA",
    blurb: "Pinheiros altos, trilhas que se cruzam e uma lua que quase não passa pelas copas. A cabana do guarda é a única saída.",
    exitLabel: "CABANA",
    ...forest(),
    theme: { kind: "forest" },
  },
  {
    id: "nevasca",
    title: "Nevasca",
    place: "O DESCAMPADO GELADO",
    blurb: "Neve forte, vento e visibilidade de poucos metros. Você só o vê quando já está perto.",
    exitLabel: "POSTO",
    ...blizzard(),
    theme: { kind: "snow" },
  },
  {
    id: "garagem",
    title: "Garagem",
    place: "SUBSOLO 3",
    blurb: "Concreto, lâmpadas de sódio piscando e carros cobertos por lonas. Os pilares escondem mais do que deveriam.",
    exitLabel: "PEDESTRES",
    ...garage(),
    theme: { kind: "garage" },
  },
];

function chosen() {
  let id = null;
  try {
    id = new URLSearchParams(location.search).get("mapa") || localStorage.getItem("limiar.map");
  } catch {
    id = null;
  }
  return MAPS.find((m) => m.id === id) || MAPS[0];
}

export const MAP = chosen();

export function chooseMap(id) {
  try {
    localStorage.setItem("limiar.map", id);
  } catch {
    /* sem armazenamento: vale só pela URL */
  }
  const url = new URL(location.href);
  url.searchParams.set("mapa", id);
  location.href = url.toString();
}
