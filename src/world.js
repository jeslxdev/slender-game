import { createSlender } from "./slender.js";
import { createPlayer } from "./player.js";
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
  return { wall, floor, ceiling, archive, service };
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
export function createWorld(host) {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  host.append(renderer.domElement);
  const scene = new T.Scene();
  scene.background = new T.Color(0x272719);
  scene.fog = new T.FogExp2(0x252519, 0.055);
  scene.add(new T.HemisphereLight(0xfff0cb, 0x635b44, 1.45));
  const rim = new T.DirectionalLight(0xfff0d7, 2.15);
  rim.position.set(-4, 7, -3);
  scene.add(rim);
  const camera = new T.PerspectiveCamera(65, 1, 0.05, 86);
  camera.rotation.order = "YXZ";
  const tex = textures(),
    geos = { wall: [], floor: [], ceiling: [], archive: [], service: [] },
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
  const special = ["8,15", "9,13", "8,10", "20,4", "4,19"];
  const emergency = mat(0xdc9362),
    pipe = mat(0x575344);
  PLAN.forEach((row, z) =>
    [...row].forEach((v, x) => {
      if (v !== ".") return;
      const lx = center(x),
        lz = center(z);
      const maintenance = z >= 18,
        archive = !maintenance && x >= 16;
      if (maintenance) {
        // Suspended parallel service pipes follow the accessible floor.
        for (const offset of [-0.76, -0.52]) {
          box(0.1, 0.1, TILE, lx + offset, HEIGHT - 0.18, lz, pipe);
        }
        box(0.5, 0.055, 0.08, lx - 0.64, HEIGHT - 0.24, lz, trim);
      }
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
    const maintenance = Math.floor((z + nz * 0.02) / TILE) >= 18;
    const archive = !maintenance && Math.floor((x + nx * 0.02) / TILE) >= 16;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i),
        py = pos.getY(i),
        pz = pos.getZ(i);
      let light = maintenance ? 0.052 : archive ? 0.068 : 0.085;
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
      colors.push(
        value * (archive ? 0.86 : 1.04),
        value * (maintenance ? 0.78 : 0.99),
        value * (maintenance ? 0.6 : archive ? 0.98 : 0.81),
      );
      if (type === "wall")
        uv.setXY(i, uv.getX(i) * (maintenance || archive ? 1 : 2), uv.getY(i));
      else
        uv.setXY(
          i,
          px / (type === "floor" ? 2.4 : 1.2),
          pz / (type === "floor" ? 2.4 : 1.2),
        );
    }
    geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    const finish =
      type === "wall" && maintenance
        ? "service"
        : type === "wall" && archive
          ? "archive"
          : type;
    geos[finish].push(geo);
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
    lampOrigin = { value: new T.Vector3() },
    direction = { value: new T.Vector3() };
  const avatar = createPlayer();
  scene.add(avatar.root);
  for (const [type, list] of Object.entries(geos)) {
    const material = new T.MeshBasicMaterial({
      map: tex[type],
      vertexColors: true,
    });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.flashPower = flash;
      shader.uniforms.flashDirection = direction;
      shader.uniforms.lampOrigin = lampOrigin;
      shader.vertexShader =
        "varying vec3 lampPosition;\n" +
        shader.vertexShader.replace(
          "#include <worldpos_vertex>",
          "#include <worldpos_vertex>\nlampPosition=(modelMatrix*vec4(transformed,1.)).xyz;",
        );
      shader.fragmentShader =
        "varying vec3 lampPosition; uniform float flashPower; uniform vec3 lampOrigin; uniform vec3 flashDirection;\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `vec3 paperColor=diffuseColor.rgb;
        #include <color_fragment>
        vec3 delta=lampPosition-lampOrigin;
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
  const { enemy, pose } = createSlender();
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
    avatar.root.visible = false;
    pose(0, 0);
    camera.fov = 69;
    camera.position.set(center(8) - 0.65, 1.52, center(15) + 0.9);
    camera.lookAt(center(8) + 1.8, 1.65, center(13));
    camera.updateProjectionMatrix();
    enemy.position.set(center(9) - 0.9, 0, center(13) + 1.6);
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
    if (avatar.root.visible) {
      avatar.lens.getWorldPosition(lampOrigin.value);
      avatar.lens.getWorldDirection(direction.value).negate();
    } else {
      camera.getWorldPosition(lampOrigin.value);
      camera.getWorldDirection(direction.value);
    }
    renderer.render(scene, camera);
  }
  const aim = new T.Vector3();
  function illuminates(x, y, z) {
    aim.set(x, y, z).sub(lampOrigin.value);
    return (
      flash.value > 0 &&
      aim.lengthSq() < 121 &&
      aim.normalize().dot(direction.value) > 0.9
    );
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
    door,
    exitSign,
    flash,
    preview,
    renderTape: createTapePass(renderer, render),
    resize,
  };
}
