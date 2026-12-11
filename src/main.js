import "./style.css";
import { createWorld } from "./world.js";
import { soundSystem } from "./audio.js";
import { playCapture } from "./capture.js";
import {
  PLAN,
  TILE,
  SPAWN,
  PAGES,
  free,
  center,
  pathBetween,
} from "./level.js";

const $ = (id) => document.getElementById(id);
const shapes = {
  volume:
    '<path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6"/>',
  folder: '<path d="M3 6h6l2 2h10v11H3z"/>',
  pages: '<path d="M7 3h8l4 4v13H7zM15 3v5h4M4 7v15h11M10 12h6m-6 4h4"/>',
  play: '<path d="m7 4 13 8-13 8z" fill="currentColor" stroke="none"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  keyboard:
    '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M5 9h2m2 0h2m2 0h2m2 0h2M5 12h2m2 0h2m2 0h2m2 0h2M8 15h8"/>',
  signal: '<path d="M3 19v-3m5 3v-7m5 7V8m5 11V4" stroke-width="3"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="3"/>',
  run: '<circle cx="15" cy="4" r="2"/><path d="m6 11 4-4 4 1 3 5h4m-8-5-3 6 4 3v5m-4-9-4 7H2"/>',
  light: '<path d="M6 3h12l-2 6-2 2v10h-4V11L8 9zM8 7h8"/>',
};
const icon = (name) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  shapes[name] +
  "</svg>";
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => (el.innerHTML = icon(el.dataset.icon)));
const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};
function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* Storage may be unavailable in private sessions. */
  }
}
const stored = read("limiar.archive", []),
  found = new Set(
    Array.isArray(stored)
      ? stored.filter((i) => Number.isInteger(i) && i >= 0 && i < PAGES.length)
      : [],
  );
const sound = soundSystem();
let audible = read("limiar.audio", true) !== false;
let mode = "menu",
  world,
  session,
  near = null,
  raf = 0,
  last = 0,
  noticeUntil = 0,
  dialogKind = "";
const keys = new Set(),
  touch = { x: 0, y: 0, run: false },
  viewport = $("viewport"),
  game = $("game"),
  dialog = $("dialog");
const isTouch = () => matchMedia("(pointer:coarse)").matches;
function setSound() {
  sound.set(audible);
  sound.level(mode === "playing");
  $("sound").innerHTML =
    icon(audible ? "volume" : "mute") +
    "<span>Áudio " +
    (audible ? "ligado" : "desligado") +
    "</span>";
  $("sound").setAttribute("aria-pressed", String(audible));
  $("sound").ariaLabel = audible ? "Desligar áudio" : "Ligar áudio";
}
setSound();
$("sound").onclick = () => {
  audible = !audible;
  save("limiar.audio", audible);
  setSound();
};
function archive() {
  $("archive-num").textContent = String(found.size).padStart(2, "0");
  $("archive-count").textContent = found.size + " / 8 RECUPERADAS";
  $("records").replaceChildren(
    ...PAGES.map((p, i) => {
      const el = document.createElement("article"),
        known = found.has(i);
      el.className = "record" + (known ? " found" : "");
      el.innerHTML =
        "<small>FOLHA / " +
        String(i + 1).padStart(2, "0") +
        "</small><h3>" +
        (known ? p[2] : "Desconhecida") +
        "</h3><p>" +
        (known ? p[3] : "Aguardando recuperação.") +
        "</p>";
      return el;
    }),
  );
}
function tab(name) {
  if (mode !== "menu") return;
  $("terminal").hidden = name !== "terminal";
  $("archive").hidden = name !== "archive";
  document.querySelectorAll(".tab").forEach((b) => {
    b.classList.toggle("active", b.dataset.tab === name);
    b.setAttribute("aria-current", b.dataset.tab === name ? "page" : "false");
  });
  if (name === "terminal") world?.resize();
}
document
  .querySelectorAll(".tab")
  .forEach((b) => (b.onclick = () => tab(b.dataset.tab)));
