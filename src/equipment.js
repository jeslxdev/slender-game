import * as T from "three";
import packed from "./equipment-data.js";
import { unpackMesh } from "./figures.js";

export function equipment(kind) {
  const mesh = new T.Mesh(unpackMesh(packed[kind], 1e-5), new T.MeshPhongMaterial({
    vertexColors:true, specular:0x373a40, shininess:35,
  }));
  mesh.name=kind;
  return mesh;
}
