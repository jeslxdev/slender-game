import * as T from "three";
import { unzlibSync } from "three/addons/libs/fflate.module.js";
import packed from "./sceneryData.js";

// art/scenery.py packs millimetre coordinates and one sRGB colour per face.
// Expand only the active map's meshes. Independent corners keep flat normals.
export function decodeScenery(name) {
  const bytes = unzlibSync(Uint8Array.from(atob(packed[name]), c => c.charCodeAt(0)));
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const vertices = view.getUint16(0, true), triangles = view.getUint16(2, true);
  let cursor = 5;
  const palette = Array.from({length:bytes[4]}, () => {
    const code = (bytes[cursor++] << 16) | (bytes[cursor++] << 8) | bytes[cursor++];
    const color = new T.Color(code);
    // Boost only the enamel sign's lit tubes, trims and individual bulbs.
    // The common power and fog uniforms still apply, without another light.
    if (name === "letreiro") {
      if (code === 0xffcf7a || code === 0xffa442) color.multiplyScalar(5.8);
      if (code === 0xebe1bd) color.multiplyScalar(2);
    }
    return color;
  });
  const base = cursor;
  cursor += vertices*6;
  if (cursor + triangles*7 !== bytes.length) throw new Error("Malha inválida: " + name);
  const pos = new Float32Array(triangles*9), rgb = new Float32Array(pos.length);
  const uv = new Float32Array(triangles*6);
  for (let face=0; face<triangles; face++, cursor+=7) {
    const color = palette[bytes[cursor+6]];
    for (let corner=0; corner<3; corner++) {
      const index = view.getUint16(cursor+corner*2,true);
      if (index >= vertices) throw new Error("Índice inválido: " + name);
      const k = face*3+corner;
      for (let axis=0; axis<3; axis++)
        pos[k*3+axis] = view.getInt16(base+6*index+axis*2,true)*.001;
      color.toArray(rgb,k*3);
      uv[2*k] = pos[k*3]*.52 + pos[k*3+2]*.39;
      uv[2*k+1] = pos[k*3+1]*.72 + pos[k*3+2]*.19;
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position",new T.BufferAttribute(pos,3));
  geo.setAttribute("color",new T.BufferAttribute(rgb,3));
  geo.setAttribute("uv",new T.BufferAttribute(uv,2));
  geo.computeVertexNormals();
  return geo;
}

export function installScenery(push, items, wear) {
  const meshes = new Map();
  const material = new T.MeshBasicMaterial({
    vertexColors:true, map:items[0]?.model === "tronco" ? wear.wood : wear.steel,
  });
  for (const {model,x,y,z,yaw,scale} of items) {
    if (!meshes.has(model)) meshes.set(model,decodeScenery(model));
    const part = meshes.get(model).clone();
    part.scale(scale,scale,scale).rotateY(yaw).translate(x,y,z);
    push(part,material);
  }
  for (const mesh of meshes.values()) mesh.dispose();
}
