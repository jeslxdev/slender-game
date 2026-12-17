import test from "node:test";
import assert from "node:assert/strict";
import { exitDetails, wallSpace } from "../src/architecture.js";
import { TILE, HEIGHT } from "../src/level.js";
import { thicket } from "../src/themes.js";
import { rng } from "../src/maps.js";

for (const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]) {
  test("Abrigos ocupam a célula atrás da porta, orientação " + yaw, () => {
    const door = { x: 32, z: 16, yaw };
    const boxes = [];
    const add = {
      tilt(w,h,d,x,y,z) { boxes.push({w,h,d,x,y,z}); },
      triangle() {}, limb() {}, card() {},
    };
    const { point } = wallSpace(add,door);
    const [cx,,cz] = point(0,0,-TILE/2);
    const [rx,,rz] = point(0,0,-TILE);
    const near = (a,b) => Math.abs(a-b) < .001;
    for (const kind of ["forest","snow"]) {
      boxes.length = 0;
      exitDetails(add,door,{},kind,TILE,HEIGHT);
      assert.ok(boxes.some(b => near(b.x,cx) && near(b.z,cz) && b.h>2.5 &&
        b.w > TILE-.2 && b.d > TILE-.2), "volume da construção");
      assert.ok(boxes.some(b => near(b.x,rx) && near(b.z,rz) && b.w>=TILE), "parede traseira");
      for (const b of boxes) {
        const along = (b.x-door.x)*Math.sin(yaw) + (b.z-door.z)*Math.cos(yaw);
        if (b.y>0.18 && b.y<2.3) assert.ok(along+b.d/2 < .2, "acesso livre");
      }
    }
  });
}

test("Pinheiros reservados não cobrem a fachada nem as páginas", () => {
  for (const style of ["mixed","snow"]) {
    const add = {
      center: () => 0,
      limb() {},
      card(w,h,x,y,z) {
        if (y-h/2 < 2.5) assert.ok(Math.max(Math.abs(x),Math.abs(z))+w/2 <= TILE/2);
      },
    };
    thicket(add,0,0,rng(77),{},style,[[1,0]],true);
  }
});
