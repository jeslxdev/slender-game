// Direção, paredes e eco. Um som com posição no mundo passa por aqui antes da
// saída; sons do próprio jogador (respiração, coração) continuam diretos.

// [segundos de eco, agudos que sobram (Hz), quanto se ouve]
export const ROOMS = {
  office: [.75, 1900, .2],
  garage: [2.6, 2700, .42],
  store: [.95, 2600, .2],
  forest: [1.5, 1150, .09],
  snow: [.5, 720, .035],
  market: [1.2, 1000, .05],
};

/** Eco de uma sala: ruído que decai, com os agudos a sumir primeiro. */
export function impulse(kind, rate) {
  const [seconds, bright] = ROOMS[kind];
  const length = Math.ceil(rate * seconds), channels = [];
  let seed = 90001;
  const rand = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 2147483648 - 1);
  for (let c = 0; c < 2; c++) {
    const data = new Float32Array(length);
    let low = 0, energy = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const open = 1 - Math.exp(-2 * Math.PI * bright * (1 - .75 * t) / rate);
      low += open * (rand() - low);
      data[i] = low * Math.min(1, i / (rate * .012)) * Math.exp(-6.9 * t);
      energy += data[i] ** 2;
    }
    const scale = 1 / Math.sqrt(energy || 1);
    for (let i = 0; i < length; i++) data[i] *= scale;
    channels.push(data);
  }
  return channels;
}

/** Filtro de um som: abafado por parede e um pouco mais escuro atrás da cabeça. */
export function colour(listener, spot) {
  const dx = spot.x - listener.x, dz = spot.z - listener.z;
  const d = Math.hypot(dx, dz);
  const facing = d < .3 ? 1 : (-Math.sin(listener.yaw) * dx - Math.cos(listener.yaw) * dz) / d;
  const open = 5200 + 12800 * Math.max(0, Math.min(1, (facing + .6) / 1.1));
  // Reforço lateral: em colunas de som, só o HRTF quase não separa os lados.
  const side = d < .3 ? 0 : (Math.cos(listener.yaw) * dx - Math.sin(listener.yaw) * dz) / d;
  return {
    hz: spot.muffled ? 620 : open,
    gain: spot.muffled ? .5 : 1,
    send: spot.muffled ? .8 : .45 + .75 * Math.min(1, d / 14),
    pan: .6 * side,
  };
}

export function createSpace(ctx, master) {
  const ear = { x: 0, y: 1.6, z: 0, yaw: 0 };
  const send = ctx.createGain(), room = ctx.createConvolver();
  room.normalize = false;
  send.gain.value = 0;
  send.connect(room).connect(master);
  const echoes = new Map();
  let current = null;
  function enter(kind) {
    if (kind === current) return;
    current = kind;
    if (!echoes.has(kind)) {
      const channels = impulse(kind, ctx.sampleRate);
      const buffer = ctx.createBuffer(2, channels[0].length, ctx.sampleRate);
      channels.forEach((data, c) => buffer.getChannelData(c).set(data));
      echoes.set(kind, buffer);
    }
    room.buffer = echoes.get(kind);
    send.gain.setTargetAtTime(ROOMS[kind][2], ctx.currentTime, .08);
  }
  const set = (param, value) => param && (param.value = value);
  function listen(x, y, z, yaw) {
    Object.assign(ear, { x, y, z, yaw });
    const l = ctx.listener, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    if (l.positionX) {
      set(l.positionX, x), set(l.positionY, y), set(l.positionZ, z);
      set(l.forwardX, fx), set(l.forwardY, 0), set(l.forwardZ, fz);
      set(l.upX, 0), set(l.upY, 1), set(l.upZ, 0);
    } else {
      l.setPosition(x, y, z);
      l.setOrientation(fx, 0, fz, 0, 1, 0);
    }
  }
  /** Liga `node` à saída a partir de um ponto. Devolve os nós para desligar no fim. */
  function route(node, spot) {
    const { hz, send: wet, pan, gain } = colour(ear, spot);
    const direct = ctx.createGain(), side = ctx.createStereoPanner?.();
    direct.gain.value = gain;
    if (side) side.pan.value = pan;
    const filter = ctx.createBiquadFilter(), panner = ctx.createPanner(), echo = ctx.createGain();
    filter.type = "lowpass";
    filter.frequency.value = Math.min(hz, ctx.sampleRate * .45);
    // O volume já vem calculado pela distância: aqui entra só a direção.
    panner.panningModel = "HRTF";
    panner.rolloffFactor = 0;
    const y = spot.y ?? .1;
    if (panner.positionX) {
      panner.positionX.value = spot.x;
      panner.positionY.value = y;
      panner.positionZ.value = spot.z;
    } else panner.setPosition(spot.x, y, spot.z);
    echo.gain.value = wet;
    node.connect(filter);
    const last = side ? filter.connect(direct).connect(panner).connect(side) : filter.connect(direct).connect(panner);
    last.connect(master);
    filter.connect(echo).connect(send);
    return [filter, direct, panner, echo, ...(side ? [side] : [])];
  }
  /** Um som do próprio jogador que também ressoa na sala. */
  function ring(node, amount) {
    const echo = ctx.createGain();
    echo.gain.value = amount;
    node.connect(echo).connect(send);
    return echo;
  }
  return { ear, enter, listen, route, ring };
}
