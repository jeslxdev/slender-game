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
  const blades = new Set(), cups = new Set();
  const palette = Array.from({length:bytes[4]}, (_,slot) => {
    const code = (bytes[cursor++] << 16) | (bytes[cursor++] << 8) | bytes[cursor++];
    const color = new T.Color(code);
    if (name==="exaustor" && (code===0x88948b || code===0x755748)) blades.add(slot);
    if (name==="estacao" && (code===0x41484a || code===0xc59454)) cups.add(slot);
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
  const motion = new Float32Array(triangles*12);
  const uv = new Float32Array(triangles*6);
  for (let face=0; face<triangles; face++, cursor+=7) {
    const slot = bytes[cursor+6], color = palette[slot];
    for (let corner=0; corner<3; corner++) {
      const index = view.getUint16(cursor+corner*2,true);
      if (index >= vertices) throw new Error("Índice inválido: " + name);
      const k = face*3+corner;
      for (let axis=0; axis<3; axis++)
        pos[k*3+axis] = view.getInt16(base+6*index+axis*2,true)*.001;
      // Whole triangles turn together. Only the anemometer arms and cups
      // occupy this band above the last porcelain insulator.
      if (blades.has(slot)) motion[4*k+3] = 1;
      else if (cups.has(slot) && pos[k*3+1] >= 7.899 && pos[k*3+1] <= 8.181)
        motion[4*k+3] = -1;
      color.toArray(rgb,k*3);
      uv[2*k] = pos[k*3]*.52 + pos[k*3+2]*.39;
      uv[2*k+1] = pos[k*3+1]*.72 + pos[k*3+2]*.19;
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position",new T.BufferAttribute(pos,3));
  geo.setAttribute("color",new T.BufferAttribute(rgb,3));
  geo.setAttribute("uv",new T.BufferAttribute(uv,2));
  geo.setAttribute("rotor",new T.BufferAttribute(motion,4));
  geo.computeVertexNormals();
  return geo;
}

export function installScenery(push, items, wear) {
  const meshes = new Map();
  const material = new T.MeshBasicMaterial({vertexColors:true,map:wear.steel});
  const timber = new T.MeshBasicMaterial({vertexColors:true,map:wear.wood});
  for (const {model,x,y,z,yaw,scale} of items) {
    if (!meshes.has(model)) meshes.set(model,decodeScenery(model));
    const part = meshes.get(model).clone();
    part.scale(scale,scale,scale).rotateY(yaw).translate(x,y,z);
    const rotor = part.attributes.rotor;
    if (model==="exaustor" || model==="estacao") {
      for (let i=0;i<rotor.count;i++) {
        const flag = rotor.getW(i);
        if (flag) rotor.setXYZW(i,x,y+1.77*scale,z,flag<0 ? -1 : yaw+5);
      }
    }
    push(part,model==="galho" || model==="tronco" ? timber : material);
  }
  for (const mesh of meshes.values()) mesh.dispose();
  return material;
}

// World-space vertices are batched by sector. Rotate around each local hub
// in the shader so the flashlight follows the moving face normals.
export function motors(material) {
  const phase = {value:0}, previous = material.onBeforeCompile;
  const cacheKey = material.customProgramCacheKey();
  material.customProgramCacheKey = () => cacheKey+":rotors";
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material,shader,renderer);
    shader.uniforms.motorTime = phase;
    shader.vertexShader = `
      attribute vec4 rotor;
      uniform float motorTime;
      vec3 spinPart(vec3 v, vec3 axis, float a) {
        return v*cos(a)+cross(axis,v)*sin(a)+axis*dot(axis,v)*(1.-cos(a));
      }
    ` + shader.vertexShader.replace("#include <project_vertex>",`
      if (rotor.w != 0.) {
        float yaw = rotor.w-5.;
        vec3 shaft = rotor.w < 0. ? vec3(0.,1.,0.) : vec3(sin(yaw),0.,cos(yaw));
        float angle = motorTime + .22*rotor.x + .13*rotor.z;
        transformed = rotor.xyz + spinPart(transformed-rotor.xyz,shaft,angle);
        propPos = transformed;
        propNormal = spinPart(normal,shaft,angle);
      }
      #include <project_vertex>
    `);
  };
  let rpm = 0;
  return (dt, wind, power, reduce) => {
    if (reduce) return;
    rpm += ((wind ? 3.2+Math.sin(phase.value*.25) : power ? 4.1 : 0)-rpm)*(1-Math.exp(-dt*2));
    phase.value += rpm*dt;
  };
}
