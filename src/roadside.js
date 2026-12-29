// Rodovia 47: tarefas secundárias e o atendente do mercado que vende itens.
// A viatura está sem gasolina: é preciso juntar dinheiro nos carros largados,
// comprar um galão com o atendente, enchê-lo na bomba e abastecer a viatura.
import { PLAN, TILE, center } from "./level.js";

function tiles(ch) {
  const out = [];
  PLAN.forEach((row, z) => [...row].forEach((v, x) => v === ch && out.push([x, z])));
  return out;
}

export const ITEMS = [
  { id: "battery", name: "Fluido de isqueiro", price: 10, blurb: "+40% de fluido" },
  { id: "drink", name: "Energético", price: 8, blurb: "fôlego cheio" },
  { id: "gallon", name: "Galão vazio", price: 15, blurb: "para a gasolina" },
  { id: "salt", name: "Sal grosso", price: 12, blurb: "afasta a figura uma vez" },
];

const GREET = [
  "— Boa noite. Não costuma passar ninguém a esta hora.",
  "— Você não devia ter parado aqui.",
  "— Paga em dinheiro. Ele não aceita outra coisa.",
  "— Já vi você antes. Ontem. E anteontem.",
  "— Não olhe para a mata enquanto eu estiver falando.",
];
const THANKS = [
  "— Volte sempre. Você vai voltar.",
  "— Ele gosta de quem compra sal.",
  "— Guarde o troco. Vai precisar.",
  "— Hm.",
];

export function createRoadside() {
  const cars = tiles("C").map(([x, z], i) => ({ x: center(x), z: center(z), id: "car-" + i, cash: [14, 18, 22][i % 3] }));
  const pumps = tiles("P").flatMap(([x, z], i) =>
    [-1, 1].flatMap(side => [-1, 1].map(face => ({
      x: center(x) + side * 0.95, z: center(z) + face * 0.38, id: "pump-" + i,
    }))),
  );
  const [kx, kz] = tiles("K")[0] || [0, 0];
  const clerk = { x: center(kx) + 0.6, z: center(kz), id: "clerk" };
  return { cars, pumps, clerk };
}

export function freshErrands() {
  return { cash: 0, searched: new Set(), gallon: 0, fill: 0, fueled: false, salt: 0, shop: false };
}

export function errandList(e, pages) {
  const done = (b) => (b ? "■ " : "□ ");
  return [
    done(e.searched.size > 0) + "Revistar os carros largados (R$ " + e.cash + ")",
    done(e.gallon > 0 || e.fueled) + "Comprar um galão com o atendente",
    done(e.gallon === 2 || e.fueled) + "Encher o galão numa bomba",
    done(e.fueled) + "Abastecer a viatura",
    done(pages === 8) + "Recuperar as 8 páginas (" + pages + "/8)",
  ];
}

export const greet = () => GREET[Math.floor(Math.random() * GREET.length)];
export const thanks = () => THANKS[Math.floor(Math.random() * THANKS.length)];

// A entrada principal e a saída de serviço usam o mesmo trilho duplo.
export const entrances = [
  { x: center(13), z: 12 * TILE },
  { x: center(16), z: 20 * TILE },
];
export const doorMats = entrances.map(({x,z},i) => ({
  x, z:z+(i===0 ? .93 : -.93), width:2.08, depth:1.24,
}));
export const panelWidth = TILE / 4;
// The lamp arms overhang the road, but only the bases obstruct walking.
export const roadLights = [3,10,17,24,31,38].map(column => ({
  column, x: center(column), z: center(3)-2.03,
}));
export const stationSign = { x: center(6), z: center(7) };
export const sedan = { length: 4.58, width: 1.84, height: 1.48 };
export const insideMarket = (x, z) =>
  x > 9 * TILE && x < 18 * TILE && z > entrances[0].z && z < entrances[1].z;
