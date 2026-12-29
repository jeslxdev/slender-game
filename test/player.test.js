import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import { BREATH_LOOP, chestLift } from "../src/breathing.js";
import { createPlayer } from "../src/player.js";
import { createPhysics } from "../src/physics.js";

test("o peito sobe e desce a cada ciclo, inclusive na emenda do áudio", () => {
  const rest = chestLift(Math.PI / 2, 0, 0);
  assert.ok(rest > 0 && rest < 0.012);
  const valley = chestLift(0, 0, 1),
    peak = chestLift(0, 1.3 * 0.45, 1);
  assert.ok(peak - valley > 0.03);
  assert.equal(chestLift(0, BREATH_LOOP, 1), valley);
  assert.ok(Math.abs(chestLift(0, BREATH_LOOP - 0.001, 1) - valley) < 0.0001);
});

test("o isqueiro vai ao bolso, libera a mão e pode inverter o movimento", () => {
  const avatar = createPlayer();
  const hand = avatar.root.getObjectByName("relaxed-hand");
  const physics = createPhysics();
  function pose(light, dt, reduced = false) {
    avatar.pose({
      x:5.4, y:0, z:5.4, yaw:0, pitch:-1.42, phase:0, gait:0,
      velocityX:0, velocityZ:0, lift:0, aspect:1.6,
      light, dt, reduced, physics,
    });
  }
  pose(true, 0);
  assert.equal(hand.visible, false);
  pose(false, .13);
  const lid=avatar.root.getObjectByName("lid");
  const partial = lid.rotation.z;
  assert.ok(partial > 0 && partial < 2.48);
  assert.equal(avatar.flamePower, 0);
  assert.equal(avatar.wick.visible, false);
  pose(false, 0);
  assert.equal(lid.rotation.z, partial);
  pose(true, .13);
  assert.ok(avatar.flamePower > 0);
  assert.equal(avatar.wick.visible, true);
  pose(false, .53);
  assert.equal(avatar.wick.parent.visible, false);
  assert.equal(hand.visible, true);
  assert.ok(hand.position.y < 1);
  pose(true, .1);
  assert.equal(avatar.flamePower, 0);
  pose(true, .43);
  assert.equal(avatar.wick.parent.visible, true);
  assert.equal(hand.visible, false);
  pose(false, 0, true);
  assert.equal(hand.visible, true);
  assert.equal(avatar.flamePower, 0);
});

test("o pavio acompanha a respiração e o braço recua antes da parede", () => {
  const avatar = createPlayer();
  const state = {
    x: 5.4,
    y: 0,
    z: 5.4,
    yaw: 0,
    pitch: 0,
    phase: 0,
    gait: 0,
    velocityX: 0,
    velocityZ: 0,
    lift: 0,
    aspect: 1.6,
    light: true,
    reduced: false,
    physics: createPhysics(),
  };
  function wick(overrides) {
    avatar.pose({ ...state, ...overrides });
    return avatar.wick.getWorldPosition(new Vector3());
  }
  const inhaled = wick({ lift: 0.016 }),
    exhaled = wick({ lift: -0.016 });
  assert.ok(inhaled.y > exhaled.y + 0.015);
  const near = wick({ z: 3.87 });
  assert.ok(near.z > 3.65 && near.z < 3.87);
  assert.ok(wick({ pitch: -1.42 }).z < state.z - 0.12);
});
