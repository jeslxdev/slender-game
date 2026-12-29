import { highwayFloor } from "./highway.js";
import { TILE } from "./level.js";
import { doorMats } from "./roadside.js";

export function footSurface(kind, tx, tz) {
  if (kind !== "market") return kind;
  const floor = highwayFloor(tx, tz);
  return floor === "floor" ? "forest" : floor;
}

// The entrance mats are smaller than one terrain tile.
export function stepAt(kind,x,z){
  if(kind==="market" && doorMats.some(mat=>
    Math.abs(x-mat.x)<mat.width/2 && Math.abs(z-mat.z)<mat.depth/2)) return "mat";
  return footSurface(kind,Math.floor(x/TILE),Math.floor(z/TILE));
}

// Short, reusable mono buffers synthesized at the device sample rate.
// Frequency of the body impact, sole texture, scuff duration, loose grains, room return.
const surfaces = {
  office: [94, 590, .235, 0, .019],
  mat: [77, 360, .168, 0, .009],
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
  // Cushioning filters the force transmitted by a rubber sole. A second
  // low-pass smooths the sharp transients left by a single noise filter.
  function contact(at,seconds,hz,gain) {
    const start=Math.round(rate*at), total=Math.round(seconds*rate);
    const a=1-Math.exp(-tau*hz);
    let low=0,body=0,dc=0;
    for(let i=0;i<total;i++){
      const t=i/total;
      low+=a*(rand()*2-1-low);
      body+=a*(low-body);
      dc+=a*.245*(body-dc);
      const pressure=Math.min(1,i/(rate*.009))*(1-t)**3;
      samples[start+i]+=(body-dc)*pressure*gain/Math.sqrt(a);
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
    const run=variation>=4;
    const soft=["office","mat","forest","trail","snow"].includes(kind);
    const heel=.007+rand()*.008, toe=heel+(run ? .026 : .054)+rand()*.018;
    const roll=run ? .76 : 1;
    // Shoe contact is a short noise impulse filtered by the sole. Avoid the
    // pitch sweep used for doors, machinery and the heartbeat.
    const weight=hz*(.86+.23*rand());
    brush(0,.071,texture*.47,.067,.21);
    contact(heel,roll*(soft ? .245 : .186),weight*1.39,run ? 1.29 : 1.08);
    contact(heel+.006,roll*.129,weight*3.04,.39);
    brush(heel,soft ? .096 : .048,texture,soft ? .087 : .28,.064);
    contact(toe,roll*.19,weight*1.33,run ? .79 : .65);
    brush(toe,.061,texture*.68,soft ? .10 : .23,.12);
    // Fabric and rubber roll forward after heel contact. Under acceleration
    // the shoe spends less time on the floor and pushes off more sharply.
    const push=toe+roll*(.061+.052*rand());
    brush(push,roll*tail,texture*.9,.088+.061*rand(),.19);
    grains(heel,tail*roll,count,texture*1.55,kind==="snow" ? .19 : .28);
    if(kind==="office" || kind==="mat"){
      brush(heel+.019,tail,kind==="mat" ? 470 : 810,.237,.26);
      brush(toe+.027,.134,texture*1.62,.1,.23);
    } else if (kind==="road" || kind==="trail"){
      grains(push,.108,kind==="road" ? 10 : 19,kind==="road" ? 3750 : 2140,.23);
      brush(heel+.016,.154,texture*.68,.16,.14);
    } else if (kind==="lot" || kind==="garage"){
      brush(heel+.012,.045,970,.32,.094);
      brush(toe+.013,.055,2060,.15,.07);
    } else if (kind==="vinyl"){
      brush(heel+.006,.029,4100,.28,.09);
      brush(push,.091,1560,.225,.24);
    } else if(kind==="snow"){
      brush(toe,.307,870,.42,.19);
      grains(toe,.174,35,1520,.284);
    } else if(kind==="forest"){
      grains(toe,.245,27,6500,.364);
      brush(0,.284,2210,.19,.29);
    }
    // Dampen grit on absorbent floors and roll off hiss at every sample rate.
    const cut=kind==="mat" ? 1040 : kind==="office" ? 1580 : soft ? 4100 : 5350;
    const rolloff=1-Math.exp(-tau*cut);
    let low=0,peak=0,energy=0;
    for(let i=0;i<samples.length;i++){
      low+=rolloff*(samples[i]-low);
      samples[i]=low;
      peak=Math.max(peak,Math.abs(low));
      energy+=low*low;
    }
    const scale=Math.min(.68/peak,.089*Math.sqrt(.25*rate/energy));
    for(let i=0;i<samples.length;i++) samples[i]*=scale;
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
