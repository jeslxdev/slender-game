import { landmarks } from "./highway.js";
// Mapas jogáveis. O Nível 0 é desenhado à mão; os outros saem de um gerador com
// semente fixa, então o traçado é sempre o mesmo e sempre tem caminho até as
// oito páginas e a saída.

const W = 27,
  H = 25;

export function rng(seed) {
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
function finish(g, wanted, texts, sites) {
  const H = g.length, W = g[0].length;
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
  const pages = sites || [candidates.reduce((a, b) => (b[2] > a[2] ? b : a))];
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

// Rodovia 47. Só a borda é mata fechada. O interior usa troncos individuais.
function market() {
  const g = Array.from({ length: 37 }, (_, z) =>
    Array.from({ length: 43 }, (_, x) => x && x < 42 && z && z < 36 ? "." : "#"));
  for (let z = 12; z <= 19; z++)
    for (let x = 8; x <= 18; x++)
      if (x === 8 || x === 18 || z === 12 || z === 19) g[z][x] = "B";
  g[12][13] = g[19][16] = ".";
  for (const z of [8, 10]) for (const x of [9, 12, 15, 18]) g[z][x] = "P";
  for (const z of [14, 15, 16]) for (const x of [10, 12, 14, 16]) g[z][x] = "A";
  g[18][10] = g[18][11] = "K";
  for (const [x,z] of [[5,4],[17,4],[10,5],[29,6],[38,4],[32,23]]) g[z][x] = "C";
  for (const [x,z] of landmarks) g[z][x] = "L";
  return finish(g, [2, 4], [
    ["Bomba 3", "O contador da bomba continua girando. Ninguém está abastecendo."],
    ["Conveniência", "As prateleiras estão cheias. O caixa está aberto. A câmera aponta para a mata."],
    ["Último ônibus", "O motorista passou três vezes. Em todas elas, eu estava sentado no fundo."],
    ["Km 47", "Andei até o fim da pista. O marco ainda dizia 47."],
    ["Madeireira", "Contamos os anéis. O último tinha a data de amanhã."],
    ["Acampamento", "Fechei a barraca por dentro. De manhã o zíper estava costurado."],
    ["Rádio", "A antena está sem energia. Ainda ouço a minha voz no rádio."],
    ["Trilha", "Siga a terra batida de volta ao posto. Ignore os assobios."],
  ], [[14,11],[17,17],[28,8],[41,5],[6,29],[30,25],[37,32],[18,27]]);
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

// Vagas em clareiras, sem alterar os locais das páginas nem separar a malha de navegação.
function parkCars(map, spots) {
  const g = map.plan.map(row => [...row]);
  for (const [x,z] of spots) {
    if (g[z][x] !== "." || g[z][x-1] !== "." || g[z][x+1] !== ".") continue;
    if ([map.spawn, map.enemy, map.exit, ...map.pages].some(([a,b]) => Math.abs(a-x)+Math.abs(b-z) <= 1)) continue;
    g[z][x] = "C";
    if (distances(g, map.spawn).size !== g.flat().filter(v => v === ".").length) g[z][x] = ".";
  }
  map.plan = g.map(row => row.join(""));
  return map;
}

function blizzard() {
  const random = rng(5113);
  const g = maze(random, 0.62);
  for (let z = 1; z < H - 1; z++)
    for (let x = 1; x < W - 1; x++) if (g[z][x] === "#" && random() < 0.28) g[z][x] = ".";
  clearing(g, 10, 9, 7, 6);
  border(g);
  return parkCars(finish(g, [13, 12], [
    ["Branco", "Não vejo meus pés. Só sei que ando porque o frio muda."],
    ["Pegadas", "As pegadas na neve vão até mim e param."],
    ["Abrigo", "Cavei um buraco na neve. Quando acordei, a entrada estava tapada por fora."],
    ["Rádio de emergência", "Repetem o mesmo aviso: não olhe para cima."],
    ["Gelo fino", "Embaixo do gelo, alguém de terno me acompanha."],
    ["Ventania", "O vento para quando ele chega perto. É assim que eu sei."],
    ["Mastro", "A bandeira do posto está rasgada em oito tiras."],
    ["Posto", "A porta do posto de observação fica no centro do descampado."],
  ]), [[11,12],[7,7],[20,9],[11,19],[21,21],[15,4]]);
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
  return parkCars(finish(g, [13, 12], [
    ["Vaga 0", "Os carros nesta fileira têm a mesma chave. Ela estava no meu bolso."],
    ["Alarme", "Um alarme dispara três andares abaixo. Este é o último andar."],
    ["Ticket", "O ticket diz que entrei há 41 anos."],
    ["Rampa", "Desci a rampa quatro vezes e voltei ao mesmo andar."],
    ["Câmeras", "Os monitores da cabine mostram o estacionamento vazio. E alguém olhando para a câmera."],
    ["Elevador", "O elevador chega, abre e espera. Ninguém sai."],
    ["Pilar 7", "Atrás do pilar 7 o concreto está riscado de dentro para fora."],
    ["Cabine", "A saída de pedestres fica ao lado de onde você estacionou."],
  ]), [[10,12],[16,12],[6,3],[10,3],[19,3],[15,6],[19,6],[6,10],[21,10],[10,15],[16,15],[5,18],[16,19],[20,19],[9,21],[16,21]]);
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
    blurb: "Concreto, lâmpadas de sódio piscando e carros abandonados. Os pilares escondem mais do que deveriam.",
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
