// Preferências guardadas neste navegador e o painel "Opções".
import { LEVELS, levelOf } from "./rules.js";

const KEY = "limiar.opcoes";
export const RANGES = {
  look: { label: "Sensibilidade ao olhar", min: 30, max: 250, step: 5, unit: "%" },
  volume: { label: "Volume", min: 0, max: 150, step: 5, unit: "%" },
  blur: { label: "Desfoque ao girar", min: 0, max: 100, step: 5, unit: "%" },
  light: { label: "Brilho", min: 70, max: 160, step: 5, unit: "%" },
};
const defaults = { look: 100, volume: 100, blur: 45, light: 100, level: "normal" };

/** Corrige valores fora do limite ou de outra versão. */
export function clean(stored) {
  const out = { ...defaults };
  if (!stored || typeof stored !== "object") return out;
  for (const [key, { min, max }] of Object.entries(RANGES))
    if (Number.isFinite(stored[key])) out[key] = Math.min(max, Math.max(min, stored[key]));
  out.level = levelOf(stored.level);
  return out;
}

function load() {
  try {
    return clean(JSON.parse(localStorage.getItem(KEY)));
  } catch {
    return clean(null);
  }
}
export const settings = load();
export function change(key, value) {
  settings[key] = value;
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* Sem armazenamento a escolha vale até fechar a página. */
  }
}

/** Três botões de dificuldade. `onPick` recebe o id escolhido. */
export function levelPicker(root, onPick) {
  root.replaceChildren(...Object.entries(LEVELS).map(([id, { name, blurb }]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = name;
    button.title = blurb;
    button.dataset.level = id;
    button.setAttribute("role", "radio");
    button.onclick = () => onPick(id);
    return button;
  }));
  return () => {
    for (const button of root.children)
      button.setAttribute("aria-checked", String(button.dataset.level === settings.level));
  };
}

export function rangeRows(root, onChange) {
  for (const [key, { label, min, max, step, unit }] of Object.entries(RANGES)) {
    const row = document.createElement("label"), name = document.createElement("span"),
      value = document.createElement("output"), input = document.createElement("input");
    row.className = "range";
    name.textContent = label;
    Object.assign(input, { type: "range", min, max, step, value: settings[key] });
    const show = () => (value.textContent = input.value + unit);
    input.oninput = () => {
      change(key, Number(input.value));
      show();
      onChange(key);
    };
    show();
    row.append(name, value, input);
    root.append(row);
  }
}
