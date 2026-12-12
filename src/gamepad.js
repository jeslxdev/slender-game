// Layout padrão da Gamepad API. A zona morta radial preserva diagonais.
export function stick(x = 0, y = 0, curve = 1) {
  const radius = Math.hypot(x, y);
  if (radius <= 0.17) return [0, 0];
  const scale = ((Math.min(1, radius) - 0.17) / 0.83) ** curve / radius;
  return [x * scale, y * scale];
}

// Controle Xbox por Bluetooth (HID) costuma chegar sem o layout "standard":
// A B X Y LB RB View Menu LS RS nos botões 0-9, o stick direito nos eixos 3-4
// e o direcional como um "hat" no último eixo. Traduz para o layout padrão.
const HAT = [[1, 0, 0, 0], [1, 0, 0, 1], [0, 0, 0, 1], [0, 1, 0, 1], [0, 1, 0, 0], [0, 1, 1, 0], [0, 0, 1, 0], [1, 0, 1, 0]];
export function normalize(pad) {
  if (pad.mapping === "standard") return { buttons: pad.buttons.map(b => b.pressed), axes: pad.axes };
  const b = pad.buttons.map(x => x.pressed), a = pad.axes;
  const out = Array(17).fill(false);
  [0, 1, 2, 3, 4, 5].forEach(i => (out[i] = !!b[i]));
  out[8] = !!b[6];
  out[9] = !!b[7];
  out[10] = !!b[8];
  out[11] = !!b[9];
  out[16] = !!b[10];
  // Gatilhos como eixos (-1 solto, 1 apertado) quando existem.
  if (a.length >= 6) out[6] = a[2] > 0.3, (out[7] = a[5] > 0.3);
  // Direcional: botões 12-15 se vierem, senão o "hat" do último eixo.
  if (b.length >= 16) [12, 13, 14, 15].forEach(i => (out[i] = !!b[i] || out[i]));
  else if (a.length >= 7 || a.length === 10) {
    const hat = a[a.length - 1];
    if (hat >= -1 && hat <= 1) {
      const step = Math.round((hat + 1) * 3.5);
      const dir = step >= 0 && step < 8 ? HAT[step] : [0, 0, 0, 0];
      [12, 13, 14, 15].forEach((i, k) => (out[i] = !!dir[k]));
    }
  }
  const axes = [a[0] ?? 0, a[1] ?? 0, a.length >= 5 ? a[3] : a[2] ?? 0, a.length >= 5 ? a[4] : a[3] ?? 0];
  return { buttons: out, axes };
}

export function controller() {
  let previous = [], index = null;
  const state = { active: false, x: 0, y: 0, yaw: 0, pitch: 0, run: false };
  function poll(pads, blocked = false) {
    const devices = Array.from(pads).filter(p => p?.connected && p.buttons.length >= 4);
    const pad = devices.find(p => p.index === index) ?? devices[0];
    const lost = index !== null && index !== pad?.index;
    if (lost) {
      previous = [];
      state.active = false;
    }
    index = pad?.index ?? null;
    const read = pad ? normalize(pad) : null;
    const buttons = read?.buttons ?? [];
    const hit = buttons.map((pressed, i) => pressed && !previous[i] && !blocked);
    previous = buttons;
    const axes = blocked ? [] : read?.axes ?? [];
    [state.x, state.y] = stick(axes[0], axes[1]);
    [state.yaw, state.pitch] = stick(axes[2], axes[3], 1.65);
    state.run = !blocked && !!(buttons[4] || buttons[10] || buttons[7]);
    if (hit.some(Boolean) || state.x || state.y || state.yaw || state.pitch) state.active = true;
    return { hit, lost };
  }
  return { state, poll };
}
