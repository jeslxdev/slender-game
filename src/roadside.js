// Rodovia 47: tarefas secundárias e o atendente do mercado que vende itens.
// A viatura está sem gasolina: é preciso juntar dinheiro nos carros largados,
// comprar um galão com o atendente, enchê-lo na bomba e abastecer a viatura.
import { PLAN, TILE, center, free } from "./level.js";

const steps = [
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
];
// Ponto de interação na borda de um bloco sólido, do lado do caminho.
function edge(x, z) {
  for (const [dx, dz] of steps)
    if (free(x + dx, z + dz))
      return { x: center(x) + dx * (TILE / 2 + 0.15), z: center(z) + dz * (TILE / 2 + 0.15) };
  return { x: center(x), z: center(z) };
}
function tiles(ch) {
  const out = [];
  PLAN.forEach((row, z) => [...row].forEach((v, x) => v === ch && out.push([x, z])));
  return out;
}

export const ITEMS = [
  { id: "battery", name: "Pilhas", price: 10, blurb: "+40% de lanterna" },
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
  const cars = tiles("C").map(([x, z], i) => ({ ...edge(x, z), id: "car-" + i, cash: [14, 18, 22][i % 3] }));
  const pumps = tiles("P").map(([x, z], i) => ({ ...edge(x, z), id: "pump-" + i }));
  const [kx, kz] = tiles("K")[0] || [0, 0];
  const clerk = { ...edge(kx, kz), id: "clerk" };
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
