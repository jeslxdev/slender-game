import { flameGLSL, facesThreat } from "./firelight.js";
import { groundLight } from "./relief.js";
import { nightSky, puddles, leafScatter } from "./night.js";
import { powerLines, motes } from "./air.js";
import { sceneryPlan } from "./sceneryPlan.js";
import { installScenery, motors } from "./scenery.js";
import { noteLandmark } from "./landmarks.js";
import { SITES, layout } from "./sites.js";
import { windows, chillers, aisles, aisleLight } from "./station.js";
import { booth, receptionFaces, reception, ceilingServices } from "./office.js";
import { intake } from "./intake.js";
import { exitDetails } from "./architecture.js";
import { serviceDoor, breakerTrim, lighterRefill, curledPage } from "./details.js";
import { propTextures, lightProps } from "./patina.js";
import { paintAtlas } from "./packaging.js";
import { ATLAS, stocker } from "./products.js";
import { insideMarket, entrances, panelWidth } from "./roadside.js";
import { figureMesh, figureParts, openMouth, softBox } from "./figures.js";
import { blizzard, slenderMist } from "./mist.js";
import { createSlender } from "./slender.js";
import { createPlayer } from "./player.js";
import * as T from "three";
import { createTapePass } from "./tape.js";
import { addScenery, adaptiveScale, pixelRatio } from "./rendering.js";
import {
  PLAN, furniture, furnished, breakerTile,
  TILE,
  HEIGHT,
  PAGES,
  EXIT,
  free,
  center,
  mountPoint,
  SPAWN,
} from "./level.js";
import { MAP } from "./maps.js";
import { THEMES, officeProp, thicket, bush, parkedCar } from "./themes.js";
import { pageTexture } from "./pages.js";
import { bloodTrails } from "./blood.js";
import { wallMarks, floorLitter } from "./dread.js";
import { createLeaves, createFootprints, swayMaterials, tickWind, gust } from "./nature.js";

const theme = THEMES[MAP.theme.kind] || null;

function rng(seed) {
  return () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}
