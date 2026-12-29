import * as T from "three";
import { unzlibSync } from "three/addons/libs/fflate.module.js";
import packed from "./figureData.js";

const inflate = (text) => unzlibSync(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)));

/** Desfaz kit.stream: soma as diferenças de cada componente a partir de `at`. */
function stream(bytes, at, count, size) {
  const out = new Int16Array(count), rows = count / size;
  for (let c = 0, i = at; c < size; c++)
    for (let row = 0, last = 0; row < rows; row++, i++) {
      const d = bytes[i] | (bytes[i + count] << 8);
      last += (d >>> 1) ^ -(d & 1);
      out[row * size + c] = last;
    }
  return out;
}

/** Malha exportada por art/kit.py. Um grupo por material quando há mais de um. */
export function unpackMesh({ vertices, indices, color, uv, skin, slots, data }, unit = 1e-4) {
  const bytes = inflate(data);
  let cursor = indices * 2;
  const take = (size) => {
    const values = stream(bytes, cursor, vertices * size, size);
    cursor += vertices * size * 2;
    return values;
  };
  const geometry = new T.BufferGeometry();
  const set = (key, array, size, normalized = false) =>
    geometry.setAttribute(key, new T.BufferAttribute(array, size, normalized));

  // Os índices contam para trás a partir do próximo vértice inédito da peça.
  const index = new Uint16Array(indices);
  let base = 0, start = 0;
  for (const [slot, pieces] of slots) {
    const from = start;
    for (const [points, count] of pieces) {
      let fresh = 0;
      for (const end = start + count; start < end; start++) {
        const v = fresh - (bytes[start] | (bytes[start + indices] << 8));
        index[start] = base + v;
        if (v === fresh) fresh++;
      }
      base += points;
    }
    if (slots.length > 1) geometry.addGroup(from, start - from, slot);
  }
  geometry.setIndex(new T.BufferAttribute(index, 1));
  set("position", Float32Array.from(take(3), (v) => v * unit), 3);
  set("normal", Int8Array.from(take(3)), 3, true);
  // As cores vêm em raiz quadrada para preservar os tons escuros.
  if (color) set("color", Float32Array.from(take(3), (v) => (v / 255) ** 2), 3);
  if (uv) set("uv", Uint16Array.from(take(2), (v) => Math.round(v * 65535 / 4095)), 2, true);
  if (skin) {
    set("skinIndex", Uint8Array.from(take(4)), 4);
    set("skinWeight", Uint8Array.from(take(4)), 4, true);
  }
  if (cursor !== bytes.length || base !== vertices) throw new Error("Malha inválida");
  return geometry;
}

export const figureMesh = (name, unit) => unpackMesh(packed[name], unit);

/** Alvo de deformação que abre a boca do atendente, já virado para -Z. */
export function openMouth(geometry) {
  const { position: p } = geometry.attributes;
  const open = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), front = -p.getZ(i);
    // A mesma curva do sorriso esculpido em art/props.py.
    const below = -.071 + 7.5 * x * x - y;
    if (below <= -.001 || y > -.02 || front < -.02) continue;
    // O queixo desce inteiro; os cantos da boca e a nuca quase não se mexem.
    const side = 1 - Math.min(1, Math.abs(x) / .062) ** 2;
    const drop = Math.min(1, (below + .001) / .004) * side * Math.min(1, (front + .02) / .05);
    open[i * 3 + 1] = -.046 * drop;
    open[i * 3 + 2] = .012 * drop;
  }
  geometry.morphAttributes.position = [new T.BufferAttribute(open, 3)];
  geometry.morphTargetsRelative = true;
  return geometry;
}

export const slenderRig = packed.slenderRig;
export const slenderHeadAt = packed.slenderHeadAt;

/** Animações do Blender: quaternions por osso e quadro, mais o deslocamento do quadril. */
export function figureClips(name, bones) {
  const clips = {};
  for (const [key, { frames, moving, data }] of Object.entries(packed[name])) {
    const bytes = inflate(data);
    const raw = stream(bytes, 0, bytes.length / 2, 1);
    const turn = new Float32Array(frames * bones * 4);
    let cursor = 0;
    for (let b = 0; b < bones; b++) {
      const steps = moving[b] === "0" ? 1 : frames;
      for (let f = 0; f < frames; f++)
        for (let k = 0; k < 4; k++)
          turn[(f * bones + b) * 4 + k] = raw[cursor + k * steps + (f % steps)] / 8191;
      cursor += steps * 4;
    }
    const shift = Float32Array.from({ length: frames * 3 }, (_, i) =>
      raw[cursor + (i % 3) * frames + Math.floor(i / 3)] * 1e-4);
    clips[key] = { frames, turn, shift };
  }
  return clips;
}

