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
    capture(duration) {
      if (!ctx || !enabled) return;
      const start = ctx.currentTime;
      tone(91, 0.65, 0.24, "sawtooth");
      const noise = ctx.createBuffer(
        1,
        Math.ceil(ctx.sampleRate * duration),
        ctx.sampleRate,
      );
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++)
        samples[i] = Math.random() * 2 - 1;
      const source = ctx.createBufferSource();
      source.buffer = noise;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(740, start);
      filter.frequency.exponentialRampToValueAtTime(
        2500,
        start + duration * 0.75,
      );
      filter.Q.value = 0.65;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.015, start);
      gain.gain.linearRampToValueAtTime(0.12, start + 0.12);
      gain.gain.linearRampToValueAtTime(0.32, start + duration * 0.75);
      gain.gain.setValueAtTime(0.32, start + duration - 0.025);
      gain.gain.linearRampToValueAtTime(0, start + duration);
      source.connect(filter).connect(gain).connect(master);
      source.start(start);
      master.gain.setTargetAtTime(0, start + duration, 0.008);
    },
    set(value) {
      enabled = value;
    },
  };
}
