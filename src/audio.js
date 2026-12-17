import breathUrl from "./assets/heavy-breathing.mp3";
import { BREATH_LOOP, breathRate } from "./breathing.js";

export function soundSystem() {
  let ctx,
    master,
    enabled = true;
  let breathBuffer,
    loadingBreath = false,
    breath,
    breathGain,
    lastEffort = 0;
  let playbackClock = 0,
    playbackAt = 0,
    playbackRate = 1;
  let noiseBuffer,
    hiss,
    lastThreat = 0;

  async function loadBreath() {
    if (breathBuffer || loadingBreath) return;
    loadingBreath = true;
    try {
      const response = await fetch(breathUrl);
      if (!response.ok) throw new Error("HTTP " + response.status);
      breathBuffer = await ctx.decodeAudioData(await response.arrayBuffer());
    } catch (error) {
      console.warn("Não foi possível carregar a respiração.", error);
    } finally {
      loadingBreath = false;
    }
  }

  function noise() {
    if (!noiseBuffer) {
      noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    return noiseBuffer;
  }

  // Filtered scuff and low impact. Reuse the tape noise buffer at varying offsets.
  const surfaces = {
    office: [520, 0.115, 0.095, 65],
    garage: [1650, 0.09, 0.12, 88],
    snow: [2850, 0.235, 0.18, 53],
    forest: [2040, 0.195, 0.16, 58],
    market: [1190, 0.1, 0.12, 78],
    vinyl: [2350, 0.075, 0.105, 97],
  };
  function step(kind, intensity, pan, pursuer = false) {
    if (!ctx || !enabled || intensity <= 0) return;
    const [hz, length, volume, thud] = surfaces[kind] || surfaces.office;
    const now = ctx.currentTime,
      end = now + length;
    const output = ctx.createStereoPanner
      ? ctx.createStereoPanner()
      : ctx.createGain();
    if (output.pan) output.pan.value = Math.max(-1, Math.min(1, pan));
    output.connect(master);
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter();
    source.buffer = noise();
    filter.type = "bandpass";
    filter.frequency.value =
      hz * (0.9 + 0.2 * Math.random()) * (pursuer ? 0.62 : 1);
    filter.Q.value = 0.65;
    const scuff = ctx.createGain();
    scuff.gain.setValueAtTime(0.0001, now);
    scuff.gain.linearRampToValueAtTime(volume * intensity, now + 0.012);
    scuff.gain.exponentialRampToValueAtTime(0.0001, end);
    source.connect(filter).connect(scuff).connect(output);
    source.start(now, Math.random() * 0.6);
    source.stop(end);
    const hit = ctx.createOscillator(),
      envelope = ctx.createGain();
    hit.type = "triangle";
    hit.frequency.setValueAtTime(thud * (pursuer ? 0.9 : 1.35), now);
    hit.frequency.exponentialRampToValueAtTime(42, end);
    envelope.gain.setValueAtTime(0.11 * intensity, now);
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    hit.connect(envelope).connect(output);
    hit.start(now);
    hit.stop(end);
    hit.onended = () => output.disconnect();
  }

  function startHiss() {
    if (hiss) return hiss;
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain();
    source.buffer = noise();
    source.loop = true;
    filter.type = "bandpass";
    filter.Q.value = 0.65;
    filter.frequency.value = 740;
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(master);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
    source.start();
    hiss = { source, filter, gain };
    return hiss;
  }

  function stopHiss() {
    if (!hiss) return;
    const now = ctx.currentTime;
    hiss.gain.gain.cancelScheduledValues(now);
    hiss.gain.gain.setTargetAtTime(0, now, 0.018);
    hiss.source.stop(now + 0.09);
    hiss = null;
    lastThreat = 0;
  }

  function interference(threat) {
    if (!ctx || !enabled || threat < 0.005) {
      stopHiss();
      return;
    }
    if (hiss && Math.abs(lastThreat - threat) < 0.008) return;
    const { filter, gain } = startHiss();
    lastThreat = threat;
    filter.frequency.setTargetAtTime(
      740 + 1600 * threat,
      ctx.currentTime,
      0.08,
    );
    gain.gain.setTargetAtTime(0.32 * threat, ctx.currentTime, 0.08);
  }

  function stopBreath() {
    if (!breath) return;
    const now = ctx.currentTime;
    breathGain.gain.cancelScheduledValues(now);
    breathGain.gain.setTargetAtTime(0, now, 0.018);
    breath.stop(now + 0.09);
    breath = null;
    lastEffort = 0;
  }

  function breathe(effort, clock) {
    if (!ctx || !enabled || !breathBuffer || effort <= 0) {
      stopBreath();
      return clock;
    }
    if (!breath) {
      const source = ctx.createBufferSource(),
        gain = ctx.createGain();
      source.buffer = breathBuffer;
      source.loop = true;
      source.loopEnd = BREATH_LOOP;
      gain.gain.value = 0;
      source.connect(gain).connect(master);
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
      };
      playbackClock = clock % BREATH_LOOP;
      playbackAt = ctx.currentTime;
      playbackRate = breathRate(effort);
      source.playbackRate.value = playbackRate;
      source.start(playbackAt, playbackClock);
      breath = source;
      breathGain = gain;
    }
    // Avoid scheduling the same automation on every rendered frame.
    const now = ctx.currentTime;
    playbackClock =
      (playbackClock + (now - playbackAt) * playbackRate) % BREATH_LOOP;
    playbackAt = now;
    if (Math.abs(lastEffort - effort) < 0.01) return playbackClock;
    lastEffort = effort;
    breathGain.gain.setTargetAtTime(0.94 * effort, ctx.currentTime, 0.13);
    playbackRate = breathRate(effort);
    breath.playbackRate.setValueAtTime(playbackRate, now);
    return playbackClock;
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
    if (enabled) void loadBreath();
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
  }
  let fridge,
    indoors = false;
  function market(inside, ring) {
    if (!ctx || !enabled) return;
    if (ring) {
      tone(988, 0.58, 0.13);
      tone(1480, 0.34, 0.045);
    }
    if (inside === indoors) return;
    indoors = inside;
    if (!fridge) {
      fridge = ctx.createGain();
      fridge.gain.value = 0;
      fridge.connect(master);
      for (const hz of [119.6, 120.2, 239.9]) {
        const motor = ctx.createOscillator();
        motor.frequency.value = hz;
        motor.type = "triangle";
        motor.connect(fridge);
        motor.start();
      }
    }
    fridge.gain.setTargetAtTime(inside ? 0.038 : 0, ctx.currentTime, 0.35);
  }
  function level(active) {
    if (!active) {
      market(false, false);
      stopBreath();
      stopHiss();
    }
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
    market,
    wake,
    level,
    tone,
    step,
    breathe,
    interference,
    capture(duration) {
      stopBreath();
      if (!ctx || !enabled) return;
      const start = ctx.currentTime;
      // A low impact, a short silence, then a pair of detuned descending tones.
      tone(67, .46, .24, "triangle");
      for (const hz of [186,193]) {
        const o = ctx.createOscillator(), envelope = ctx.createGain();
        o.type = "sawtooth";
        o.frequency.setValueAtTime(hz,start+.62);
        o.frequency.exponentialRampToValueAtTime(hz*.24,start+duration);
        envelope.gain.setValueAtTime(0,start+.62);
        envelope.gain.linearRampToValueAtTime(.067,start+.71);
        envelope.gain.exponentialRampToValueAtTime(.001,start+duration);
        o.connect(envelope).connect(master);
        o.start(start+.62);
        o.stop(start+duration);
      }
      const { filter, gain, source } = startHiss();
      filter.frequency.setValueAtTime(filter.frequency.value, start);
      filter.frequency.exponentialRampToValueAtTime(
        2500,
        start + duration * 0.75,
      );
      gain.gain.setValueAtTime(Math.max(0.015, gain.gain.value), start);
      gain.gain.linearRampToValueAtTime(.01,start+.48);
      gain.gain.linearRampToValueAtTime(.27,start+.73);
      gain.gain.linearRampToValueAtTime(.32,start+duration*.75);
      gain.gain.setValueAtTime(0.32, start + duration - 0.025);
      gain.gain.linearRampToValueAtTime(0, start + duration);
      source.stop(start + duration);
      hiss = null;
      lastThreat = 0;
      master.gain.setTargetAtTime(0, start + duration, 0.008);
    },
    set(value) {
      enabled = value;
      if (!value) {
        stopBreath();
        stopHiss();
      }
    },
  };
}
