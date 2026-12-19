import * as T from "three";
import { respirator, torch } from "./equipment-data.js";

export function equipment(kind) {
  const raw = atob(kind === "respirator" ? respirator : torch);
  const data = Uint8Array.from(raw,c=>c.charCodeAt(0));
  const src = new DataView(data.buffer);
  const count = src.getUint32(0,true);
  const positions = new Float32Array(count*3), colors = new Float32Array(count*3);
  const normals = new Int8Array(count*3);
  const tint = new T.Color();
  for (let i=0;i<count;i++) {
    const start=4+12*i;
    for(let j=0;j<3;j++) {
      positions[i*3+j]=src.getInt16(start+j*2,true)*.00001;
      normals[i*3+j]=src.getInt8(start+6+j);
    }
    tint.setRGB(data[start+9]/255,data[start+10]/255,data[start+11]/255,T.SRGBColorSpace);
    tint.toArray(colors,i*3);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.BufferAttribute(positions,3));
  geo.setAttribute("normal",new T.BufferAttribute(normals,3,true));
  geo.setAttribute("color",new T.BufferAttribute(colors,3));
  geo.setIndex(new T.BufferAttribute(new Uint16Array(data.buffer,4+count*12),1));
  const mesh = new T.Mesh(geo,new T.MeshPhongMaterial({
    vertexColors:true, specular:0x373a40, shininess:35,
  }));
  mesh.name=kind;
  return mesh;
}