document.querySelector(".brand").onclick = (e) => {
  e.preventDefault();
  tab("terminal");
};
archive();
function show(kind, title, html, actions) {
  dialogKind = kind;
  $("dialog-title").textContent = title;
  $("dialog-body").innerHTML = html;
  $("dialog-actions").replaceChildren();
  for (const [i, [label, fn]] of actions.entries()) {
    const b = document.createElement("button");
    b.className = i ? "secondary" : "primary";
    b.textContent = label;
    b.onclick = fn;
    $("dialog-actions").append(b);
  }
  $("close").hidden = kind === "result";
  if (!dialog.open) dialog.showModal();
  $("dialog-actions").firstElementChild?.focus();
}
const controls = isTouch()
  ? [
      ["Mover", "Controle esquerdo"],
      ["Olhar", "Arrastar a tela"],
      ["Coletar / sair", "Tocar na ação"],
      ["Correr", "Segurar corrida"],
      ["Lanterna", "Botão de luz"],
    ]
  : [
      ["Mover", "W A S D"],
      ["Olhar", "Mouse / setas ← →"],
      ["Correr", "Shift"],
      ["Coletar / abrir", "E"],
      ["Lanterna", "F"],
      ["Pausar", "Esc / P"],
    ];
$("show-controls").onclick = () =>
  show(
    "controls",
    "Controles",
    controls
      .map(
        ([a, b]) => '<div class="keyrow">' + a + "<kbd>" + b + "</kbd></div>",
      )
      .join(""),
    [["Entendido", () => dialog.close()]],
  );
function closeDialog() {
  if (dialogKind === "pause") resume();
  else if (dialogKind !== "result") dialog.close();
}
$("close").onclick = closeDialog;
dialog.addEventListener("cancel", (e) => {
  e.preventDefault();
  closeDialog();
});
function getWorld() {
  if (!world) world = createWorld(viewport);
  return world;
}
function graphicsError() {
  show(
    "error",
    "Vídeo indisponível",
    "<p>O navegador precisa de WebGL 2 para abrir a câmera. Ative a aceleração gráfica ou abra o jogo em outro navegador.</p>",
    [["Voltar", () => dialog.close()]],
  );
}
try {
  getWorld();
} catch {
  viewport.classList.add("unavailable");
}
const timeStart = performance.now();
function stamp(t) {
  return [Math.floor(t / 3600), Math.floor(t / 60) % 60, Math.floor(t) % 60]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
}
setInterval(() => {
  if (mode === "menu")
    $("timecode").textContent = stamp((performance.now() - timeStart) / 1000);
}, 1000);
function clearInput() {
  keys.clear();
  touch.x = touch.y = 0;
  touch.run = false;
  $("stick").firstElementChild.style.transform = "";
}
function lock() {
  if (isTouch() || !game.requestPointerLock) return;
  try {
    const p = game.requestPointerLock();
    p?.catch(() => {});
  } catch {
    /* Drag or arrow keys also control the camera. */
  }
}
function unlock() {
  if (document.pointerLockElement === game) document.exitPointerLock();
}
function note(msg, seconds = 3) {
  $("notice").textContent = msg;
  noticeUntil = performance.now() + seconds * 1000;
}
function counter() {
  const n = session.pages.size;
  $("page-count").textContent = String(n).padStart(2, "0") + " / 08 PÁGINAS";
}
function start() {
  if (dialog.open) dialog.close();
  try {
    getWorld();
  } catch {
    graphicsError();
    return;
  }
  session = {
    x: center(SPAWN[0]),
    z: center(SPAWN[1]),
    yaw: 0,
    pitch: 0,
    energy: 1,
    spent: false,
    pages: new Set(),
    light: true,
    time: 0,
    step: 0,
    enemyX: center(1),
    enemyZ: center(1),
    hunt: false,
    path: [],
    gaze: 0,
    grace: 0,
  };
  world.notes.forEach((m) => (m.visible = true));
  world.enemy.visible = false;
  world.exitSign.material.color.setHex(0xffffff);
  world.camera.fov = 68;
  world.camera.updateProjectionMatrix();
  near = null;
  clearInput();
  counter();
  $("lamp-state").textContent = "LANTERNA LIGADA";
  document.body.classList.add("playing");
  game.classList.remove("captured", "blackout");
  game.inert = false;
  game.hidden = false;
  game.prepend(viewport);
  world.resize();
  mode = "playing";
  sound.wake();
  sound.level(true);
  lock();
  note("Recupere as 8 páginas e volte à porta de saída.", 5);
  run();
}
$("start").onclick = start;
function pause() {
  if (mode !== "playing") return;
  mode = "paused";
  cancelAnimationFrame(raf);
  clearInput();
  unlock();
  sound.level(false);
  show(
    "pause",
    "Gravação pausada",
    "<p>" +
      session.pages.size +
      " de 8 páginas recuperadas nesta exploração.</p>",
    [
      ["Continuar exploração", resume],
      ["Encerrar e voltar ao terminal", menu],
    ],
  );
}
function resume() {
  if (mode !== "paused") return;
  dialog.close();
  mode = "playing";
  clearInput();
  sound.level(true);
  lock();
  run();
}
function menu() {
  mode = "menu";
  cancelAnimationFrame(raf);
  unlock();
  clearInput();
  sound.level(false);
  if (dialog.open) dialog.close();
  $("feed").prepend(viewport);
  game.hidden = true;
  game.classList.remove("captured", "blackout");
  game.inert = false;
  document.body.classList.remove("playing");
  world.notes.forEach((m) => (m.visible = true));
  world.preview();
  tab("terminal");
  archive();
  $("start").focus();
}
function finish(win) {
  mode = "ended";
  cancelAnimationFrame(raf);
  unlock();
  sound.level(false);
  clearInput();
  show(
    "result",
    win ? "Saída encontrada" : "Sinal perdido",
    "<p>" +
      (win
        ? "Você abriu a porta e saiu do Nível 0."
        : "A figura alcançou você. A gravação termina aqui.") +
      '</p><div class="keyrow">Páginas recuperadas<kbd>' +
      session.pages.size +
      ' / 8</kbd></div><div class="keyrow">Tempo de exploração<kbd>' +
      stamp(session.time) +
      "</kbd></div>",
    [
      ["Nova exploração", start],
      ["Voltar ao terminal", menu],
    ],
  );
}
$("pause").onclick = pause;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
});
window.addEventListener("blur", pause);
document.addEventListener("pointerlockchange", () => {
  if (!document.pointerLockElement && mode === "playing") pause();
});
function walkable(x, z) {
  const r = 0.24;
  return (
    [-r, r].every((dx) =>
      [-r, r].every((dz) =>
        free(Math.floor((x + dx) / TILE), Math.floor((z + dz) / TILE)),
      ),
    ) &&
    world.notes.every(
      (m, i) =>
        !mountBlock[i] ||
        Math.abs(x - m.position.x) > 0.63 ||
        Math.abs(z - m.position.z) > 0.31,
    )
  );
}
const mountBlock = PAGES.map(([x, z]) =>
  [
    [0, -1],
    [1, 0],
    [-1, 0],
    [0, 1],
  ].every(([dx, dz]) => free(x + dx, z + dz)),
);
function look(dx, dy) {
  const s = session;
  s.yaw -= dx * 0.0026;
  s.pitch = Math.max(-1.15, Math.min(1.15, s.pitch - dy * 0.0024));
}
let drag = null,
  stickId = null;