const random = rng(431);
function canvasTexture(width, height, paint, repeat = true) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  paint(c.getContext("2d"), width, height);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  if (repeat) tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}
function grain(ctx, w, h, base, strength) {
  const pixels = ctx.createImageData(w, h);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const shift = (random() - 0.5) * strength;
    for (let j = 0; j < 3; j++) pixels.data[i + j] = base[j] + shift;
    pixels.data[i + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
}
function textures() {
  const wall = canvasTexture(256, 512, (g, w, h) => {
    grain(g, w, h, [156, 148, 92], 24);
    // Interlocking leaf motif on the original flock wallpaper.
    for (let x = -16; x <= w; x += 32)
      for (let y = -32; y <= h; y += 32) {
        const cy = y + (x % 64 === 0 ? 16 : 0);
        g.strokeStyle = "rgba(76,76,39,.39)";
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(x, cy);
        g.bezierCurveTo(x - 14, cy - 8, x - 4, cy - 17, x - 10, cy - 23);
        g.bezierCurveTo(x + 1, cy - 19, x + 2, cy - 11, x, cy);
        g.stroke();
        g.beginPath();
        g.moveTo(x, cy);
        g.bezierCurveTo(x + 12, cy - 3, x + 8, cy - 13, x + 14, cy - 18);
        g.quadraticCurveTo(x + 4, cy - 14, x, cy);
        g.stroke();
      }
    for (let i = 0; i < 140; i++) {
      g.fillStyle = "rgba(74,68,38,.035)";
      g.fillRect(random() * w, random() * h, 1 + random() * 14, random() * 100);
    }
    g.fillStyle = "#574f32";
    g.fillRect(0, h - 20, w, 20);
    g.fillStyle = "#776d48";
    g.fillRect(0, h - 20, w, 3);
    const fade = g.createLinearGradient(0, h - 110, 0, h - 18);
    fade.addColorStop(0, "transparent");
    fade.addColorStop(1, "#4d452840");
    g.fillStyle = fade;
    g.fillRect(0, h - 110, w, 91);
    g.fillStyle = "#544e302e";
    g.fillRect(0, 0, 2, h);
  });
  const floor = canvasTexture(256, 256, (g, w, h) => {
    grain(g, w, h, [119, 107, 74], 48);
    for (let i = 0; i < 4800; i++) {
      g.fillStyle = i % 2 ? "#e7dcab29" : "#3c36242d";
      g.fillRect(random() * w, random() * h, 1 + random() * 3, 1);
    }
    for (let i = 0; i < 45; i++) {
      const x = random() * w,
        y = random() * h,
        r = 8 + random() * 50;
      const a = g.createRadialGradient(x, y, 0, x, y, r);
      a.addColorStop(0, "#493a2020");
      a.addColorStop(1, "transparent");
      g.fillStyle = a;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  const ceiling = canvasTexture(256, 256, (g, w, h) => {
    grain(g, w, h, [152, 149, 125], 26);
    for (let i = 0; i < 2500; i++) {
      g.fillStyle = "#49493940";
      g.fillRect(random() * w, random() * h, random() * 2 + 1, 1);
    }
    g.fillStyle = "#555445";
    g.fillRect(0, 0, w, 4);
    g.fillRect(0, 0, 4, h);
    g.fillStyle = "#a5a392";
    g.fillRect(4, 4, w, 2);
    g.fillRect(4, 4, 2, h);
  });
  const archive = canvasTexture(512, 512, (g, w, h) => {
    grain(g, w, h, [133, 138, 122], 17);
    // Banks of sealed records drawers, with recessed pulls and paper labels.
    for (let x = 0; x < w; x += 128)
      for (let y = 26; y < h - 24; y += 92) {
        g.fillStyle = "#454c40";
        g.fillRect(x + 3, y, 121, 88);
        g.fillStyle = "#858a79";
        g.fillRect(x + 6, y + 2, 116, 83);
        g.fillStyle = "#51594d";
        g.fillRect(x + 44, y + 26, 39, 14);
        g.fillStyle = "#b8b7a0";
        g.fillRect(x + 46, y + 28, 35, 4);
        g.fillStyle = "#d0c7a5";
        g.fillRect(x + 48, y + 52, 30, 11);
        g.fillStyle = "#585c50";
        g.font = "7px monospace";
        g.fillText(String(x + y + 108), x + 51, y + 60);
      }
    g.fillStyle = "#454a3e";
    g.fillRect(0, h - 24, w, 24);
  });
  const service = canvasTexture(512, 512, (g, w, h) => {
    grain(g, w, h, [157, 151, 131], 32);
    for (let y = 0; y < h; y += 48)
      for (let x = -64; x < w; x += 128) {
        const left = x + (y % 96 ? 64 : 0);
        g.strokeStyle = "#777565";
        g.strokeRect(left, y, 128, 48);
      }
    g.fillStyle = "#544d3c";
    g.fillRect(0, 265, w, 32);
    g.fillStyle = "#aa8955";
    g.fillRect(0, 272, w, 7);
    for (let i = 0; i < 180; i++) {
      g.fillStyle = "#524b3917";
      g.fillRect(random() * w, random() * h, random() * 7 + 1, random() * 67);
    }
  });
  if (theme) {
    const tools = { grain, random };
    const paint = (fn, w, h) => canvasTexture(w, h, (g, cw, ch) => fn(g, cw, ch, tools));
    return {
      wall: paint(theme.wall, 512, 512),
      floor: paint(theme.floor, 256, 256),
      ceiling: theme.ceiling ? paint(theme.ceiling, 256, 256) : ceiling,
      archive,
      service,
      ...Object.fromEntries(Object.entries(theme.surfaces || {}).map(([k, fn]) => [k, paint(fn, 256, 256)])),
    };
  }
  return { wall, floor, ceiling, archive, service };
}
// Folhagem pintada com fundo transparente para os cartões das árvores.
function foliage(kind) {
  return canvasTexture(
    128,
    128,
    (g, w, h) => {
      const rnd = Math.random;
      if (kind === "leaf") {
        g.strokeStyle = "#3a2a1c";
        g.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
          g.beginPath();
          g.moveTo(w / 2, h);
          g.lineTo(w * (0.2 + rnd() * 0.6), h * (0.2 + rnd() * 0.4));
          g.stroke();
        }
        for (let i = 0; i < 150; i++) {
          const a = rnd() * Math.PI * 2,
            d = Math.sqrt(rnd()) * w * 0.44;
          g.save();
          g.translate(w / 2 + Math.cos(a) * d, h / 2 + Math.sin(a) * d * 0.9);
          g.rotate(rnd() * Math.PI);
          g.fillStyle = "hsl(" + (75 + rnd() * 35) + "," + (28 + rnd() * 20) + "%," + (16 + rnd() * 24) + "%)";
          g.beginPath();
          g.ellipse(0, 0, 4 + rnd() * 4, 2 + rnd() * 2, 0, 0, 7);
          g.fill();
          g.restore();
        }
      } else {
        // Ramo de pinheiro: galho no meio e agulhas para os dois lados.
        g.strokeStyle = "#3a2a1c";
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(0, h / 2);
        g.lineTo(w, h / 2);
        g.stroke();
        g.lineWidth = 2;
        for (let x = 2; x < w - 4; x += 3) {
          const span = h * 0.46 * (1 - (x / w) * 0.55);
          for (const dir of [-1, 1]) {
            g.strokeStyle = "hsl(" + (120 + rnd() * 30) + "," + (25 + rnd() * 15) + "%," + (12 + rnd() * 14) + "%)";
            g.beginPath();
            g.moveTo(x, h / 2);
            g.lineTo(x + 6 + rnd() * 6, h / 2 + dir * span * (0.7 + rnd() * 0.3));
            g.stroke();
          }
        }
        if (kind === "snow")
          for (let i = 0; i < 40; i++) {
            g.fillStyle = "rgba(235,240,245,0.95)";
            g.beginPath();
            g.ellipse(rnd() * w, h * (0.15 + rnd() * 0.35), 4 + rnd() * 6, 2 + rnd() * 3, 0, 0, 7);
            g.fill();
          }
      }
    },
    false,
  );
}
function sign(text, bg, fg, width = 256) {
  return canvasTexture(
    width,
    96,
    (g, w, h) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.fillStyle = fg;
      g.font = "bold 54px monospace";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(text, w / 2, h / 2, w-22);
      g.strokeStyle = fg;
      g.globalAlpha = .55;
      g.lineWidth = 2;
      g.strokeRect(5,5,w-10,h-10);
    },
    false,
  );
}
export function createWorld(host) {
  const renderer = new T.WebGLRenderer({
    antialias: false,
    powerPreference: "high-performance",
  });
  const sample = adaptiveScale();
  const multiDraw = renderer.extensions.has("WEBGL_multi_draw");
  let renderScale = 1;
  host.append(renderer.domElement);
  const scene = new T.Scene();
  scene.background = new T.Color(theme ? theme.background : 0x272719);
  scene.fog = theme
    ? new T.FogExp2(...theme.fog)
    : new T.FogExp2(0x252519, 0.055);
  scene.add(
    theme
      ? new T.HemisphereLight(...theme.hemi)
      : new T.HemisphereLight(0xfff0cb, 0x635b44, 1.45),
  );
  const rim = new T.DirectionalLight(0xfff0d7, theme ? theme.rim : 2.15);
  rim.position.set(-4, 7, -3);
  scene.add(rim);
  const camera = new T.PerspectiveCamera(65, 1, 0.05, 2.5 / scene.fog.density);
  camera.rotation.order = "YXZ";
  const tex = textures(),
    geos = { wall: [], floor: [], ceiling: [], archive: [], service: [] },
    lamps = [];
  const mat = (color, map = null) => new T.MeshBasicMaterial({ color, map });
  const card = (color, kind) =>
    new T.MeshBasicMaterial({ color, map: foliage(kind), alphaTest: 0.5, side: T.DoubleSide });
  const trim = mat(0x4a4938),
    bulb = mat(0xe1dfba);
  const boxes = new Map();
  function box(w, h, d, x, y, z, material) {
    push(block(w, h, d).translate(x, y, z), material);
  }
  // Móveis e caixotes ganham quinas macias. Ripas, lajes e produtos pequenos seguem retos.
  function block(w, h, d) {
    const thin = Math.min(w, h, d), long = Math.max(w, h, d);
    return thin >= .1 && long >= .4 && long <= 2.4 ? softBox(w, h, d, Math.min(.03, thin * .16)) : new T.BoxGeometry(w, h, d);
  }
  const kind = MAP.theme.kind;
  const sky = theme?.outdoor ? nightSky(scene, kind) : null;
  const reflection = ["market", "garage"].includes(kind) ? puddles(scene, camera, renderer, kind) : null;
  const door = mountPoint(...EXIT);
  const wallX = EXIT[0] - Math.round(Math.sin(door.yaw));
  const wallZ = EXIT[1] - Math.round(Math.cos(door.yaw));
  if (kind === "forest" || kind === "snow")
    lamps.push([door.x + Math.sin(door.yaw)*.55, door.z + Math.cos(door.yaw)*.55]);
  const special = theme ? [] : ["8,15", "9,13", "8,10", "20,4", "4,19"];
  // Materiais dos adereços low-poly dos mapas novos.
  const wear = propTextures(canvasTexture, rng, MAP.id === "garagem");
  const scenery = sceneryPlan();
  const machinery = installScenery(push, scenery.items, wear);
  const props = {
    ...(kind==="market" && {goods:mat(0xffffff,canvasTexture(ATLAS,ATLAS,g=>paintAtlas(g,rng(4719)),false)),
      tube:mat(0xdbebe4,wear.light),cabinet:mat(0x998a72,wear.steel),
      pane:new T.MeshBasicMaterial({color:0x619aad,side:T.DoubleSide,transparent:true,opacity:.22,depthWrite:false})}),
    headlamp: mat(0xf1ebd4, wear.light),
    tail: mat(0xac2119, wear.light),
    dial: mat(0xffffff, wear.dial),
    pearl: mat(0xc6c7be, wear.steel),
    shade: new T.MeshBasicMaterial({
      color: 0x090907, transparent:true, depthWrite:false,
      map: canvasTexture(64,64,g => {
        for (let i=0;i<15;i++) {
          g.fillStyle="rgba(255,255,255,.12)";
          g.fillRect(i, i, 64-i*2, 64-i*2);
        }
      },false),
    }),
    pole: mat(0x3a3a38, wear.steel),
    sodium: mat(0xffc56a),
    awningRed: mat(0x8a2f26),
    awningBlue: mat(0x2d4f6e),
    crate: mat(0x6b5133, wear.steel),
    bark: mat(0x3a2a1c, wear.wood),
    pine: mat(0x22382a),
    pineDark: mat(0x18291e),
    pineSnow: mat(0x50655a),
    snowCap: mat(0xe9eff4),
    rock: mat(0x6f7378),
    rust: mat(0x6a3b22),
    drum: mat(0x2f4a3a, wear.steel),
    carRed: mat(0x5a1f1b, wear.steel),
    carBlue: mat(0x1f3550, wear.steel),
    glass: mat(0xffffff, wear.glass),
    tire: mat(0x151515),
    deadwood: mat(0x2b231b, wear.wood),
    stump: mat(0x4a3826, wear.wood),
    tent: mat(0x3d4a2c),
    fence: mat(0x5b4a37, wear.wood),
    cone: mat(0xc2581e),
    paper: mat(0xb9b098),
    neon: mat(0x7a2a2a),
    ice: mat(0xc9d6e2),
    bush: mat(0x22331f),
    bushDark: mat(0x18261a),
    leaf: card(0x9aa88a, "leaf"),
    leafDark: card(0x6f7d62, "leaf"),
    needle: card(0x8c9a8a, "needle"),
    needleSnow: card(0xb6c0c4, "snow"),
    canopy: mat(0xcfcfc6),
    stripe: mat(0x9b2a22),
    pump: mat(0xa8352a, wear.steel),
    screen: mat(0x1c2a20),
    curb: mat(0x8f8f86),
    bollard: mat(0xc8a030),
    shelf: mat(0x6d7276, wear.steel),
    prodA: mat(0x8a3a2a),
    prodB: mat(0xc0a040),
    prodC: mat(0x2f5a7a),
    prodD: mat(0x4c7a3a),
    counter: mat(0x5a4a3a),
    roof: mat(0x2e2e2c),
    lineWhite: mat(0xcfcfc0),
    lineYellow: mat(0xc8a83a),
    roadSign: mat(0x2a5a3a),
    metal: mat(0x8a8c8a, wear.steel),
  };
  const add = {
    center,
    box,
    cone(radius, height, x, y, z, material, sides = 5, turn = 0) {
      push(new T.ConeGeometry(radius, height, sides).rotateY(turn).translate(x, y, z), material);
    },
  };
  // Seção trapezoidal para capô, cabine e teto. Mantém UVs para o lote de caixas.
  add.taper = (x, y, z, w, h, d, topW, topD, shift, material) => {
    const geo = new T.BoxGeometry(w, h, d);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      if (p.getY(i) <= 0) continue;
      p.setX(i, p.getX(i) * topW / w + shift);
      p.setZ(i, p.getZ(i) * topD / d);
    }
    geo.computeVertexNormals();
    push(geo.translate(x, y, z), material);
  };
  // Cartão de folhagem: plano girado em X, depois Z, depois Y.
  add.card = (w, h, x, y, z, material, rx = 0, rz = 0, ry = 0) =>
    push(new T.PlaneGeometry(w, h).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z), material);
  add.triangle = (a,b,c,material) => {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute([...a,...b,...c],3));
    geo.setAttribute("uv",new T.Float32BufferAttribute([0,0,1,0,.5,1],2));
    geo.setIndex([0,1,2]);
    geo.computeVertexNormals();
    push(geo,material);
  };
  // Galho entre dois pontos, afinando na ponta.
  const limbUp = new T.Vector3(0, 1, 0);
  add.limb = (a, b, r1, r2, material) => {
    const from = new T.Vector3(...a), dir = new T.Vector3(...b).sub(from);
    const len = dir.length();
    const geo = new T.CylinderGeometry(r2, r1, len, r1 < .1 ? 4 : r1 < .16 ? 6 : 9, 1, true);
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(limbUp, dir.normalize()));
    geo.translate(...from.addScaledVector(dir, len / 2).toArray());
    push(geo, material);
  };
  // Arbusto: icosaedro achatado, bem low-poly.
  add.blob = (radius, x, y, z, material, squash = 1) =>
    push(new T.IcosahedronGeometry(radius, 0).scale(1, 0.75 / squash, 1).translate(x, y, z), material);
  // Monte de neve: um icosaedro subdividido, com luz contínua.
  add.drift = (radius, x, y, z, material, squash = 1) =>
    push(new T.IcosahedronGeometry(radius, 1).scale(1, 0.75 / squash, 1).translate(x, y, z), material);
  // Almofada de neve sobre um plano que desce `slope` por metro em X.
  add.cushion = (x, y, z, w, h, d, material, slope = 0, bank = false) => {
    const rings = bank ? [[1, 0], [.88, .34], [.69, .68], [.45, .92], [.22, 1]]
      : [[1, 0], [1.02, .3], [.95, .68], [.78, .92], [.42, 1]], sides = 22;
    const points = [], coords = [], index = [];
    const place = (r, k, up) => {
      const a = k / sides * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const rough = bank ? 4 : 1;
      const lump = 1 + rough * (.02 * Math.sin(a * 5 + x) + .014 * Math.sin(a * 9 + z));
      const px = Math.sign(c) * Math.abs(c) ** .45 * r * lump * w / 2;
      const pz = Math.sign(s) * Math.abs(s) ** .45 * r * lump * d / 2;
      points.push(x + px, y + up * h * (bank ? 1 + .28 * Math.sin(px * 2.3 + x) : 1) - px * slope, z + pz);
      coords.push(px / w + .5, pz / d + .5);
    };
    for (const [r, up] of rings) for (let k = 0; k < sides; k++) place(r, k, up);
    place(0, 0, 1.03);
    for (let i = 0; i < rings.length; i++) for (let k = 0; k < sides; k++) {
      const a = i * sides + k, b = i * sides + (k + 1) % sides;
      if (i === rings.length - 1) index.push(a, rings.length * sides, b);
      else index.push(a, a + sides, b, b, a + sides, b + sides);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(coords, 2));
    geo.setIndex(index);
    geo.computeVertexNormals();
    push(geo, material);
  };
  function push(geo, material) {
    if (!boxes.has(material)) boxes.set(material, []);
    boxes.get(material).push(geo);
  }
  if (props.goods) Object.assign(add, stocker(push, props.goods));
  // Cilindro low-poly (6 faces), com inclinação opcional.
  add.cyl = (radius, height, x, y, z, material, rx = 0, rz = 0, sides = 6) =>
    push(new T.CylinderGeometry(radius, radius, height, sides).rotateX(rx).rotateZ(rz).translate(x, y, z), material);
  // Caixa girada nos três eixos (galhos, tábuas caídas, placas tortas).
  add.tilt = (w, h, d, x, y, z, material, rx = 0, ry = 0, rz = 0) =>
    push(
      block(w, h, d).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z),
      material,
    );
  // Modelo do Blender: um material por faixa exportada em art/props.py.
  // `unfold` desdobra a lataria: o desgaste sobe pelas portas e segue pelo teto.
  add.figure = (name, x, y, z, yaw, materials, unfold = false) => {
    for (const { slot, geometry } of figureParts(name)) {
      const part = geometry.clone().rotateY(yaw).translate(x, y, z);
      if (unfold && (slot === 0 || slot === 3)) {
        const { position: p } = geometry.attributes, { uv } = part.attributes;
        for (let i = 0; i < uv.count; i++)
          uv.setXY(i, (p.getX(i) + p.getZ(i) * .45) * 1.3, (p.getY(i) + .93 - Math.abs(p.getZ(i))) * .46);
      }
      push(part, materials[slot]);
    }
  };

  if (!theme) {
    const office = {
        chair: mat(0x2c2d33),
        metal: mat(0x6c6e66, wear.steel),
        cabinet: mat(0x7d7a62, wear.steel),
        paperPile: mat(0xd6cfb4),
        warning: mat(0xd2a91e),
        tile: mat(0xa8a690),
        void: mat(0x0b0b08),
        waterJug: mat(0x6f8fa3),
        carton: mat(0x8a6a42, wear.steel),
      };
    for (const {x,z,side,roll} of furniture)
      officeProp(add, x, z, roll, office, side, HEIGHT);
  }
  if (theme) {
    const scatter = rng(977);
    // Leave room for mounted objects and the sight line from the trail.
    const reserved = new Set(SITES.map(([x,z]) => {
      const p = mountPoint(x,z);
      return [x-Math.round(Math.sin(p.yaw)),z-Math.round(Math.cos(p.yaw))].join(",");
    }));
    PLAN.forEach((row, z) =>
      [...row].forEach((v, x) => {
        const circuit = Math.abs((x * 73856093) ^ (z * 19349663));
        // Postes e luminárias encostam numa parede vizinha para não ficarem
        // no meio do caminho, onde não há colisão.
        const side = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(
          ([dx, dz]) => !free(x + dx, z + dz),
        );
        if (v === "." && (side || theme.freeLamp) && theme.lamp?.(x, z, circuit, true)) {
          lamps.push([center(x), center(z)]);
          theme.fixture(add, center(x), center(z), props, HEIGHT, side, x, z);
        }
        // The exit structure (or patrol car) owns this entire collision cell.
        if (x === wallX && z === wallZ) return;
        // Blender ensembles own their solid tile, without a second tree or prop.
        if (scenery.solids.has(x+","+z)) {
          if (theme.natural) {
            // Keep the edge of the solid tile legible under roots and snow.
            const edgeRandom = rng(x*1091+z*413);
            for (const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
              if (!free(x+dx,z+dz)) continue;
              for (const shift of [-1.16,0,1.16]) {
                const px = center(x)+1.36*dx+shift*dz;
                const pz = center(z)+1.36*dz+shift*dx;
                if (theme.snow) add.drift(.5,px,.052,pz,props.snowCap,1.65);
                else bush(add,px,pz,.34+.1*edgeRandom(),edgeRandom,props,false);
              }
            }
          }
          return;
        }
        const clear = reserved.has(x+","+z) ||
          (theme.natural && Math.abs(x-wallX)<=1 && Math.abs(z-wallZ)<=1);
        if (v === "#" && theme.natural) {
          const edges = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dz]) => free(x + dx, z + dz));
          // Blocos internos (sem caminho ao lado) ganham só uma árvore alta de silhueta.
          if (edges.length) thicket(add, x, z, scatter, props, theme.trees || (theme.snow ? "snow" : "mixed"), edges, clear);
          else if (scatter() < 0.6) thicket(add, x, z, scatter, props, theme.trees || (theme.snow ? "snow" : "mixed"), []);
        }
        if (v === "#" && theme.prop && !clear) {
          // Só decora blocos que fazem fronteira com o caminho.
          const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dz]) =>
            free(x + dx, z + dz),
          );
          if (edge || scatter() < 0.25)
            theme.prop(add, x, z, scatter, props, edge || null, HEIGHT);
        }
      }),
    );
  }
  const emergency = mat(0xdc9362);
  if(kind==="office"){
    const cabinet=mat(0x988e6b,wear.steel);
    const pane=new T.MeshBasicMaterial({color:0x94a795,transparent:true,opacity:.18,depthWrite:false});
    reception(add,{...props,cabinet,pane,bulb},
      text=>mat(0xffffff,sign(text,"#202f29","#eee0ae",384)));
    ceilingServices(add,{...props,cabinet,archiveSign:mat(0xffffff,sign("B  /  ARQUIVO","#203333","#decda4",480))});
  }
  PLAN.forEach((row, z) =>
    [...row].forEach((v, x) => {
      if (v !== "." || theme) return;
      const lx = center(x),
        lz = center(z);
      const maintenance = z >= 18,
        archive = !maintenance && x >= 16;
      const circuit = Math.abs((x * 73856093) ^ (z * 19349663));
      if (
        !special.includes(x + "," + z) &&
        circuit % (archive || maintenance ? 7 : 5) !== 0
      )
        return;
      lamps.push([lx, lz]);
      box(1.62, 0.055, 0.59, lx, HEIGHT - 0.035, lz, trim);
      for (const dz of [-0.15, 0, 0.15])
        box(
          1.48,
          0.024,
          0.105,
          lx,
          HEIGHT - 0.075,
          lz + dz,
          maintenance ? emergency : bulb,
        );
    }),
  );
  if(kind==="market"){
    // The sales floor extends over shelving cells, not just walkable ones.
    for(const [column] of aisles)for(const row of [14,15,16]){
      if(aisleLight(column,row)) lamps.push([center(column),center(row),.44]);
    }
    for(const column of chillers.filter(x=>x!==15)) lamps.push([center(column),19*TILE,.48]);
  }
  function surface(type, w, h, rx, ry, x, y, z, bucket = null) {
    const divisions = theme?.natural && type === "floor" ? 3 : 5;
    const geo = new T.PlaneGeometry(w, h, divisions, divisions);
    const reach = Math.sqrt(120) + Math.max(w, h) / 2;
    const nearby = lamps.filter(([lx, lz]) => Math.abs(lx - x) <= reach && Math.abs(lz - z) <= reach);
    geo.rotateX(rx);
    geo.rotateY(ry);
    geo.translate(x, y, z);
    const pos = geo.attributes.position,
      uv = geo.attributes.uv,
      colors = [];
    const normal = geo.attributes.normal;
    const nx = normal.getX(0),
      nz = normal.getZ(0);
    const maintenance = !theme && Math.floor((z + nz * 0.02) / TILE) >= 18;
    const archive =
      !theme && !maintenance && Math.floor((x + nx * 0.02) / TILE) >= 16;
    const tint = theme ? theme.tint : [1, 1, 1];
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i),
        py = pos.getY(i),
        pz = pos.getZ(i);
      let light = theme
        ? theme.baseLight
        : maintenance
          ? 0.052
          : archive
            ? 0.068
            : 0.085;
      for (const [lx, lz, strength=1] of nearby) {
        const dx = lx - px,
          dz = lz - pz,
          d2 = dx * dx + dz * dz;
        if (d2 > 120) continue;
        const incidence =
          type === "wall"
            ? Math.max(0.09, (dx * nx + dz * nz) / Math.sqrt(d2 + 0.1))
            : 0.89;
        light +=
          (strength * incidence * (type === "ceiling" ? 0.75 : 1.75)) /
          (1 + d2 * 0.23 + (HEIGHT - py) * 0.18);
      }
      // Oclusão de ambiente: escurece junto do chão, do teto e dos cantos,
      // como nas casas dos jogos de terror.
      const smooth = (e0, e1, v) => {
        const k = Math.min(1, Math.max(0, (v - e0) / (e1 - e0)));
        return k * k * (3 - 2 * k);
      };
      let ao = 1;
      if (type === "wall") {
        ao *= 0.5 + 0.5 * smooth(0, 0.85, py);
        if (!theme?.outdoor) ao *= 1 - 0.35 * smooth(HEIGHT - 0.7, HEIGHT, py);
      } else if (theme?.natural && type === "floor") {
        // Bake contact shadows at the edges of dense woods and buildings.
        // Sample in world space so adjacent tiles agree on shared vertices.
        const tx = Math.floor(px/TILE), tz = Math.floor(pz/TILE);
        let distance = 1.65;
        for (let j=tz-1; j<=tz+1; j++) for (let i=tx-1; i<=tx+1; i++) {
          const cell = PLAN[j]?.[i];
          if (cell !== "#" && cell !== "B") continue;
          const dx = Math.max(0, Math.abs(px-center(i))-TILE/2);
          const dz = Math.max(0, Math.abs(pz-center(j))-TILE/2);
          distance = Math.min(distance, Math.sqrt(dx*dx + dz*dz));
        }
        ao = .48 + .52*smooth(0,1.65,distance);
      } else if (!theme?.natural) {
        const lx = px - x,
          lz = pz - z,
          tx = Math.floor(x / TILE),
          tz = Math.floor(z / TILE);
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (free(tx + dx, tz + dz)) continue;
          const d = TILE / 2 - (dx * lx + dz * lz);
          ao *= 0.5 + 0.5 * smooth(0, 1.0, d);
        }
      }
      // Sparse pools of light in enclosed areas leave the intersections in shadow.
      const enclosed = !theme?.outdoor || theme.indoor?.(Math.floor(x / TILE), Math.floor(z / TILE));
      if (enclosed) light *= .66 + .17 * Math.cos(px * .46) * Math.sin(pz * .67);
      if(!theme && (type==="wall" || type==="ceiling")){
        // Uneven damp patches cross tile boundaries. Concentrate the stain
        // at the ceiling line with a feathered edge on the wallpaper.
        const drip=.45*Math.sin(px*.61+pz*.42)+.31*Math.cos(pz*1.24-px*.83)
          +.24*Math.sin(px*2.1+pz*2.8);
        ao*=1-.48*smooth(.41,.88,drip)*smooth(1.68,HEIGHT,py);
      }
      const value = ao * Math.min(1.22, light + 0.023 * Math.sin(px * 2 + pz * 0.6));
      colors.push(
        value * (archive ? 0.86 : 1.04) * tint[0],
        value * (maintenance ? 0.78 : 0.99) * tint[1],
        value * (maintenance ? 0.6 : archive ? 0.98 : 0.81) * tint[2],
      );
      const wallRepeat = theme ? theme.wallRepeat : maintenance || archive ? 1 : 2;
      const floorScale = theme ? theme.floorScale : 2.4;
      if (type === "wall") uv.setXY(i, (uv.getX(i)*w+(TILE-w)/2)*wallRepeat/TILE, py/HEIGHT);
      else
        uv.setXY(
          i,
          px / (type === "floor" ? floorScale : 1.2),
          pz / (type === "floor" ? floorScale : 1.2),
        );
    }
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    const finish =
      type === "wall" && maintenance
        ? "service"
        : type === "wall" && archive
          ? "archive"
          : type;
    const target = bucket || finish;
    (geos[target] ||= []).push(geo);
  }
  // Paredes do prédio (B) vistas de um bloco vizinho, e teto se for por dentro.
  function buildingShell(x, z) {
    const a = center(x), b = center(z), s = TILE / 2, wb = theme.wallBucket;
    if (theme.indoor?.(x, z)) surface("ceiling", TILE, TILE, Math.PI / 2, 0, a, HEIGHT, b);
    if (!wb) return;
    const isB = (tx, tz) => {
      if(kind==="market" && tx===x){
        if(tz===12 && windows.includes(x))return false;
        if(tz===19 && z===18 && chillers.includes(x))return false;
      }
      return PLAN[tz]?.[tx] === "B";
    };
    if (isB(x, z - 1)) surface("wall", TILE, HEIGHT, 0, 0, a, HEIGHT / 2, b - s, wb);
    if (isB(x, z + 1)) surface("wall", TILE, HEIGHT, 0, Math.PI, a, HEIGHT / 2, b + s, wb);
    if (isB(x - 1, z)) surface("wall", TILE, HEIGHT, 0, Math.PI / 2, a - s, HEIGHT / 2, b, wb);
    if (isB(x + 1, z)) surface("wall", TILE, HEIGHT, 0, -Math.PI / 2, a + s, HEIGHT / 2, b, wb);
  }
  PLAN.forEach((row, z) =>
    [...row].forEach((v, x) => {
      // Na mata o chão continua por baixo das árvores e não há paredes pintadas.
      const ground = theme?.floorType?.(x, z) || "floor";
      if (v === "C" && MAP.id !== "mercado") parkedCar(add, center(x), center(z), x, props, theme.snow);
      if (v !== "." && theme?.natural) {
        surface("floor", TILE, TILE, -Math.PI / 2, 0, center(x), 0, center(z), ground);
        // Balcão e prateleiras ficam dentro do prédio: precisam da parede e do teto.
        if (v !== "#" && v !== "B") buildingShell(x, z);
        return;
      }
      if (v !== "." && v !== "C") return;
      const a = center(x),
        b = center(z),
        s = TILE / 2;
      surface("floor", TILE, TILE, -Math.PI / 2, 0, a, 0, b, ground);
      if (theme?.natural) {
        // Paredes só onde há prédio (B); teto só dentro dele.
        buildingShell(x, z);
        return;
      }
      if (!theme?.outdoor)
        surface("ceiling", TILE, TILE, Math.PI / 2, 0, a, HEIGHT, b);
      if (PLAN[z - 1][x] === "#")
        surface("wall", TILE, HEIGHT, 0, 0, a, HEIGHT / 2, b - s);
      if (PLAN[z + 1][x] === "#")
        surface("wall", TILE, HEIGHT, 0, Math.PI, a, HEIGHT / 2, b + s);
      if (kind==="office" && x===booth.x && z===booth.z){
        // Split the west wall around the actual opening. The tile remains
        // solid for movement, pursuit and sound occlusion.
        const {width,sill,top}=booth, jamb=(TILE-width)/2;
        for(const side of [-1,1])
          surface("wall",jamb,HEIGHT,0,Math.PI/2,a-s,HEIGHT/2,b+side*(width+jamb)/2);
        surface("wall",width,sill,0,Math.PI/2,a-s,sill/2,b);
        surface("wall",width,HEIGHT-top,0,Math.PI/2,a-s,(top+HEIGHT)/2,b);
      } else if (PLAN[z][x - 1] === "#")
        surface("wall", TILE, HEIGHT, 0, Math.PI / 2, a - s, HEIGHT / 2, b);
      if (PLAN[z][x + 1] === "#")
        surface("wall", TILE, HEIGHT, 0, -Math.PI / 2, a + s, HEIGHT / 2, b);
    }),
  );
  if (!theme?.natural)
    wallMarks(scene, PLAN, (x,z) => free(x,z) || PLAN[z]?.[x] === "C", center, TILE, HEIGHT, canvasTexture, rng,
      kind==="office" ? receptionFaces : null);
  function placeSign(text, bg, fg, x, y, z, yaw, w, h) {
    panel(w, h, x, y, z, yaw, mat(0xbfbdb5,sign(text,bg,fg,384)));
  }
  if(kind==="market")powerLines(add,props.tire);
  theme?.special?.(add, PLAN, props, HEIGHT, placeSign);
  // Atendente do mercado: magro, pálido, boné, atrás do balcão. A cabeça
  // acompanha o jogador com atraso e às vezes vira de uma vez.
  const sliding = [];
  function syncDoors(doors) {
    doors.forEach((d, i) => d.panels.forEach((body, j) => {
      sliding[i * 2 + j].position.x = body.position.x;
    }));
  }
  let clerk = null, voice = 0, mouth = 0;
  if (MAP.id === "mercado") {
    const glass = new T.MeshPhongMaterial({
      color: 0x80b3b6, transparent: true, opacity: 0.29, depthWrite: false, shininess: 90,
    });
    for (const { x, z } of entrances) {
      const frame = new T.Group();
      frame.position.set(x, 0, z);
      scene.add(frame);
      function piece(parent, w, h, depth, dx, y, material) {
        const mesh = new T.Mesh(new T.BoxGeometry(w, h, depth), material);
        mesh.position.set(dx, y, 0);
        parent.add(mesh);
      }
      piece(frame, TILE, HEIGHT - 2.62, 0.31, 0, (HEIGHT + 2.62) / 2, props.counter);
      piece(frame, TILE, 0.09, 0.34, 0, 2.64, props.metal);
      piece(frame, 0.21, 0.07, 0.37, 0, 2.74, props.screen);
      for (const moving of [true, false]) for (const sign of [-1, 1]) {
        const panel = new T.Group();
        panel.position.set(x + sign * panelWidth * (moving ? 0.5 : 1.5), 0, z + (moving ? 0.1 : 0));
        scene.add(panel);
        if (moving) sliding.push(panel);
        piece(panel, panelWidth, 2.6, 0.018, 0, 1.3, glass);
        for (const edge of [-1, 1])
          piece(panel, 0.04, 2.6, 0.07, edge * (panelWidth / 2 - 0.02), 1.3, props.metal);
        piece(panel, panelWidth, 0.15, 0.07, 0, 0.075, props.metal);
        piece(panel, panelWidth, 0.095, 0.03, 0, 1.23, props.stripe);
        piece(panel, panelWidth, 0.027, 0.03, 0, 1.31, props.lineWhite);
      }
    }
    const k = PLAN.findIndex((row) => row.includes("K"));
    if (k >= 0) {
      const kx = PLAN[k].indexOf("K");
      clerk = new T.Group();
      clerk.position.set(center(kx) + 0.6, 0, center(k) + 0.95);
      // Modelado em art/props.py, com a luz do balcão gravada nas cores.
      const paint = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
      const torso = new T.Mesh(figureMesh("clerk").rotateY(Math.PI), paint);
      const head = new T.Group();
      head.position.set(0, 1.785, 0);
      head.scale.setScalar(1.12);
      const face = new T.Mesh(openMouth(figureMesh("clerkHead").rotateY(Math.PI)), paint);
      head.add(face);
      clerk.userData.face = face;
      clerk.add(torso, head);
      clerk.userData.torso = torso;
      // Um brilho fraco no fundo das órbitas.
      const glow = new T.MeshBasicMaterial({ color: 0xffe9b0, fog: false });
      const spark = new T.SphereGeometry(.0042, 8, 6);
      clerk.userData.eyes = [];
      for (const sx of [-.034, .034]) {
        const eye = new T.Mesh(spark, glow);
        eye.position.set(sx, .012, -.079);
        head.add(eye);
        clerk.userData.eyes.push(eye);
      }
      clerk.rotation.y = Math.PI;
      clerk.userData.head = head;
      scene.add(clerk);
    }
  }
  // Copas, galhos e toldos balançam; folhas e papéis soltos voam.
  if (theme)
    swayMaterials([
      props.pine,
      props.pineDark,
      props.pineSnow,
      props.snowCap,
      props.deadwood,
      props.ice,
      props.awningRed,
      props.awningBlue,
      props.tent,
      props.leaf,
      props.leafDark,
      props.needle,
      props.needleSnow,
    ]);
  for (const leaf of [props.leaf, props.leafDark, props.needle]) leafScatter(leaf);
  const leaves =
    kind === "forest"
      ? createLeaves(scene, {
          kind: "leaf",
          count: 165,
          free,
          tile: TILE,
          canvasTexture,
          palette: [0x7a4a1c, 0x5c3a18, 0x8f5d22, 0x4b4a22, 0x6b2f17],
        })
      : kind === "market"
        ? createLeaves(scene, {
            kind: "trash",
            count: 42,
            free: (x, z) => free(x,z) && !insideMarket(center(x),center(z)) &&
              !(x >= 7 && x <= 19 && z >= 8 && z <= 11),
            tile: TILE,
            canvasTexture,
            palette: [0xd8d0b8, 0xb9b098, 0x9a8f78],
          })
        : null;
  const footprints = kind === "snow" ? createFootprints(scene, canvasTexture) : null;
  let natureClock = performance.now(),
    lastEye = new T.Vector3();
  floorLitter(scene, MAP.theme.kind, PLAN, center, TILE, canvasTexture, rng);
  const flash = { value: 0 },
    lampOrigin = { value: new T.Vector3() },
    direction = { value: new T.Vector3() };
  const avatar = createPlayer();
  scene.add(avatar.root);
  // Materiais do cenário que escurecem quando a luz cai.
  const powered = [];
  // A small point light also reaches the skin, metal and other lit meshes.
  const flameLight=new T.PointLight(0xffad5a,0,4,1.45);
  scene.add(flameLight);
  const mainsLevel = { value: 1 };
  const lamp = { flashPower: flash, lampOrigin, mainsLevel };
  const lighting = groundLight(kind, boxes, PLAN[0].length*TILE, PLAN.length*TILE, lamp, reflection);
  for (const [type, list] of Object.entries(geos)) {
    if (!list.length) continue;
    const material = new T.MeshBasicMaterial({
      map: tex[type],
      vertexColors: true,
    });
    lighting.apply(material, type);
    addScenery(scene, material, list, multiDraw, ["wall","store","ceiling"].includes(type));
  }
  function panel(w, h, x, y, z, yaw, material) {
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), material);
    mesh.position.set(x, y, z);
    mesh.rotation.y = yaw;
    scene.add(mesh);
    return mesh;
  }
  // Na mata as páginas ficam pregadas num tronco no lugar da parede.
  function trunkBehind(p, radius = 0.32) {
    const bx = p.x - Math.sin(p.yaw) * (radius + 0.02),
      bz = p.z - Math.cos(p.yaw) * (radius + 0.02);
    add.cyl(radius, HEIGHT + 2, bx, (HEIGHT + 2) / 2, bz, props.bark, 0, 0, 12);
  }
  const pin = new T.CylinderGeometry(.012, .009, .013, 8).rotateX(Math.PI/2);
  const pinHead = mat(0x99291b);
  // Troncos, quadros e postes existem em todos os lugares possíveis. Os que não
  // recebem uma folha ficam vazios: é preciso chegar perto para saber.
  SITES.forEach(([x, z], i) => {
    const p = mountPoint(x, z);
    if (kind === "forest" && i !== 0 && i !== 7) trunkBehind(p);
    noteLandmark(add, p, kind, i, props, placeSign);
    if (p.partition) {
      box(0.95, 0.85, 0.055, p.x, 1.45, p.z - 0.045 * Math.cos(p.yaw), trim);
      box(0.87, 0.77, 0.012, p.x, 1.45, p.z - 0.012 * Math.cos(p.yaw), mat(0x786b4a));
      for (const side of [-1, 1]) {
        box(0.038, 1.05, 0.04, p.x + side * 0.38, 0.525, p.z - 0.05 * Math.cos(p.yaw), trim);
        box(0.07, 0.045, 0.38, p.x + side * 0.38, 0.024, p.z - 0.05 * Math.cos(p.yaw), trim);
      }
    }
  });
  const notes = PAGES.map((_, i) => {
    const sheet = new T.Mesh(
      curledPage(i),
      new T.MeshBasicMaterial({
        vertexColors: true,
        map: pageTexture(i, kind, canvasTexture),
        transparent: true,
        alphaTest: 0.1,
      }),
    );
    // A faint paper silhouette remains readable when the power cuts out.
    sheet.material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, lamp);
      shader.vertexShader = "varying vec3 sheetPos;\n" + shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nsheetPos=(modelMatrix*vec4(position,1.)).xyz;"
      );
      shader.fragmentShader = "varying vec3 sheetPos; uniform vec3 lampOrigin; uniform float flashPower, mainsLevel;\n" + flameGLSL +
        shader.fragmentShader.replace("#include <color_fragment>", `
          #include <color_fragment>
          vec3 ray = sheetPos - lampOrigin;
          vec3 glow = firelight(ray);
          // A narrow diffusion kernel under the paper fibres. Ink absorbs
          // most of the scattered light, preserving the pen strokes.
          vec2 stepUV=vec2(.005,.00375);
          vec3 spread=.25*(texture2D(map,vMapUv+vec2(stepUV.x,0.)).rgb+
                           texture2D(map,vMapUv-vec2(stepUV.x,0.)).rgb+
                           texture2D(map,vMapUv+vec2(0.,stepUV.y)).rgb+
                           texture2D(map,vMapUv-vec2(0.,stepUV.y)).rgb);
          vec3 fibres=sqrt(max(vec3(0.),spread*diffuseColor.rgb));
          diffuseColor.rgb=mix(diffuseColor.rgb,fibres,vec3(.14,.095,.054)*min(1.,glow.r));
          diffuseColor.rgb *= clamp(vec3(mainsLevel * .48) + glow*.65, .08, 1.12);
        `);
    };
    const tack = new T.Mesh(pin, pinHead);
    tack.position.set(0, .236, .009);
    sheet.add(tack);
    scene.add(sheet);
    return sheet;
  });
  // Três refis de fluido por mapa.
  const pack = lighterRefill();
  const batteries = Array.from({ length: 3 }, () => {
    const group = pack.clone();
    scene.add(group);
    return group;
  });
  // Coloca no cenário as páginas e os refis sorteados para a partida.
  const placeNotes = pages => notes.forEach((sheet, i) => {
    const p = mountPoint(...pages[i]);
    sheet.position.set(p.x, 1.5, p.z);
    // rotateZ trocaria yaw = 180° por um equivalente com y = 0, e o rastro de
    // sangue, que lê rotation.y, cairia do outro lado da parede.
    sheet.rotation.set(0, p.yaw, ((i % 3) - 1) * 0.045);
  });
  const home = layout();
  placeNotes(home.pages);
  const layTrails = bloodTrails(scene, notes, kind, canvasTexture, rng);
  function arrange(draw) {
    placeNotes(draw.pages);
    layTrails();
    batteries.forEach((group, i) => group.position.set(draw.batteries[i].x, 0.02, draw.batteries[i].z));
  }
  arrange(home);
  // Quadro elétrico: numa parede a meia distância do início, longe das páginas.
  const breaker = (() => {
    const [x, z] = breakerTile();
    const p = mountPoint(x, z);
    const box = new T.Group();
    const cabinet = new T.Mesh(new T.BoxGeometry(0.62, 0.86, 0.14), mat(0x838577, wear.steel));
    const lever = new T.Mesh(new T.BoxGeometry(0.08, 0.26, 0.08), mat(0x1d1d1b));
    const lamp = new T.Mesh(new T.BoxGeometry(0.07, 0.07, 0.05), mat(0x5cff7a));
    const label = new T.Mesh(
      new T.PlaneGeometry(0.5, 0.16),
      mat(0xffffff, sign("ENERGIA", "#c9a227", "#1b1b1a")),
    );
    const handle = new T.Mesh(new T.BoxGeometry(.17, .052, .076), mat(0xb34128));
    handle.position.set(0, .104, .055);
    lever.add(handle);
    lever.position.set(0, 0.06, 0.15);
    lamp.position.set(0.2, 0.3, 0.103);
    label.position.set(0, -0.28, 0.086);
    box.add(cabinet, breakerTrim(), lever, lamp, label);
    if (theme?.natural) {
      // Poste de madeira que segura o quadro.
      const px = p.x - Math.sin(p.yaw) * 0.2,
        pz = p.z - Math.cos(p.yaw) * 0.2;
      add.tilt(0.22, 2.4, 0.22, px, 1.2, pz, props.fence, 0, p.yaw, 0);
    }
    box.position.set(p.x, 1.35, p.z);
    box.rotation.y = p.yaw;
    box.translateZ(0.07);
    scene.add(box);
    return { x: p.x, z: p.z, yaw: p.yaw, lever, lamp };
  })();
  let poweredOn = true,
    flickerUntil = 0,
    flickering = false;
  function shade(scale) {
    mainsLevel.value = scale;
    for (const m of powered) {
      if (!m.userData.base) m.userData.base = m.color.clone();
      m.color.copy(m.userData.base).multiplyScalar(scale);
    }
  }
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  function flicker(dt) {
    if (!poweredOn) return;
    if (reducedMotion.matches) {
      if (flickering) shade(1);
      flickering = false;
      return;
    }
    const now = performance.now();
    if (!flickering && Math.random() < 1 - Math.pow(1 - 0.0035, dt * 60)) {
      flickering = true;
      flickerUntil = now + 60 + Math.random() * 260;
    }
    if (flickering) {
      if (now > flickerUntil) {
        flickering = false;
        shade(1);
      } else shade(Math.random() < 0.5 ? 0.45 : 0.8);
    }
  }
  function setPower(on) {
    poweredOn = on;
    sky?.(on);
    shade(on ? 1 : .18);
    flickering = false;
    for (const c of [scene.fog.color, scene.background]) {
      if (!c.base) c.base = c.clone();
      c.copy(c.base).multiplyScalar(on ? 1 : 0.25);
    }
    breaker.lamp.material.color.setHex(on ? 0x5cff7a : 0xff3b2f);
    breaker.lever.rotation.x = on ? 0 : 0.9;
  }
  if (kind !== "market") {
    exitDetails(add, door, props, kind, TILE, HEIGHT);
    const frame = serviceDoor();
    // Bake into world coordinates so the flame also reaches the door.
    frame.geometry.rotateY(door.yaw).translate(door.x,0,door.z);
    frame.material.dispose();
    frame.material = new T.MeshBasicMaterial({ vertexColors: true });
    lightProps(frame.material, lamp);
    scene.add(frame);
  }
  const ahead = new T.Vector3(Math.sin(door.yaw), 0, Math.cos(door.yaw));
  const across = new T.Vector3(Math.cos(door.yaw), 0, -Math.sin(door.yaw));
  function doorPart(w, h, y, depth, offset, material) {
    return panel(
      w,
      h,
      door.x + ahead.x * depth + across.x * offset,
      y,
      door.z + ahead.z * depth + across.z * offset,
      door.yaw,
      material,
    );
  }
  const exitSign = doorPart(
    kind === "market" ? .81 : 1.19,
    kind === "market" ? .3 : .263,
    kind === "market" ? 0.69 : 2.65,
    kind === "market" ? .025 : .048,
    0,
    mat(0xffffff, sign(MAP.exitLabel, kind === "market" ? "#504e3c" : "#164036", "#fff3ce", 384)),
  );
  const lockLight = kind !== "market" && doorPart(.116,.047,1.32,.139,-.96,mat(0xe74120));
  function showExitReady(ready) {
    if (lockLight) lockLight.material.color.setHex(!poweredOn ? 0x100e0b : ready ? 0x67ff86 : 0xff4824);
    exitSign.material.color.setHex(ready && (poweredOn || !lockLight) ? 0xabff9c : 0xffffff);
  }
  if (MAP.id === "nivel0") {
    intake(add, { ...props, cabinet: mat(0x938c70, wear.steel) }, breaker,
      text => mat(0xffffff,sign(text,"#21332e","#f4dc96",576)), scenery.walls);
  }
  const mirrored = new Set([props.sodium, props.canopy, props.stripe, props.pump, props.carRed,
    props.carBlue, props.pearl, props.drum, props.glass, props.pole, machinery]);
  for (const [material, list] of boxes) {
    if (!material.alphaTest && material !== props.sodium && material !== props.tube && material !== bulb && material !== props.shade)
      lightProps(material, lamp);
    else powered.push(material);
    addScenery(scene, material, list, multiDraw, mirrored.has(material));
  }
  const rotate = ["garage","office","snow"].includes(kind) ? motors(machinery) : null;
  const dust = kind==="snow" ? null : motes(scene,flash,lampOrigin,rng,kind);
  const { enemy, pose, formed } = createSlender();
  scene.add(enemy);
  const mist = slenderMist(scene, scene.fog.density, kind === "snow");
  // Only the blizzard uses falling points. Other maps keep their own
  // ground litter and leaves without a camera-relative particle veil.
  const snowfall = theme?.snow
    ? blizzard(scene, random, { count: 2600, size: .06, fall: 1.6, wind: 3.2, spread: 22 },
        new T.Vector4(center(wallX), center(wallZ), TILE / 2 + .23), flash, lampOrigin)
    : null;
  // A abertura do menu olha do ponto inicial para o corredor mais longo.
  const view = (() => {
    let best = [0, -1],
      bestLength = 0;
    for (const [dx, dz] of [[0, -1], [1, 0], [-1, 0], [0, 1]]) {
      let n = 0;
      while (n < 6 && free(SPAWN[0] + dx * (n + 1), SPAWN[1] + dz * (n + 1))) n++;
      if (n > bestLength) (bestLength = n), (best = [dx, dz]);
    }
    return { dir: best, length: Math.max(1, bestLength) };
  })();
  // Enquadra a figura à direita em telas largas e no alto em telas em pé, para o
  // título e os botões não ficarem por cima dela.
  function preview(time = 0, lookX = 0, lookY = 0) {
    avatar.root.visible = false;
    mist.reset();
    pose(0, 0, time);
    camera.fov = 69;
    const [dx, dz] = view.dir,
      reach = Math.min(view.length, 3);
    camera.position.set(
      center(SPAWN[0]) - dx * 1.2 + dz * 0.6,
      1.52,
      center(SPAWN[1]) - dz * 1.2 - dx * 0.6,
    );
    camera.lookAt(
      center(SPAWN[0] + dx * reach),
      1.65,
      center(SPAWN[1] + dz * reach),
    );
    const wide = camera.aspect > 1;
    camera.rotation.y += (wide ? 0.3 : 0) - lookX * 0.05 + Math.sin(time * 0.31) * 0.012;
    camera.rotation.x += (wide ? -0.02 : -0.24) - lookY * 0.03 + Math.sin(time * 0.47) * 0.007;
    camera.position.y += Math.sin(time * 0.9) * 0.012;
    camera.updateProjectionMatrix();
    enemy.position.set(
      center(SPAWN[0] + dx * reach) - dz * 0.8,
      0,
      center(SPAWN[1] + dz * reach) + dx * 0.8,
    );
    enemy.lookAt(camera.position.x, 0, camera.position.z);
    enemy.visible = true;
    flash.value = 0;
  }
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    renderer.setDrawingBufferSize(w, h, pixelRatio(w, h, devicePixelRatio, renderScale));
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    render();
  }
  function adapt(ms) {
    const next = sample(ms);
    if (next === renderScale) return;
    renderScale = next;
    const w = host.clientWidth, h = host.clientHeight;
    if (w && h) renderer.setDrawingBufferSize(w, h, pixelRatio(w, h, devicePixelRatio, next));
  }
  function render() {
    if (avatar.root.visible) avatar.wick.getWorldPosition(lampOrigin.value);
    else camera.getWorldPosition(lampOrigin.value);
    flameLight.position.copy(lampOrigin.value);
    flameLight.position.y+=.015;
    flameLight.intensity=flash.value*.011;
    camera.getWorldDirection(direction.value);
    const now = performance.now(),
      gap = (now - natureClock) / 1000,
      dt = Math.min(0.05, gap);
    natureClock = now;
    flicker(dt);
    rotate?.(dt,kind==="snow",poweredOn,reducedMotion.matches);
    dust?.(dt,reducedMotion.matches);
    const t = now / 1000;
    tickWind(t);
    snowfall?.(dt, t, gust(t), camera);
    if (gap > .5) mist.reset();
    formed.value = mist.update(enemy, dt, reducedMotion.matches);
    const eye = camera.position,
      stride = Math.hypot(eye.x - lastEye.x, eye.z - lastEye.z) / Math.max(dt, 0.001);
    lastEye.copy(eye);
    if (leaves) leaves.update(dt, t, eye, stride);
    if (footprints && avatar.root.visible) footprints.update(t, eye, camera.rotation.y);
    if (clerk) {
      clerk.userData.torso.scale.y = 1 + .004 * Math.sin(t * 1.4);
      // A boca abre depressa e fecha devagar; os olhos acendem com a voz.
      const { face, eyes } = clerk.userData;
      mouth += (voice - mouth) * Math.min(1, dt * (voice > mouth ? 26 : 9));
      face.morphTargetInfluences[0] = mouth;
      for (const eye of eyes) eye.scale.setScalar(1 + mouth * 1.5);
      const head = clerk.userData.head,
        dx = eye.x - clerk.position.x,
        dz = eye.z - clerk.position.z;
      // O corpo fica de frente para o balcão; só a cabeça segue, até demais.
      let want = Math.atan2(-dx, -dz) - clerk.rotation.y;
      want = Math.atan2(Math.sin(want), Math.cos(want));
      const snap = Math.sin(t * 0.37) > 0.97;
      head.rotation.y += (want - head.rotation.y) * (snap ? 1 : Math.min(1, dt * 1.5));
      head.rotation.x = -.16 * mouth;
      head.rotation.z = Math.sin(t * 0.8) * 0.12 + (Math.sin(t * 13) > 0.995 ? 0.5 : 0);
    }
    lighting.update(enemy, formed.value);
    reflection?.update(now, renderScale, poweredOn);
    renderer.render(scene, camera);
  }
  const aim = new T.Vector3();
  function illuminates(x, y, z) {
    aim.set(x,y,z).sub(camera.position);
    return facesThreat(aim.lengthSq(),aim.normalize().dot(direction.value),flash.value>0);
  }
  preview();
  new ResizeObserver(resize).observe(host);
  resize();
  return {
    camera,
    renderer,
    enemy,
    avatar,
    illuminates,
    pose,
    notes,
    batteries,
    arrange,
    breaker,
    setPower,
    door,
    showExitReady,
    flash,
    preview,
    render,
    syncDoors,
    speak(level) { voice = level; },
    adapt,
    renderTape: createTapePass(renderer, render, camera, lamp, kind),
    resize,
  };
}
