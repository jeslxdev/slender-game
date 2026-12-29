import breathUrl from "./assets/heavy-breathing.mp3";
import clerkUrl from "./assets/clerk-voice.mp3";
import clerkCues from "./clerkCues.js";
import { renderFoley } from "./foley.js";
import { BREATH_LOOP, breathRate, heartBpm } from "./breathing.js";
import { createSpace } from "./space.js";

export function soundSystem() {
  let ctx,
    master,
    space,
    loudness = 1,
    playing = false,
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

  // A voz do atendente: um só arquivo, carregado ao entrar na loja.
  let clerkBuffer, loadingClerk = null, speech = null, wanted = 0;
  function loadClerk() {
    return loadingClerk ||= (async () => {
      const response = await fetch(clerkUrl);
      if (!response.ok) throw new Error("HTTP " + response.status);
      clerkBuffer = await ctx.decodeAudioData(await response.arrayBuffer());
    })().catch((error) => {
      loadingClerk = null;
      console.warn("Não foi possível carregar a voz do atendente.", error);
    });
  }
  function hush() {
    wanted++;
    if (!speech) return;
    speech.gain.gain.setTargetAtTime(0, ctx.currentTime, .025);
    speech.source.stop(ctx.currentTime + .15);
    speech = null;
  }
  /** Diz uma fala a partir da boca do atendente. Uma fala nova corta a anterior. */
  async function say(id, place) {
    if (!ctx || !enabled || !playing || !clerkCues[id]) return;
    hush();
    const turn = wanted, asked = performance.now();
    if (!clerkBuffer) await loadClerk();
    // Se a voz só chegou depois de o momento passar, fica apenas a legenda.
    if (!clerkBuffer || turn !== wanted || !enabled || !playing || performance.now() - asked > 1800) return;
    const [start, duration] = clerkCues[id];
    const source = ctx.createBufferSource(), gain = ctx.createGain(), meter = ctx.createAnalyser();
    source.buffer = clerkBuffer;
    gain.gain.value = 1.35;
    meter.fftSize = 512;
    source.connect(gain).connect(meter);
    const chain = [source, gain, meter, ...space.route(meter, place)];
    const current = { source, gain, meter, wave: new Float32Array(512) };
    source.onended = () => {
      for (const node of chain) node.disconnect();
      if (speech === current) speech = null;
    };
    source.start(ctx.currentTime, start, duration);
    speech = current;
  }
  /** Volume da voz neste instante, de 0 a 1, para mexer a boca. */
  function speaking() {
    if (!speech) return 0;
    speech.meter.getFloatTimeDomainData(speech.wave);
    let energy = 0;
    for (const v of speech.wave) energy += v * v;
    return Math.min(1, Math.sqrt(energy / speech.wave.length) * 2.7);
  }

  function noise() {
    if (!noiseBuffer) {
      noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    return noiseBuffer;
  }

  const buffers = new Map();
  const lastStep = [0,0];
  let pulse = null, nextBeat = 0;
  // `place`: número de -1 a 1 (esquerda e direita) ou um ponto do mundo
  // { x, z, y, muffled }, com direção em volta da cabeça e eco da sala.
  function effect(kind, volume = .31, place = 0, speed = 1, delay = 0, variant = 0) {
    if (!ctx || !enabled || volume <= 0) return;
    const key = kind + variant;
    if (!buffers.has(key)) {
      const data = renderFoley(kind, ctx.sampleRate, variant);
      const buffer = ctx.createBuffer(1, data.length, ctx.sampleRate);
      buffer.getChannelData(0).set(data);
      buffers.set(key, buffer);
    }
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = buffers.get(key);
    source.playbackRate.value = speed;
    gain.gain.value = volume;
    source.connect(gain);
    const chain = [source, gain];
    if (typeof place === "object") chain.push(...space.route(gain, place));
    else {
      const output = place && ctx.createStereoPanner ? ctx.createStereoPanner() : gain;
      if (output !== gain) {
        output.pan.value = Math.max(-1, Math.min(1, place));
        gain.connect(output);
        chain.push(output);
      }
      output.connect(master);
      if (kind !== "pulse") chain.push(space.ring(output, .6));
    }
    source.onended = () => {
      for (const node of chain) node.disconnect();
      if (pulse?.source === source) pulse = null;
    };
    source.start(ctx.currentTime + delay);
    return { source, gain };
  }

  function step(kind, intensity, place, pursuer = false) {
    const index=Number(pursuer);
    lastStep[index]=(lastStep[index]+1+Math.floor(Math.random()*3))%4;
    const running=!pursuer && intensity>1.04;
    const speed=(.965+Math.random()*.07)*(pursuer ? .79 : running ? 1.06 : 1);
    const soft=kind==="office" || kind==="mat";
    const gain=pursuer ? .23 : soft ? .11 : .141;
    effect(kind, gain*intensity, place, speed, 0, lastStep[index]+(running ? 4 : 0));
  }

  function heartbeat(effort) {
    if (!ctx || !enabled || effort < .04) {
      if (pulse) {
        pulse.gain.gain.setTargetAtTime(0, ctx.currentTime, .012);
        pulse.source.stop(ctx.currentTime + .06);
        pulse = null;
      }
      nextBeat = 0;
      return;
    }
    // Advance on the audio clock, with no timers surviving pause or a lost round.
    const now = ctx.currentTime;
    if (now + .045 < nextBeat) return;
    const when = Math.max(now, nextBeat);
    pulse = effect("pulse", .54 * effort, 0, 1, when - now);
    nextBeat = when + 60 / heartBpm(effort);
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
    heartbeat(0);
    if (!breath) return;
    const now = ctx.currentTime;
    breathGain.gain.cancelScheduledValues(now);
    breathGain.gain.setTargetAtTime(0, now, 0.018);
    breath.stop(now + 0.09);
    breath = null;
    lastEffort = 0;
  }

  function breathe(effort, clock) {
    if (!ctx || !enabled || effort <= 0) {
      stopBreath();
      return clock;
    }
    heartbeat(effort);
    if (!breathBuffer) return clock;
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
      space = createSpace(ctx, master);
      const air = ctx.createBufferSource();
      air.buffer = noise();
      air.loop = true;
      draft = ctx.createBiquadFilter();
      draft.type = "bandpass";
      draft.Q.value = .69;
      airGain = ctx.createGain();
      airGain.gain.value = 0;
      air.connect(draft).connect(airGain).connect(master);
      air.start();
      hum = ctx.createGain();
      hum.gain.value = 0;
      hum.connect(master);
      for (const hz of [54.8, 110.1]) {
        const oscillator = ctx.createOscillator(), gain = ctx.createGain();
        oscillator.frequency.value = hz;
        gain.gain.value = hz < 100 ? 1 : .22;
        oscillator.connect(gain).connect(hum);
        oscillator.start();
      }
    }
    if (enabled) void loadBreath();
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
  }
  // Air and structure-borne sounds follow the room, power and pursuit.
  // Use game time so a pause never queues a burst of missed events.
  const rooms = {
    office: [226, .12, .062, "vent"],
    garage: [155, .19, .049, "rattle"],
    forest: [430, .21, 0, "branch"],
    snow: [540, .32, 0, "gust"],
    market: [285, .19, .009, "rattle"],
    store: [203, .08, .029, "vent"],
  };
  let draft, airGain, hum, lastMix = -1, nextSound = 0, motorOn;
  function ambience(kind, time, power, pages, threat) {
    if (!ctx || !enabled) return;
    if (time < lastMix || !nextSound) nextSound = time + 5 + Math.random() * 4;
    if (time >= lastMix && time - lastMix < .1 && motorOn === power) return;
    lastMix = time;
    motorOn = power;
    const room = kind === "market" && indoors ? "store" : kind;
    space.enter(room);
    const [hz, volume, motor, cue] = rooms[room];
    const wind = .74 + .18 * Math.sin(time * .83) + .12 * Math.sin(time * .41);
    const calm = 1 - .78 * threat;
    draft.frequency.setTargetAtTime(hz * (.6 + .52 * wind), ctx.currentTime, .28);
    airGain.gain.setTargetAtTime(volume * wind * calm, ctx.currentTime, .32);
    hum.gain.setTargetAtTime(power ? motor * calm : 0, ctx.currentTime, .19);
    fridge?.gain.setTargetAtTime(power && indoors ? .021 : 0, ctx.currentTime, .23);
    if (time < nextSound) return;
    nextSound = time + 12 + Math.random() * 13 - pages * .74;
    if (threat < .18) {
      // Um ponto qualquer em volta, também atrás do jogador.
      const angle = Math.random() * Math.PI * 2, away = 5 + Math.random() * 6;
      const spot = { x: space.ear.x + Math.cos(angle) * away, z: space.ear.z + Math.sin(angle) * away,
        y: cue === "branch" ? .3 : 2.6 };
      effect(cue, .125 + pages * .007, spot, .82 + Math.random() * .28, 0, pages % 3);
    }
  }

  let fridge,
    indoors = false;
  function market(inside, ring) {
    if (!ctx || !enabled) return;
    if (ring) effect("door");
    if (inside === indoors) return;
    indoors = inside;
    if (inside) void loadClerk();
    if (!fridge) {
      fridge = ctx.createGain();
      fridge.gain.value = 0;
      fridge.connect(master);
      for (const hz of [119.6, 120.2, 239.9]) {
        const motor = ctx.createOscillator();
        motor.frequency.value = hz;
        motor.type = "sine";
        motor.connect(fridge);
        motor.start();
      }
    }
    lastMix = -1;
  }
  const output = () => (playing && enabled ? .42 * loudness : 0);
  function level(active) {
    playing = active;
    if (!active) {
      nextSound = 0;
      lastMix = -1;
      market(false, false);
      stopBreath();
      stopHiss();
      hush();
    }
    if (ctx) master.gain.setTargetAtTime(output(), ctx.currentTime, 0.12);
  }
  return {
    market,
    ambience,
    wake,
    level,
    volume(value) {
      loudness = value;
      if (ctx) master.gain.setTargetAtTime(output(), ctx.currentTime, 0.05);
    },
    listen(x, y, z, yaw) {
      if (ctx && enabled) space.listen(x, y, z, yaw);
    },
    say,
    speaking,
    effect,
    step,
    breathe,
    interference,
    capture(duration) {
      stopBreath();
      hush();
      if (!ctx || !enabled) return;
      const start = ctx.currentTime;
      effect("slam", .53);
      effect("scrape", .49, 0, 1, .62);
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
        nextSound = 0;
        lastMix = -1;
        stopBreath();
        stopHiss();
        hush();
      }
    },
  };
}
