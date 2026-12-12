import test from "node:test";
import assert from "node:assert/strict";
import { controller, stick } from "../src/gamepad.js";

function xbox() {
  return {
    connected: true, mapping: "standard", index: 1,
    axes: [0, -1, 0.5, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false })),
  };
}

test("Zona morta, diagonais normalizadas e controle fino da câmera", () => {
  assert.deepEqual(stick(0.08, -0.1), [0, 0]);
  assert.ok(Math.abs(Math.hypot(...stick(1, 1)) - 1) < 1e-6);
  assert.ok(stick(0.5, 0, 1.65)[0] < stick(0.5, 0)[0]);
});

test("Ações únicas, corrida contínua e desconexão sem movimento residual", () => {
  const { state, poll } = controller(), pad = xbox();
  pad.buttons[0].pressed = pad.buttons[7].pressed = true;
  assert.ok(poll([null, pad]).hit[0]);
  assert.equal(poll([null, pad]).hit[0], false);
  assert.equal(state.y, -1);
  assert.ok(state.yaw > 0 && state.run);
  assert.ok(poll([]).lost);
  assert.equal(state.run, false);
  assert.equal(state.y, 0);
  assert.equal(state.yaw, 0);
  assert.equal(poll([]).lost, false);
});

test("Apertar Menu em outra aba não pausa ao voltar", () => {
  const { state, poll } = controller(), pad = xbox();
  pad.buttons[9].pressed = true;
  assert.equal(poll([pad], true).hit[9], false);
  assert.equal(state.y, 0);
  assert.equal(poll([pad]).hit[9], false);
  pad.buttons[9].pressed = false;
  poll([pad]);
  pad.buttons[9].pressed = true;
  assert.ok(poll([pad]).hit[9]);
});
