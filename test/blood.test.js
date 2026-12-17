import test from "node:test";
import assert from "node:assert/strict";
import { Scene } from "three";
import { bloodTrails } from "../src/blood.js";
import { rng } from "../src/maps.js";

test("os rastros ficam no piso, em frente a cada suporte, nas quatro orientações", () => {
  const scene = new Scene();
  const anchors = [0, 2, 5, 7];
  const notes = Array.from({ length: 8 }, (_, i) => ({
    position: { x: i * 4, z: 12 },
    rotation: { y: anchors.indexOf(i) * Math.PI / 2 },
  }));
  bloodTrails(scene, notes, "forest", () => null, rng);
  const mesh = scene.getObjectByName("blood-trails");
  const { position, uv } = mesh.geometry.attributes;
  assert.equal(position.count, 16);
  for (const [variant, index] of anchors.entries()) {
    const note = notes[index];
    const sin = Math.sin(note.rotation.y), cos = Math.cos(note.rotation.y);
    for (let i = 4 * variant; i < 4 * (variant + 1); i++) {
      const x = position.getX(i) - note.position.x;
      const z = position.getZ(i) - note.position.z;
      const distance = x * sin + z * cos;
      assert.ok(distance > 0 && distance < 2.4);
      assert.ok(Math.abs(x * cos - z * sin) < .29);
      assert.ok(position.getY(i) > 0 && position.getY(i) < .01);
      assert.ok(uv.getX(i) >= variant / 4 && uv.getX(i) <= (variant + 1) / 4);
    }
  }
});
