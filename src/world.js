import * as T from "three";
import { createTapePass } from "./tape.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  PLAN,
  TILE,
  HEIGHT,
  PAGES,
  EXIT,
  free,
  center,
  mountPoint,
} from "./level.js";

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
  return { wall, floor, ceiling };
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
      g.fillText(text, w / 2, h / 2);
    },
    false,
  );
}
function noteTexture(i) {
  return canvasTexture(
    192,
    256,
    (g, w, h) => {
      grain(g, w, h, [209, 199, 161], 19);
      g.strokeStyle = "#373328";
      g.lineWidth = 2;
      g.fillStyle = g.strokeStyle;
      g.font = "18px monospace";
      g.fillText("FOLHA " + String(i + 1).padStart(2, "0"), 17, 35);
      for (let j = 0; j < 14; j++) {
        const x = 24 + random() * 115,
          y = 137 + random() * 56;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + random() * 32, y - 4 - random() * 10);
        g.stroke();
      }
      g.lineWidth = 4;
      g.beginPath();
      g.ellipse(95, 82, 11, 17, 0, 0, 7);
      g.moveTo(95, 99);
      g.lineTo(94, 143);
      g.moveTo(76, 134);
      g.lineTo(87, 103);
      g.lineTo(104, 103);
      g.lineTo(116, 136);
      g.moveTo(94, 140);
      g.lineTo(83, 174);
      g.moveTo(94, 140);
      g.lineTo(104, 176);
      g.stroke();
      g.fillRect(20, 213, 90, 2);
      g.fillRect(20, 224, 143, 2);
    },
    false,
  );
}
function figure() {
  const g = new T.Group(),
    suit = new T.MeshBasicMaterial({ color: 0x11120f }),
    face = new T.MeshBasicMaterial({ color: 0xb5b29c });
  function joint(parent, x, y, z) {
    const pivot = new T.Group();
    pivot.position.set(x, y, z);
    parent.add(pivot);
    return pivot;
  }
  const limb = (a, b, r1, r2, mat = suit, parent = g) => {
    const from = new T.Vector3(...a),
      to = new T.Vector3(...b),
      v = to.clone().sub(from);
    const o = new T.Mesh(new T.CylinderGeometry(r2, r1, v.length(), 8), mat);
    o.position.copy(from.add(to).multiplyScalar(0.5));
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize());
    parent.add(o);
  };
  limb([0, 1.12, 0], [0, 2.02, 0], 0.17, 0.255);
  const shirt = new T.BufferGeometry();
  shirt.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      [-0.1, 2.02, 0.22, 0, 1.69, 0.24, 0.1, 2.02, 0.22],
      3,
    ),
  );
  g.add(
    new T.Mesh(
      shirt,
      new T.MeshBasicMaterial({ color: 0xb1afa3, side: T.DoubleSide }),
    ),
  );
  limb([0, 1.76, 0.245], [0, 2.018, 0.24], 0.018, 0.029);
  const limbs = [];
  for (const side of [-1, 1]) {
    const hip = joint(g, side * 0.13, 1.21, 0);
    const knee = joint(hip, side * 0.035, -0.6, 0.016);
    limb([0, 0, 0], [side * 0.035, -0.6, 0.016], 0.105, 0.068, suit, hip);
    limb([0, 0, 0], [side * 0.03, -0.55, -0.016], 0.068, 0.047, suit, knee);
    const foot = new T.Mesh(new T.SphereGeometry(1, 12, 8), suit);
    foot.scale.set(0.072, 0.055, 0.14);
    foot.position.set(side * 0.03, -0.55, 0.045);
    knee.add(foot);
    const shoulder = joint(g, side * 0.23, 1.99, 0);
    limb([0, 0, 0], [side * 0.11, -0.55, 0], 0.09, 0.058, suit, shoulder);
    limb(
      [side * 0.11, -0.55, 0],
      [side * 0.19, -1.05, 0.035],
      0.06,
      0.04,
      suit,
      shoulder,
    );
    limb(
      [side * 0.19, -1.05, 0.035],
      [side * 0.2, -1.17, 0.04],
      0.043,
      0.022,
      face,
      shoulder,
    );
    limbs.push({ hip, knee, shoulder, side });
  }
  // Taper the jaw and shade the blank face so its shape reads in close-up.
  const skull = new T.SphereGeometry(1, 64, 48);
  const vertices = skull.attributes.position;
  const skin = [];
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      y = vertices.getY(i),
      z = vertices.getZ(i);
    const jaw = 1 - 0.35 * Math.max(0, -y);
    const bridge =
      Math.exp(-x * x * 34 - (y + 0.08) ** 2 * 10) * Math.max(0, z);
    vertices.setXYZ(i, x * jaw, y, z * jaw + bridge * 0.085);
    const shade = Math.max(0.095, 0.35 + 0.47 * z + 0.23 * y - 0.35 * x);
    skin.push(shade * 0.86, shade * 0.81, shade * 0.69);
  }
  skull.setAttribute("color", new T.Float32BufferAttribute(skin, 3));
  const head = new T.Mesh(
    skull,
    new T.MeshBasicMaterial({ vertexColors: true }),
  );
  head.name = "head";
  head.position.y = 2.23;
  head.scale.set(0.14, 0.22, 0.14);
  g.add(head);
  limb([0, 1.98, 0], [0, 2.11, 0], 0.075, 0.078, face);
  function pose(phase, weight) {
    for (const { hip, knee, shoulder, side } of limbs) {
      const swing = Math.sin(phase) * side;
      hip.rotation.x = -swing * 0.39 * weight;
      knee.rotation.x = Math.max(0, -Math.cos(phase) * side) * 0.55 * weight;
      shoulder.rotation.x = swing * 0.23 * weight;
    }
  }
  return { enemy: g, pose };
}
export function createWorld(host) {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  host.append(renderer.domElement);
  const scene = new T.Scene();
  scene.background = new T.Color(0x272719);
  scene.fog = new T.FogExp2(0x252519, 0.045);
  const camera = new T.PerspectiveCamera(65, 1, 0.05, 86);
  camera.rotation.order = "YXZ";
  const tex = textures(),
    geos = { wall: [], floor: [], ceiling: [] },
    lamps = [];
  const mat = (color, map = null) => new T.MeshBasicMaterial({ color, map });
  const trim = mat(0x4a4938),
    bulb = mat(0xe1dfba);
  const boxes = new Map();
  function box(w, h, d, x, y, z, material) {
    const geo = new T.BoxGeometry(w, h, d).translate(x, y, z);
    if (!boxes.has(material)) boxes.set(material, []);
    boxes.get(material).push(geo);
  }
  const special = ["8,15", "9,12", "8,9", "8,6", "9,4"];
  PLAN.forEach((row, z) =>
    [...row].forEach((v, x) => {
      if (
        v !== "." ||
        (!special.includes(x + "," + z) && (x * 13 + z * 5) % 5 !== 0)
      )
        return;
      const lx = center(x),
        lz = center(z);
      lamps.push([lx, lz]);
      box(1.62, 0.055, 0.59, lx, HEIGHT - 0.035, lz, trim);
      for (const dz of [-0.15, 0, 0.15])
        box(1.48, 0.024, 0.105, lx, HEIGHT - 0.075, lz + dz, bulb);
    }),
  );
  function surface(type, w, h, rx, ry, x, y, z) {
    const geo = new T.PlaneGeometry(w, h, 4, 4);
    geo.rotateX(rx);
    geo.rotateY(ry);
    geo.translate(x, y, z);
    const pos = geo.attributes.position,
      uv = geo.attributes.uv,
      colors = [];
    const normal = geo.attributes.normal;
    const nx = normal.getX(0),
      nz = normal.getZ(0);
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i),
        py = pos.getY(i),
        pz = pos.getZ(i);
      let light = 0.095;
      for (const [lx, lz] of lamps) {
        const dx = lx - px,
          dz = lz - pz,
          d2 = dx * dx + dz * dz;
        if (d2 > 120) continue;
        const incidence =
          type === "wall"
            ? Math.max(0.09, (dx * nx + dz * nz) / Math.sqrt(d2 + 0.1))
            : 0.89;
        light +=
          (incidence * (type === "ceiling" ? 0.75 : 1.75)) /
          (1 + d2 * 0.23 + (HEIGHT - py) * 0.18);
      }
      const value = Math.min(1.22, light + 0.023 * Math.sin(px * 2 + pz * 0.6));
      colors.push(value * 1.04, value * 0.99, value * 0.81);
      if (type === "wall") uv.setXY(i, uv.getX(i) * 2, uv.getY(i));
      else
        uv.setXY(
          i,
          px / (type === "floor" ? 2.4 : 1.2),
          pz / (type === "floor" ? 2.4 : 1.2),
        );
    }
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    geos[type].push(geo);
  }
  PLAN.forEach((row, z) =>
    [...row].forEach((v, x) => {
      if (v !== ".") return;
      const a = center(x),
        b = center(z),
        s = TILE / 2;
      surface("floor", TILE, TILE, -Math.PI / 2, 0, a, 0, b);
      surface("ceiling", TILE, TILE, Math.PI / 2, 0, a, HEIGHT, b);
      if (!free(x, z - 1))
        surface("wall", TILE, HEIGHT, 0, 0, a, HEIGHT / 2, b - s);
      if (!free(x, z + 1))
        surface("wall", TILE, HEIGHT, 0, Math.PI, a, HEIGHT / 2, b + s);
      if (!free(x - 1, z))
        surface("wall", TILE, HEIGHT, 0, Math.PI / 2, a - s, HEIGHT / 2, b);
      if (!free(x + 1, z))
        surface("wall", TILE, HEIGHT, 0, -Math.PI / 2, a + s, HEIGHT / 2, b);
    }),
  );
  const flash = { value: 0 },
    direction = { value: new T.Vector3() };
  for (const [type, list] of Object.entries(geos)) {
    const material = new T.MeshBasicMaterial({
      map: tex[type],
      vertexColors: true,
    });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.flashPower = flash;
      shader.uniforms.flashDirection = direction;
      shader.vertexShader =
        "varying vec3 lampPosition;\n" +
        shader.vertexShader.replace(
          "#include <worldpos_vertex>",
          "#include <worldpos_vertex>\nlampPosition=(modelMatrix*vec4(transformed,1.)).xyz;",
        );
      shader.fragmentShader =
        "varying vec3 lampPosition; uniform float flashPower; uniform vec3 flashDirection;\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `vec3 paperColor=diffuseColor.rgb;
        #include <color_fragment>
        vec3 delta=lampPosition-cameraPosition;
        float cone=smoothstep(.83,.975,dot(normalize(delta),flashDirection));
        diffuseColor.rgb+=paperColor*vec3(1.,.97,.84)*flashPower*cone/(1.+dot(delta,delta)*.09);`,
        );
    };
    scene.add(new T.Mesh(mergeGeometries(list), material));
    list.forEach((g) => g.dispose());
  }
  function panel(w, h, x, y, z, yaw, material) {
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), material);
    mesh.position.set(x, y, z);
    mesh.rotation.y = yaw;
    scene.add(mesh);
    return mesh;
  }
  const notes = PAGES.map(([x, z], i) => {
    const p = mountPoint(x, z);
    if (p.partition) {
      box(0.95, 0.85, 0.055, p.x, 1.45, p.z - 0.045, trim);
      box(0.87, 0.77, 0.012, p.x, 1.45, p.z - 0.012, mat(0x786b4a));
      for (const side of [-1, 1]) {
        box(0.038, 1.05, 0.04, p.x + side * 0.38, 0.525, p.z - 0.05, trim);
        box(0.07, 0.045, 0.38, p.x + side * 0.38, 0.024, p.z - 0.05, trim);
      }
    }
    const sheet = panel(
      0.38,
      0.51,
      p.x,
      1.5,
      p.z,
      p.yaw,
      mat(0xe1d9b9, noteTexture(i)),
    );
    sheet.rotateZ(((i % 3) - 1) * 0.045);
    return sheet;
  });
  const door = mountPoint(...EXIT);
  panel(1.22, 2.4, door.x, 1.2, door.z, door.yaw, mat(0x312f24));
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
  doorPart(1.05, 2.31, 1.155, 0.015, 0, mat(0x595643));
  doorPart(0.23, 0.06, 0.98, 0.04, 0.35, mat(0xc2b99b));
  const exitSign = doorPart(
    0.81,
    0.3,
    2.65,
    0.025,
    0,
    mat(0xffffff, sign("SAÍDA", "#504e3c", "#e3dcae")),
  );
  for (const [material, list] of boxes) {
    scene.add(new T.Mesh(mergeGeometries(list), material));
    list.forEach((g) => g.dispose());
  }
  const { enemy, pose } = figure();
  scene.add(enemy);
  const shadowMap = canvasTexture(
    64,
    64,
    (ctx, w, h) => {
      const gradient = ctx.createRadialGradient(
        w / 2,
        h / 2,
        0,
        w / 2,
        h / 2,
        w / 2,
      );
      gradient.addColorStop(0, "rgba(12,12,7,.65)");
      gradient.addColorStop(1, "rgba(12,12,7,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);
    },
    false,
  );
  const shadow = new T.Mesh(
    new T.PlaneGeometry(1.3, 0.85),
    new T.MeshBasicMaterial({
      map: shadowMap,
      transparent: true,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  enemy.add(shadow);
  function preview() {
    pose(0, 0);
    camera.fov = 69;
    camera.position.set(center(8) - 0.65, 1.52, center(15) + 0.9);
    camera.lookAt(center(8) + 2.7, 1.7, center(12));
    camera.updateProjectionMatrix();
    enemy.position.set(center(9) - 0.7, 0, center(12) + 0.7);
    enemy.lookAt(camera.position.x, 0, camera.position.z);
    enemy.visible = true;
    flash.value = 0;
  }
  function resize() {
    const w = host.clientWidth,
      h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    render();
  }
  function render() {
    camera.getWorldDirection(direction.value);
    renderer.render(scene, camera);
  }
  preview();
  new ResizeObserver(resize).observe(host);
  resize();
  return {
    camera,
    renderer,
    enemy,
    pose,
    notes,
    door,
    exitSign,
    flash,
    preview,
    renderTape: createTapePass(renderer, render),
    resize,
  };
}
