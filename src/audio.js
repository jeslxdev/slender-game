export function soundSystem() {
  let ctx,
    master,
    enabled = true;
  function wake() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      for (const hz of [54.8, 110.1]) {
        const oscillator = ctx.createOscillator(),
          gain = ctx.createGain();
        oscillator.type = "sine";
        oscillator.frequency.value = hz;
        gain.gain.value = hz < 100 ? 0.1 : 0.024;
        oscillator.connect(gain).connect(master);
        oscillator.start();
      }
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
  }
  function level(active) {
    if (ctx)
      master.gain.setTargetAtTime(
        active && enabled ? 0.42 : 0,
        ctx.currentTime,
        0.12,
      );
  }
  function tone(hz, duration, volume, type = "sine") {
    if (!ctx || !enabled) return;
    const o = ctx.createOscillator(),
      g = ctx.createGain();
    o.type = type;
    o.frequency.value = hz;
    g.gain.setValueAtTime(volume, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    o.connect(g).connect(master);
    o.start();
    o.stop(ctx.currentTime + duration);
  }
  return {
    wake,
    level,
    tone,
    set(value) {
      enabled = value;
    },
  };
}
