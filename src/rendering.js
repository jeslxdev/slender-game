import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Keep rarely used materials in a single draw. Split dense batches spatially
// so the camera can reject whole sectors behind it or beyond the fog.
export function addScenery(scene, material, parts, multiDraw, reflect = false) {
  const sectorSize = multiDraw ? 10.8 : 21.6;
  const sectors = new Map();
  let vertices = 0;
  for (const part of parts) vertices += part.attributes.position.count;
  for (const part of parts) {
    let key = 0;
    if (vertices > 3600) {
      const pos = part.attributes.position;
      key =
        Math.floor(pos.getX(0) / sectorSize) +
        "," +
        Math.floor(pos.getZ(0) / sectorSize);
    }
    if (!sectors.has(key)) sectors.set(key, []);
    // Icosahedra arrive without indices, unlike the boxes and foliage.
    if (!part.index)
      part.setIndex(
        Array.from({ length: part.attributes.position.count }, (_, i) => i),
      );
    sectors.get(key).push(part);
  }
  // Multi-draw can submit all visible sectors of a material at once.
  // With no extension, avoid the cost of a matrix texture and use larger cells.
  let batch;
  if (multiDraw && sectors.size > 1 && !material.transparent) {
    const indices = parts.reduce((sum, part) => sum + part.index.count, 0);
    batch = new T.BatchedMesh(sectors.size, vertices, indices, material);
    batch.sortObjects = false;
    if (reflect) batch.layers.enable(1);
    scene.add(batch);
  }
  for (const group of sectors.values()) {
    const geometry = mergeGeometries(group);
    geometry.computeBoundingSphere();
    // Allow for vertex displacement in the tree wind shader.
    geometry.boundingSphere.radius += 1.2;
    if (batch) {
      batch.addInstance(batch.addGeometry(geometry));
      geometry.dispose();
      continue;
    }
    const mesh = new T.Mesh(geometry, material);
    mesh.matrixAutoUpdate = false;
    if (reflect) mesh.layers.enable(1);
    scene.add(mesh);
  }
  for (const part of parts) part.dispose();
  parts.length = 0;
}

export function pixelRatio(width, height, dpr, scale) {
  const native = Math.min(dpr, 1.5, Math.sqrt(2073600 / (width * height)));
  return native * scale;
}

// Only adjust after sustained load. Ignore tab switches and wait longer
// before increasing resolution to avoid oscillating near a threshold.
export function adaptiveScale() {
  let elapsed = 0,
    frames = 0,
    stable = 0,
    quality = 10;
  return function sample(ms) {
    if (ms <= 0 || ms > 250) {
      elapsed = frames = stable = 0;
      return quality / 10;
    }
    elapsed += ms;
    frames++;
    if (elapsed >= 1600) {
      const mean = elapsed / frames;
      stable = mean < 18.5 ? stable + 1 : 0;
      if (mean > 25) quality = Math.max(7, quality - 1);
      else if (stable >= 3) {
        quality = Math.min(10, quality + 1);
        stable = 0;
      }
      elapsed = frames = 0;
    }
    return quality / 10;
  };
}
