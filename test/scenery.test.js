import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { decodeScenery } from "../src/scenery.js";

const { maps, tile, height } = JSON.parse(execFileSync(process.execPath,["art/layout.mjs"]));
const models = new Map();
for (const level of maps) {
  test("Blender | " + level.title, () => {
    assert.ok(level.items.length);
    let triangles = 0;
    for (const item of level.items) {
      const {model, x, y, z, yaw, scale} = item;
      if (!models.has(model)) models.set(model,decodeScenery(model));
      const mesh = models.get(model);
      const {position,normal,color,uv} = mesh.attributes;
      triangles += position.count/3;
      for (const attr of [position,normal,color,uv]) {
        assert.equal(attr.count,position.count);
        assert.ok(attr.array.every(Number.isFinite));
      }
      if (model === "letreiro") {
        mesh.computeBoundingBox();
        assert.ok(mesh.boundingBox.min.y + y >= 5.54);
      } else {
        const wild = model === "tronco" || model === "estacao";
        const dx = Math.round(Math.sin(yaw)), dz = Math.round(Math.cos(yaw));
        const tx = Math.floor((x-dx*.1)/tile), tz = Math.floor((z-dz*.1)/tile);
        assert.equal(level.plan[tz][tx],"#");
        assert.equal(level.plan[tz+dz][tx+dx],".");
        assert.ok(![...level.pages,level.exit].some(([px,pz]) => px===tx+dx && pz===tz+dz));
        for (let i=0; i<position.count; i++) {
          assert.ok(Math.abs(position.getX(i))*scale <= tile/2);
          assert.ok(Math.abs(position.getZ(i))*scale <= (wild ? tile/2 : .26));
          if (!wild) assert.ok(position.getY(i) <= height);
        }
      }
    }
    assert.ok(triangles <= 45000);
    console.log(level.id, level.items.length, "conjuntos,", triangles, "triângulos");
  });
}
