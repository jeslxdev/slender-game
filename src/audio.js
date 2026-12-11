function makeBreath(ctx) {
  const rate = 24000;
  const buffer = ctx.createBuffer(1, Math.round(2.15 * rate), rate);
  const samples = buffer.getChannelData(0);
  let low = 0,
    high = 0,
    voicePhase = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate;
    // A short, brighter intake followed by a longer, slightly voiced exhale.
    const inhale = t < 0.75;
    const phase = inhale ? t / 0.63 : (t - 0.75) / 1.12;
    if (phase <= 0 || phase >= 1) continue;
    const white = Math.random() * 2 - 1;
    low += 0.052 * (white - low);
    high += (inhale ? 0.68 : 0.25) * (white - high);
    voicePhase += (2 * Math.PI * (112 - 27 * phase)) / rate;
    const throat = inhale
      ? 0
      : 0.1 * Math.sin(voicePhase) + 0.035 * Math.sin(voicePhase * 2);
    const envelope = Math.pow(Math.sin(Math.PI * phase), inhale ? 1.25 : 0.85);
    samples[i] = envelope * ((high - low) * (inhale ? 0.88 : 1.35) + throat);
  }
  return buffer;
}

export function soundSystem() {
  let ctx,
    master,
    enabled = true;
  let breathBuffer,
    breath,
    breathGain,
    lastEffort = 0;

  function stopBreath() {
    if (!breath) return;
    const now = ctx.currentTime;
    breathGain.gain.cancelScheduledValues(now);
    breathGain.gain.setTargetAtTime(0, now, 0.018);
    breath.stop(now + 0.09);
    breath = null;
    lastEffort = 0;
  }

  function breathe(effort) {
    if (!ctx || !enabled || effort <= 0) {
      stopBreath();
      return;
    }
    if (!breath) {
      breathBuffer ??= makeBreath(ctx);
      const source = ctx.createBufferSource(),
        gain = ctx.createGain();
      source.buffer = breathBuffer;
      source.loop = true;
      gain.gain.value = 0;
      source.connect(gain).connect(master);
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
      };
      source.start();
      breath = source;
      breathGain = gain;
    }
    // Avoid scheduling the same automation on every rendered frame.
    if (Math.abs(lastEffort - effort) < 0.01) return;
    lastEffort = effort;
    breathGain.gain.setTargetAtTime(0.94 * effort, ctx.currentTime, 0.13);
    breath.playbackRate.setTargetAtTime(
      0.82 + 0.78 * effort,
      ctx.currentTime,
      0.18,
    );
  }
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
    if (!active) stopBreath();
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
    breathe,
    capture(duration) {
      stopBreath();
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
      if (!value) stopBreath();
    },
  };
}
