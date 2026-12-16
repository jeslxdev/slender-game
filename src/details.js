import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Small rigid assemblies share one material and draw. Coordinates are local
// so the whole assembly can follow its parent, including collectible items.
export function assembly() {
  const pieces = [];
  function piece(geo, color, x, y, z, rx = 0, rz = 0) {
    geo.rotateX(rx).rotateZ(rz).translate(x, y, z);
    const tint = new T.Color(color);
    const colors = new T.BufferAttribute(
      new Uint8Array(geo.attributes.position.count * 3),
      3,
      true,
    );
    for (let i = 0; i < colors.count; i++)
      colors.setXYZ(i, tint.r, tint.g, tint.b);
    geo.setAttribute("color", colors);
    pieces.push(geo);
  }
  function box(w, h, d, ...args) {
    piece(new T.BoxGeometry(w, h, d), ...args);
  }
  function finish() {
    const mesh = new T.Mesh(
      mergeGeometries(pieces),
      new T.MeshLambertMaterial({ vertexColors: true }),
    );
    pieces.forEach((geo) => geo.dispose());
    return mesh;
  }
  return { box, piece, finish };
}

const iron = 0x454745,
  edge = 0x989582,
  black = 0x181b1c;
export function serviceDoor() {
  const { box, finish } = assembly();
  const enamel = 0x686b5b;
  box(1.21, 2.4, 0.055, black, 0, 1.2, 0);
  box(1.04, 2.29, 0.048, enamel, 0, 1.15, 0.03);
  for (const s of [-1, 1]) {
    box(0.076, 2.4, 0.136, iron, s * 0.568, 1.2, 0.03);
    box(0.012, 2.4, 0.012, edge, s * 0.54, 1.2, 0.1);
    box(0.04, 0.4, 0.07, iron, 0.39 * s, 1.04, 0.089);
    box(0.026, 0.13, 0.12, iron, 0.4 * s, 1.04, 0.145);
  }
  box(1.21, 0.085, 0.136, iron, 0, 2.36, 0.03);
  box(0.88, 0.084, 0.056, edge, 0, 1.04, 0.21);
  box(0.62, 0.065, 0.06, 0xab4424, 0, 1.04, 0.214);
  box(0.98, 0.25, 0.016, iron, 0, 0.163, 0.06);
  box(0.37, 0.47, 0.04, edge, 0, 1.74, 0.067);
  box(0.324, 0.426, 0.045, black, 0, 1.74, 0.069);
  for (let i = -2; i <= 2; i++)
    box(0.324, 0.012, 0.015, iron, 0, 1.74 + i * 0.075, 0.096);
  for (const y of [0.34, 1.16, 2.08])
    box(0.05, 0.14, 0.063, edge, -0.51, y, 0.084);
  return finish();
}

export function breakerTrim() {
  const { box, piece, finish } = assembly();
  box(0.53, 0.74, 0.024, iron, 0, 0, 0.071);
  box(0.22, 0.36, 0.025, black, 0, 0.046, 0.094);
  for (const x of [-0.27, 0.27])
    for (const y of [-0.39, 0.39])
      piece(
        new T.CylinderGeometry(0.014, 0.014, 0.012, 6),
        edge,
        x,
        y,
        0.074,
        Math.PI / 2,
      );
  for (let i = 0; i < 5; i++)
    box(0.088, 0.012, 0.018, black, -0.18, 0.07 - i * 0.037, 0.09);
  for (const x of [-0.18, 0.18])
    piece(
      new T.CylinderGeometry(0.023, 0.023, 0.43, 8),
      black,
      x,
      0.63,
      -0.018,
    );
  return finish();
}

export function batteryPack() {
  const { box, piece, finish } = assembly();
  for (const x of [-0.043, 0.043]) {
    for (const [y, h, r, color] of [
      [0.082, 0.16, 0.039, black],
      [0.145, 0.05, 0.04, 0xc4843f],
      [0.116, 0.008, 0.04, edge],
      [0.174, 0.009, 0.016, edge],
      [0.012, 0.015, 0.04, iron],
    ]) {
      piece(new T.CylinderGeometry(r, r, h, 10), color, x, y, 0);
    }
    for (const z of [-0.039, 0.039]) {
      box(0.027, 0.006, 0.004, 0xeee3c4, x, 0.145, z);
      box(0.006, 0.027, 0.004, 0xeee3c4, x, 0.145, z);
    }
  }
  return finish();
}

export function curledPage(index) {
  const paper = new T.PlaneGeometry(0.42, 0.56, 8, 8);
  const pos = paper.attributes.position,
    uv = paper.attributes.uv;
  const colors = [];
  for (let i = 0; i < pos.count; i++) {
    const x = uv.getX(i),
      y = uv.getY(i);
    const curl = ((index % 2 ? 1 - x : x) * (1 - y)) ** 4;
    const fold = Math.abs(x - 0.5);
    pos.setZ(i, 0.002 + 0.018 * fold + 0.058 * curl);
    pos.setY(i, pos.getY(i) + 0.021 * curl);
    const value = 0.98 - 0.4 * curl - 0.14 * (x < 0.5) - 0.13 * (y === 0.5);
    colors.push(value, value, value);
  }
  paper.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  paper.computeVertexNormals();
  return paper;
}
