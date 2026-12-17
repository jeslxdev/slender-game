import { highwayFloor } from "./highway.js";

export function footSurface(kind, tx, tz) {
  if (kind !== "market") return kind;
  const floor = highwayFloor(tx, tz);
  return floor === "floor" ? "forest" : floor;
}

// Short, reusable mono buffers synthesized at the device sample rate.
// Frequency of the body impact, sole texture, scuff duration, loose grains, room return.
const surfaces = {
  office: [89, 490, .21, 1, .025],
  garage: [148, 2450, .094, 3, .26],
  road: [122, 1810, .13, 18, 0],
  lot: [144, 2030, .085, 3, .05],
  trail: [108, 1240, .155, 26, 0],
  vinyl: [168, 3160, .072, 0, .12],
  forest: [88, 2840, .22, 46, 0],
  snow: [76, 4470, .28, 86, 0],
};

export function renderFoley(kind, rate, variation = 0) {
  const duration = { rattle: 1.4, branch: .88, vent: 1.8, gust: 2.2, pulse: .38, outage: 1.1, scrape: 1, door: .78 }[kind] ?? .56;
  const samples = new Float32Array(Math.ceil(rate * duration));
  let seed = 13973 + variation * 7907;
  const rand = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  const tau = 2 * Math.PI / rate;

  // Difference of low-pass filters. A soft attack keeps even the tiny grains click-free.
  function brush(at, seconds, hz, gain, attack = .04) {
    const start = Math.round(at * rate), length = Math.round(seconds * rate);
    const a = 1 - Math.exp(-tau * hz), b = 1 - Math.exp(-tau * hz * .24);
    const scale = gain / Math.sqrt(a);
    let fast = 0, slow = 0;
    for (let i = 0; i < length && start + i < samples.length; i++) {
      const n = rand() * 2 - 1, t = i / length;
      fast += a * (n - fast);
      slow += b * (n - slow);
      samples[start + i] += (fast - slow) * scale * Math.min(t / attack, 1) * (1 - t) ** 3;
    }
  }
  function impact(at, hz, gain, seconds = .16) {
    const start = Math.round(at * rate), length = Math.round(seconds * rate);
    let phase = 0;
    for (let i = 0; i < length && start + i < samples.length; i++) {
      const t = i / length;
      phase += tau * hz * (1 - .42 * Math.min(t * 2, 1));
      samples[start + i] += Math.sin(phase) * Math.min(1, t * 20) * gain * (1 - t) ** 4;
    }
    brush(at, seconds, hz * 2, gain * .95);
  }
  function grains(at, seconds, count, hz, gain) {
    for (let i = 0; i < count; i++) {
      const t = rand();
      brush(at + seconds * t, .006 + rand() * .032, hz * (.4 + rand()), gain * rand() * (1 - .7 * t));
    }
  }
  function room(amount) {
    if (!amount) return;
    for (const delay of [.037, .063, .101, .159]) {
      const lag = Math.round(delay * rate);
      for (let i = samples.length - 1; i >= lag; i--) samples[i] += samples[i - lag] * amount;
      amount *= .69;
    }
  }
  if (surfaces[kind]) {
    const [hz, texture, tail, count, reflection] = surfaces[kind];
    const heel = .022 + rand() * .02, toe = heel + .049 + .046 * rand();
    const soft = kind === "office" || kind === "snow" || kind === "forest" || kind === "trail";
    brush(0, .096, texture * .45, .17, .28);
    impact(heel, hz * (.89 + rand() * .22), soft ? .35 : .43, soft ? .22 : .14);
    brush(heel, tail, texture, soft ? .21 : .35);
    impact(toe, hz * .74, .18 + rand() * .09, .195);
    brush(toe, tail, texture * .57, .29, .15);
    brush(toe + .025 + rand() * .045, .24, texture * .87, .08 + rand() * .16, .23);
    grains(heel, tail, count, texture * 1.8, kind === "snow" ? .21 : .34);
    if (kind === "snow") {
      brush(toe, .34, 870, .55, .19);
      grains(toe, .17, 31, 1400, .3);
    }
    if (kind === "forest") {
      grains(toe, .27, 26, 7400, .48);
      brush(0, .32, 2210, .17, .29);
    }
    if (kind === "trail") grains(heel, .14, 14, 2750, .24);
    if (kind === "vinyl") brush(toe + .022, .09, 1120, .32, .17);
    room(reflection);
  } else if (kind === "vent") {
    brush(0, 1.76, 175, .68, .28);
    brush(.38, 1.26, 660, .17, .26);
    impact(.93, 107, .32, .36);
    room(.27);
  } else if (kind === "branch") {
    brush(0, .44, 1650, .21, .22);
    grains(.06, .46, 45, 3140, .27);
    impact(.21, 384, .45, .09);
    impact(.236, 193, .23, .14);
    brush(.21, .63, 870, .35);
  } else if (kind === "rattle") {
    for (const t of [0, .23, .29]) {
      impact(t, 150, t ? .28 : .46, .31);
      grains(t, .093, 8, 3700, .44);
      brush(t, .85, 812, .24);
    }
    room(.41);
  } else if (kind === "gust") {
    brush(0, 2.18, 220, .81, .28);
    brush(.34, 1.82, 620, .58, .19);
    grains(.51, 1.26, 120, 2800, .09);
  } else if (kind === "pulse") {
    // Keep the gap between the two heart sounds independent of playback tempo.
    impact(0, 74, .72, .22);
    impact(.026, 104, .22, .105);
    impact(.158, 98, .47, .164);
    const cutoff = 1 - Math.exp(-tau * 125);
    let smooth = 0;
    for (let i = 0; i < samples.length; i++) {
      smooth += (samples[i] - smooth) * cutoff;
      samples[i] = smooth;
    }
  } else if (kind === "paper" || kind === "cash") {
    brush(0, .28, 3400, .52, .18);
    brush(.124, .32, 4800, .44, .13);
    grains(.04, .26, 43, 6100, .42);
    if (kind === "cash") impact(.22, 420, .28, .08);
  } else if (kind === "door") {
    brush(0, .68, 670, .64, .26);
    brush(.09, .54, 2890, .21, .22);
    impact(.55, 118, .42);
    room(.12);
  } else if (kind === "salt") {
    grains(0, .42, 125, 4900, .51);
    brush(0, .51, 1440, .49, .23);
  } else if (kind === "water") {
    brush(0, .51, 1050, .47, .22);
    for (let i = 0; i < 8; i++) impact(rand() * .36, 210 + rand() * 380, .18, .075);
  } else if (kind === "scrape" || kind === "outage" || kind === "rush" || kind === "slam") {
    const swell = kind === "scrape" || kind === "rush";
    impact(swell ? .118 : 0, 69, .77, duration * .68);
    brush(0, duration, 238, .94, swell ? .19 : .02);
    brush(.038, duration * .78, swell ? 1960 : 630, .43, swell ? .22 : .025);
    if (kind === "scrape") grains(.12, .59, 70, 2890, .56);
    room(.22);
  } else {
    // Spring tension and latch, followed by the specific housing resonance.
    const [gap, hz] = {
      breaker: [.093, 196], power: [.13, 94], battery: [.056, 434], pump: [.18, 142],
    }[kind];
    impact(0, 440, .29, .061);
    brush(.008, gap, 2340, .46);
    impact(gap, hz, .53);
    brush(gap, .073, 4850, .55);
    if (kind === "power") brush(.16, .39, 236, .52);
    if (kind === "pump") brush(.03, .31, 850, .46, .18);
    room(.13);
  }
  let peak = 1;
  for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
  for (let i = 0; i < samples.length; i++) samples[i] /= peak;
  return samples;
}
