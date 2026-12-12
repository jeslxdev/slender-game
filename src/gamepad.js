// Layout padrão da Gamepad API. A zona morta radial preserva diagonais.
export function stick(x = 0, y = 0, curve = 1) {
  const radius = Math.hypot(x, y);
  if (radius <= 0.17) return [0, 0];
  const scale = ((Math.min(1, radius) - 0.17) / 0.83) ** curve / radius;
  return [x * scale, y * scale];
}

export function controller() {
  let previous = [], index = null;
  const state = { active: false, x: 0, y: 0, yaw: 0, pitch: 0, run: false };
  function poll(pads, blocked = false) {
    const devices = Array.from(pads).filter(p => p?.connected && p.mapping === "standard");
    const pad = devices.find(p => p.index === index) ?? devices[0];
    const lost = index !== null && index !== pad?.index;
    if (lost) {
      previous = [];
      state.active = false;
    }
    index = pad?.index ?? null;
    const buttons = pad?.buttons.map(b => b.pressed) ?? [];
    const hit = buttons.map((pressed, i) => pressed && !previous[i] && !blocked);
    previous = buttons;
    const axes = blocked ? [] : pad?.axes ?? [];
    [state.x, state.y] = stick(axes[0], axes[1]);
    [state.yaw, state.pitch] = stick(axes[2], axes[3], 1.65);
    state.run = !blocked && !!(buttons[4] || buttons[10] || buttons[7]);
    if (hit.some(Boolean) || state.x || state.y || state.yaw || state.pitch) state.active = true;
    return { hit, lost };
  }
  return { state, poll };
}
