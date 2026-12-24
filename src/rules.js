// Regras da perseguição num só lugar: páginas recuperadas, mapa e dificuldade.
import { pressure } from "./haunting.js";

export const LEVELS = {
  facil: { name: "Fácil", blurb: "Ele anda mais devagar, recua com menos luz e as pilhas duram mais.",
    speed: .68, repel: .5, grace: 1.9, stalk: 1.6, drain: .65 },
  normal: { name: "Normal", blurb: "A perseguição original.",
    speed: 1, repel: 1, grace: 1, stalk: 1, drain: 1 },
  dificil: { name: "Difícil", blurb: "Ele é mais rápido, aguenta mais luz e volta mais cedo. As pilhas duram menos.",
    speed: 1.14, repel: 1.25, grace: .7, stalk: .7, drain: 1.35 },
};
export const levelOf = id => (Object.hasOwn(LEVELS, id) ? id : "normal");
// Correr sempre deixa o Slender para trás, em qualquer dificuldade.
const TOP_SPEED = 4.35;

export function chaseRules(pages, haunted, level = "normal") {
  const base = haunted ? pressure(pages)
    : { harmless: false, speed: 1.3 + pages * .27, repel: 1.1 + pages * .08, stalk: 24 - pages * 2, grace: 2.5 };
  const k = LEVELS[levelOf(level)];
  return {
    harmless: base.harmless,
    speed: Math.min(TOP_SPEED, base.speed * k.speed),
    repel: base.repel * k.repel,
    stalk: base.stalk * k.stalk,
    grace: base.grace * k.grace,
  };
}
export const batteryDrain = level => LEVELS[levelOf(level)].drain / 150;

/** Guarda o tempo se for o melhor do mapa nessa dificuldade. */
export function addRecord(records, map, level, seconds) {
  const best = records?.[map]?.[level];
  if (Number.isFinite(best) && best <= seconds) return { records, best, fresh: false };
  return {
    records: { ...records, [map]: { ...records?.[map], [level]: seconds } },
    best: seconds, fresh: true,
  };
}