/** Mistura `clip` sobre `out` (4 números por osso e 3 do quadril) com peso `weight`. */
export function blendClip(out, clip, at, weight, bones, loop = true, only = null) {
  if (weight <= 0) return;
  const { frames, turn, shift } = clip;
  const span = loop ? ((at % 1) + 1) % 1 * frames : Math.min(1, Math.max(0, at)) * (frames - 1);
  const a = Math.min(frames - 1, Math.floor(span));
  const b = loop ? (a + 1) % frames : Math.min(frames - 1, a + 1);
  const k = span - a;
  for (let i = 0; i < bones; i++) {
    if (only && !only[i]) continue;
    const p = (a * bones + i) * 4, q = (b * bones + i) * 4, o = i * 4;
    // Quadros vizinhos já saem do Blender no mesmo hemisfério, menos na emenda do laço.
    let same = 0, facing = 0;
    for (let c = 0; c < 4; c++) same += turn[p + c] * turn[q + c];
    const flip = same < 0 ? -k : k;
    for (let c = 0; c < 4; c++) facing += out[o + c] * (turn[p + c] * (1 - k) + turn[q + c] * flip);
    const side = facing < 0 ? -weight : weight;
    let length = 0;
    for (let c = 0; c < 4; c++) {
      const v = out[o + c] * (1 - weight) + (turn[p + c] * (1 - k) + turn[q + c] * flip) * side;
      out[o + c] = v;
      length += v * v;
    }
    length = 1 / Math.sqrt(length || 1);
    for (let c = 0; c < 4; c++) out[o + c] *= length;
  }
  if (only) return;
  const o = bones * 4;
  for (let c = 0; c < 3; c++) {
    const v = shift[a * 3 + c] * (1 - k) + shift[b * 3 + c] * k;
    out[o + c] = out[o + c] * (1 - weight) + v * weight;
  }
}

const parts = new Map();
/** Peças de cenário separadas por material, prontas para os lotes estáticos. */
export function figureParts(name) {
  if (parts.has(name)) return parts.get(name);
  const whole = figureMesh(name);
  const { position, normal, uv } = whole.attributes;
  const out = [];
  for (const { start, count, materialIndex: slot } of whole.groups) {
    const index = whole.index.array.subarray(start, start + count);
    // O exportador ordena as peças por material: cada um ocupa uma faixa contínua.
    let first = Infinity, last = 0;
    for (const i of index) {
      if (i < first) first = i;
      if (i > last) last = i;
    }
    const geometry = new T.BufferGeometry();
    const copy = (key, source, size, scale) =>
      geometry.setAttribute(key, new T.BufferAttribute(
        Float32Array.from(source.array.subarray(first * size, (last + 1) * size), (v) => v * scale), size));
    copy("position", position, 3, 1);
    copy("normal", normal, 3, 1 / 127);
    copy("uv", uv, 2, 1 / 65535);
    geometry.setIndex(new T.BufferAttribute(Uint16Array.from(index, (i) => i - first), 1));
    out.push({ slot, geometry });
  }
  whole.dispose();
  parts.set(name, out);
  return out;
}

/** Caixa com cantos macios. Usa os mesmos 24 vértices de uma caixa comum: as faixas
    das arestas ligam faces vizinhas e a normal interpolada arredonda a quina. */
export function softBox(w, h, d, radius) {
  const geo = new T.BoxGeometry(w, h, d);
  const { position, normal } = geo.attributes;
  const half = [w / 2, h / 2, d / 2], corners = new Map();
  for (let i = 0; i < 24; i++) {
    const p = [position.getX(i), position.getY(i), position.getZ(i)];
    const n = [normal.getX(i), normal.getY(i), normal.getZ(i)];
    const key = p.map((v) => (v > 0 ? 1 : 0)).join("");
    const axis = n.findIndex((v) => Math.abs(v) > .5);
    if (!corners.has(key)) corners.set(key, []);
    corners.get(key)[axis] = i;
    position.setXYZ(i, ...p.map((v, k) => (k === axis ? v : Math.sign(v) * (half[k] - radius))));
  }
  const index = [...geo.index.array];
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  function face(i, j, k) {
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, j).sub(a);
    c.fromBufferAttribute(position, k).sub(a);
    // A peça é convexa e centrada na origem: a normal aponta para longe dela.
    if (b.cross(c).dot(a) > 0) index.push(i, j, k);
    else index.push(i, k, j);
  }
  for (const [key, own] of corners) {
    face(...own);
    for (let axis = 0; axis < 3; axis++) {
      if (key[axis] === "1") continue;
      const other = corners.get(key.slice(0, axis) + "1" + key.slice(axis + 1));
      const [u, v] = [0, 1, 2].filter((k) => k !== axis);
      face(own[u], own[v], other[u]);
      face(own[v], other[v], other[u]);
    }
  }
  geo.setIndex(index);
  return geo;
}