game.addEventListener("pointerdown", (e) => {
  if (
    mode !== "playing" ||
    e.target.closest("button,#stick") ||
    document.pointerLockElement
  )
    return;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  game.setPointerCapture(e.pointerId);
});
document.addEventListener("pointermove", (e) => {
  if (mode !== "playing") return;
  if (document.pointerLockElement === game) {
    look(e.movementX, e.movementY);
    return;
  }
  if (drag?.id === e.pointerId) {
    look(e.clientX - drag.x, e.clientY - drag.y);
    drag.x = e.clientX;
    drag.y = e.clientY;
  }
});
function stickMove(e) {
  const r = $("stick").getBoundingClientRect(),
    dx = e.clientX - r.left - r.width / 2,
    dy = e.clientY - r.top - r.height / 2,
    k = Math.max(26, Math.hypot(dx, dy));
  touch.x = dx / k;
  touch.y = dy / k;
  $("stick").firstElementChild.style.transform =
    "translate(" + touch.x * 24 + "px," + touch.y * 24 + "px)";
}
$("stick").onpointerdown = (e) => {
  stickId = e.pointerId;
  $("stick").setPointerCapture(e.pointerId);
  stickMove(e);
};
$("stick").onpointermove = (e) => {
  if (stickId === e.pointerId) stickMove(e);
};
function lift(e) {
  if (drag?.id === e.pointerId) drag = null;
  if (stickId === e.pointerId) {
    stickId = null;
    touch.x = touch.y = 0;
    $("stick").firstElementChild.style.transform = "";
  }
}
document.addEventListener("pointerup", lift);
document.addEventListener("pointercancel", lift);
$("touch-run").onpointerdown = (e) => {
  touch.run = true;
  e.currentTarget.setPointerCapture(e.pointerId);
};
$("touch-run").onlostpointercapture = () => (touch.run = false);
function light() {
  session.light = !session.light;
  $("lamp-state").textContent =
    "LANTERNA " + (session.light ? "LIGADA" : "DESLIGADA");
}
$("touch-light").onclick = light;
document.addEventListener("keydown", (e) => {
  if (mode !== "playing") return;
  if (
    [
      "Tab",
      "ArrowLeft",
      "ArrowRight",
      "ArrowUp",
      "ArrowDown",
      "Space",
      "KeyE",
      "Escape",
    ].includes(e.code)
  )
    e.preventDefault();
  keys.add(e.code);
  if (e.repeat) return;
  if (e.code === "KeyF") light();
  if (e.code === "KeyE") interact();
  if (e.code === "KeyP" || e.code === "Escape") pause();
});
document.addEventListener("keyup", (e) => keys.delete(e.code));
function tile(x, z) {
  return [Math.floor(x / TILE), Math.floor(z / TILE)];
}
function relocate() {
  const s = session,
    pt = tile(s.x, s.z),
    choices = [];
  PLAN.forEach((row, z) =>
    [...row].forEach((c, x) => {
      const d = Math.hypot(x - pt[0], z - pt[1]);
      if (c === "." && d >= 4 && d <= 7) choices.push([x, z]);
    }),
  );
  const [x, z] = choices[Math.floor(Math.random() * choices.length)];
  s.enemyX = center(x);
  s.enemyZ = center(z);
  s.path = [];
  s.gaze = 0;
  s.grace = 2.5;
}
function clearSight(ax, az, bx, bz) {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.35);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (!free(...tile(ax + (bx - ax) * t, az + (bz - az) * t))) return false;
  }
  return true;
}
function chase(dt) {
  const s = session;
  if (!s.hunt) return;
  const e = world.enemy,
    dx = s.x - s.enemyX,
    dz = s.z - s.enemyZ,
    d = Math.hypot(dx, dz);
  const watching =
    s.light &&
    d < 11 &&
    d > 0.01 &&
    (dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw)) / d > 0.9 &&
    Math.abs(s.pitch) < 0.5 &&
    clearSight(s.x, s.z, s.enemyX, s.enemyZ);
  s.gaze = watching ? s.gaze + dt : 0;
  s.grace = Math.max(0, s.grace - dt);
  if (s.gaze > 1.1) {
    relocate();
    sound.tone(74, 0.4, 0.24);
    note("A figura recuou.", 2);
  } else if (
    d < 0.75 &&
    s.grace <= 0 &&
    clearSight(s.x, s.z, s.enemyX, s.enemyZ)
  ) {
    mode = "captured";
    cancelAnimationFrame(raf);
    clearInput();
    unlock();
    game.inert = true;
    game.classList.add("captured");
    e.visible = true;
    e.position.set(s.enemyX, 0, s.enemyZ);
    e.lookAt(s.x, 0, s.z);
    playCapture(world, game, sound, () => finish(false));
    return;
  } else if (!watching && s.grace <= 0) {
    const et = tile(s.enemyX, s.enemyZ),
      pt = tile(s.x, s.z);
    if (!s.path.length) s.path = pathBetween(et, pt).slice(0, 1);
    let target = s.path[0]?.map(center);
    if (et[0] === pt[0] && et[1] === pt[1]) {
      target = [s.x, s.z];
      s.path = [];
    }
    if (target) {
      const tx = target[0] - s.enemyX,
        tz = target[1] - s.enemyZ,
        len = Math.hypot(tx, tz),
        step = Math.min(len, (1.3 + s.pages.size * 0.19) * dt);
      if (len > 0.001) {
        const xx = s.enemyX + (tx / len) * step,
          zz = s.enemyZ + (tz / len) * step;
        if (free(...tile(xx, zz))) {
          s.enemyX = xx;
          s.enemyZ = zz;
        }
      }
      if (len <= step + 0.005) s.path.shift();
    }
  }
  e.visible = true;
  e.position.set(s.enemyX, 0, s.enemyZ);
  e.lookAt(s.x, 0, s.z);
}
function targeting() {
  const s = session,
    targets = world.notes
      .map((m, i) => ({ x: m.position.x, z: m.position.z, id: i }))
      .filter((p) => !s.pages.has(p.id));
  targets.push({ ...world.door, id: "exit" });
  near = null;
  let best = 2.25;
  for (const p of targets) {
    const dx = p.x - s.x,
      dz = p.z - s.z,
      d = Math.hypot(dx, dz);
    if (
      d < best &&
      (-Math.sin(s.yaw) * dx - Math.cos(s.yaw) * dz) / Math.max(0.01, d) >
        0.43 &&
      clearSight(s.x, s.z, p.x, p.z)
    ) {
      near = p.id;
      best = d;
    }
  }
  const button = $("interact");
  button.hidden = near === null;
  if (near !== null)
    button.textContent =
      (isTouch() ? "" : "[E]  ") +
      (near === "exit"
        ? s.pages.size === 8
          ? "Abrir saída"
          : "Inspecionar saída"
        : "Recolher página");
}
function interact() {
  if (mode !== "playing") return;
  targeting();
  const s = session;
  if (near === null) return;
  if (near === "exit") {
    if (s.pages.size === 8) finish(true);
    else note("Porta trancada • " + s.pages.size + " / 8 páginas");
    return;
  }
  const id = near;
  s.pages.add(id);
  world.notes[id].visible = false;
  found.add(id);
  save("limiar.archive", [...found]);
  archive();
  counter();
  sound.tone(530, 0.18, 0.19);
  if (!s.hunt) {
    s.hunt = true;
    relocate();
    note(
      "Página recuperada. Se a figura se aproximar, ilumine o rosto dela.",
      6,
    );
  } else
    note(
      s.pages.size === 8
        ? "Saída destrancada. Volte à porta perto do início."
        : "Página recuperada • " + PAGES[id][2],
      4,
    );
  if (s.pages.size === 8) world.exitSign.material.color.setHex(0xabff9c);
  targeting();
}
$("interact").onclick = interact;
function update(dt) {
  const s = session;
  s.time += dt;
  s.yaw +=
    ((keys.has("ArrowLeft") ? 1 : 0) - (keys.has("ArrowRight") ? 1 : 0)) *
    dt *
    1.9;
  const f =
    Number(keys.has("KeyW") || keys.has("ArrowUp")) -
    Number(keys.has("KeyS") || keys.has("ArrowDown")) -
    touch.y;
  const r = Number(keys.has("KeyD")) - Number(keys.has("KeyA")) + touch.x,
    len = Math.max(1, Math.hypot(f, r));
  const moving = Math.abs(f) + Math.abs(r) > 0.05,
    running =
      moving &&
      !s.spent &&
      (keys.has("ShiftLeft") || keys.has("ShiftRight") || touch.run);
  s.energy = Math.max(
    0,
    Math.min(1, s.energy + dt * (running ? -0.16 : 0.105)),
  );
  if (s.energy === 0) s.spent = true;
  if (s.energy > 0.33) s.spent = false;
  const speed = ((running ? 4.55 : 2.65) * dt) / len,
    dx = (r * Math.cos(s.yaw) - f * Math.sin(s.yaw)) * speed,
    dz = (-r * Math.sin(s.yaw) - f * Math.cos(s.yaw)) * speed;
  if (walkable(s.x + dx, s.z)) s.x += dx;
  if (walkable(s.x, s.z + dz)) s.z += dz;
  if (moving) {
    const old = s.step;
    s.step += dt * (running ? 11.5 : 8);
    if (Math.floor(old / Math.PI) !== Math.floor(s.step / Math.PI))
      sound.tone(62, 0.105, 0.14, "triangle");
  }
  world.camera.position.set(
    s.x,
    1.58 + (moving ? Math.sin(s.step) * 0.032 : 0),
    s.z,
  );
  world.camera.rotation.set(s.pitch, s.yaw, 0, "YXZ");
  world.flash.value = s.light ? 1.5 : 0;
  $("energy").style.width = s.energy * 100 + "%";
  if (performance.now() > noticeUntil) $("notice").textContent = "";
  chase(dt);
  if (mode === "playing") {
    targeting();
    world.render();
  }
}
function run() {
  last = performance.now();
  function frame(t) {
    if (mode !== "playing") return;
    const dt = Math.min(0.075, (t - last) / 1000);
    last = t;
    update(dt);
    if (mode === "playing") raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
}
