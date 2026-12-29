import { interactionPoints, chooseTarget, exitAction, focusTime } from "./interaction.js";
import { controller } from "./gamepad.js";
import { haunting } from "./haunting.js";
import { chaseRules, batteryDrain, addRecord, LEVELS, levelOf } from "./rules.js";
import { settings, change, levelPicker, rangeRows } from "./settings.js";
import { createReader } from "./reader.js";
import { layout } from "./sites.js";
import "./style.css";
import "./menu.css";
import { inspectModels } from "./models.js";
import "./signal-loss.css";
import { createWorld } from "./world.js";
import { MAP, MAPS, chooseMap } from "./maps.js";
import { net, setupLobby, leaveRoom, backToLobby } from "./net.js";
import { createPeers } from "./peers.js";
import { stepAt } from "./foley.js";
import { soundSystem } from "./audio.js";
import { playCapture } from "./capture.js";
import { insideMarket, createRoadside, freshErrands, errandList, ITEMS } from "./roadside.js";
import { pickLine, thankFor, caption } from "./clerk.js";
import { paintLabel } from "./packaging.js";
import { product, priceText } from "./products.js";
import nivel0 from "./assets/mapas/nivel0.webp";
import mercado from "./assets/mapas/mercado.webp";
import floresta from "./assets/mapas/floresta.webp";
import nevasca from "./assets/mapas/nevasca.webp";
import garagem from "./assets/mapas/garagem.webp";
const COVERS = { nivel0, mercado, floresta, nevasca, garagem };
const HIGHWAY = MAP.id === "mercado";
let roadside = null;
import { BREATH_LOOP, breathRate, chestLift, exertion } from "./breathing.js";
import {
  trackEnd,
  trackPage,
  trackStart,
  trackTick,
  trackVisit,
} from "./telemetry.js";
import {
  freshStamina,
  sprintSpeed,
  updateStamina,
  READY_AT,
} from "./stamina.js";
import {
  createPhysics,
  place,
  drive,
  grounded,
  steerAroundBoards,
  TICK,
  WALK,
  SPRINT,
} from "./physics.js";
import {
  TILE,
  SPAWN,
  ENEMY_START,
  PAGES,
  PLAN,
  center,
  pathBetween,
  pursuitTiles,
} from "./level.js";

const $ = (id) => document.getElementById(id);
const shapes = {
  models: '<path d="m12 2 9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10"/>',
  group:
    '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.4a6.5 6.5 0 0 1 3 5.6"/>',
  volume:
    '<path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  mute: '<path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6"/>',
  folder: '<path d="M3 6h6l2 2h10v11H3z"/>',
  pages: '<path d="M7 3h8l4 4v13H7zM15 3v5h4M4 7v15h11M10 12h6m-6 4h4"/>',
  play: '<path d="m7 4 13 8-13 8z" fill="currentColor" stroke="none"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  keyboard:
    '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M5 9h2m2 0h2m2 0h2m2 0h2M5 12h2m2 0h2m2 0h2m2 0h2M8 15h8"/>',
  options:
    '<path d="M4 7h9m5 0h2M4 17h3m5 0h8"/><circle cx="15.5" cy="7" r="2.5"/><circle cx="9.5" cy="17" r="2.5"/>',
  signal: '<path d="M3 19v-3m5 3v-7m5 7V8m5 11V4" stroke-width="3"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="3"/>',
  run: '<circle cx="15" cy="4" r="2"/><path d="m6 11 4-4 4 1 3 5h4m-8-5-3 6 4 3v5m-4-9-4 7H2"/>',
  light: '<path d="M12 2c1 5-6 6-6 13a6 6 0 0 0 12 0c0-4-2-7-3-8 0 3-1 4-2 4 1-4 0-7-1-9zM10 20c-2-3 1-5 2-7 1 3 4 4 2 7"/>',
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
// Cada mapa guarda as suas páginas; o Nível 0 mantém a chave antiga.
const keyOf = (id) => (id === "nivel0" ? "limiar.archive" : "limiar.archive." + id);
const archiveKey = keyOf(MAP.id);
const recovered = (id) => {
  const stored = read(keyOf(id), []);
  return new Set(
    Array.isArray(stored)
      ? stored.filter((i) => Number.isInteger(i) && i >= 0 && i < PAGES.length)
      : [],
  );
};
const found = recovered(MAP.id);
const sound = soundSystem();
sound.volume(settings.volume / 100);
// Melhor fuga em cada mapa e dificuldade, só em partidas individuais.
let records = read("limiar.recordes", {});
const clock = (t) => Math.floor(t / 60) + ":" + String(Math.floor(t) % 60).padStart(2, "0");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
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
const reader = createReader(game);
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
  mapCards();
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
  document.body.dataset.tab = name;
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
// Trocar de mapa recarrega a página: a estática cobre a troca, como um canal.
function tune(id) {
  if (id === MAP.id || $("feed").classList.contains("tuning")) return;
  $("feed").classList.add("tuning");
  setTimeout(() => chooseMap(id), reducedMotion.matches ? 0 : 380);
}
addEventListener("pageshow", () => $("feed").classList.remove("tuning"));
function mapCards() {
  $("maps").replaceChildren(
    ...MAPS.map((m) => {
      const b = document.createElement("button"),
        name = document.createElement("b"),
        pages = document.createElement("span"),
        total = m.id === MAP.id ? found.size : recovered(m.id).size;
      b.type = "button";
      b.style.setProperty("--cover", 'url("' + COVERS[m.id] + '")');
      b.setAttribute("aria-pressed", String(m.id === MAP.id));
      name.textContent = m.title;
      const best = records?.[m.id]?.[settings.level];
      pages.textContent = total + "/8 páginas" + (Number.isFinite(best) ? " • " + clock(best) : "");
      if (Number.isFinite(best)) pages.title = "Fuga mais rápida em " + LEVELS[settings.level].name;
      b.append(name, pages);
      b.disabled = net.active;
      b.onclick = () => tune(m.id);
      return b;
    }),
  );
}
archive();
$("feed").dataset.map = MAP.id;
const card = $("maps").querySelector('[aria-pressed="true"]');
$("maps").scrollLeft = card.offsetLeft - $("maps").clientWidth / 2 + card.offsetWidth / 2;
$("map-title").textContent = MAP.title;
$("map-blurb").textContent = MAP.blurb;
if (location.protocol === "file:") $("coop-open").hidden = true;
else setupLobby();
net.onStart = (seed) => start(seed);
net.onLeft = () => {
  if (session?.coop && (mode === "playing" || mode === "paused"))
    note("Conexão com a sala perdida. Continuando sozinho.", 5);
  if (session) session.coop = false;
};
net.onMessage = (from, data) => remoteMessage(from, data);
let peers = null;
const peerList = () => (peers ||= createPeers(world.enemy.parent));
trackVisit();
function show(kind, title, html, actions, lastFrame = null) {
  dialog.classList.toggle("signal-loss", Boolean(lastFrame));
  dialog.querySelector(".last-shot")?.remove();
  if (lastFrame) {
    const crop = document.createElement("div");
    crop.className = "last-shot";
    crop.append(lastFrame);
    dialog.prepend(crop);
  }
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
const input = controller(), pad = input.state;
const xbox = [
  ["Mover / olhar", "Analógicos E / D"],
  ["Correr", "LB, RT ou LS"],
  ["Interagir / isqueiro", "A / X"],
  ["Salto do caçador", "Y"],
  ["Comprar", "↑ ↓ ← →"],
  ["Pausar / voltar", "Menu / B"],
];
const controls = isTouch()
  ? [
      ["Mover", "Controle esquerdo"],
      ["Olhar", "Arrastar a tela"],
      ["Coletar / sair", "Tocar na ação"],
      ["Correr", "Segurar corrida"],
      ["Isqueiro", "Botão de chama"],
    ]
  : [
      ["Mover", "W A S D"],
      ["Olhar", "Mouse / setas ← →"],
      ["Correr", "Shift"],
      ["Coletar / abrir", "E"],
      ["Isqueiro", "F"],
      ["Pausar", "Esc / P"],
    ];
$("models").onclick = () => {
  show("models", "Personagens", '<div id="model-view"></div>', [["Voltar ao início", () => dialog.close()]]);
  try {
    inspectModels(dialog, $("model-view"));
  } catch {
    $("model-view").textContent = "Não foi possível abrir a visualização 3D neste navegador.";
  }
};
$("show-controls").onclick = () =>
  show(
    "controls",
    "Controles",
    (pad.active ? xbox : [...controls, ["Controle Xbox", "USB / Bluetooth"], ...xbox])
      .map(
        ([a, b]) => '<div class="keyrow">' + a + "<kbd>" + b + "</kbd></div>",
      )
      .join(""),
    [["Entendido", () => dialog.close()]],
  );
// Volume, brilho e sensibilidade. A partir da pausa, volta para a pausa.
function options(back = () => dialog.close()) {
  show("options", "Opções", '<div id="ranges"></div>', [["Pronto", back]]);
  leaveOptions = back;
  const light = document.createElement("div");
  light.className = "light-test";
  light.innerHTML = "<i></i><i></i><i></i><span>O primeiro quadrado deve quase sumir no fundo.</span>";
  const shades = () => [.045, .1, .2].forEach((v, i) => {
    const c = Math.round(255 * v ** (100 / settings.light));
    light.children[i].style.background = "rgb(" + c + "," + c + "," + c + ")";
  });
  rangeRows($("ranges"), (key) => {
    if (key === "volume") sound.volume(settings.volume / 100);
    if (key === "blur") world?.renderTape.blur(settings.blur / 100);
    if (key === "light") {
      shades();
      world?.renderTape.brightness(settings.light / 100);
    }
  });
  shades();
  $("ranges").append(light);
}
let leaveOptions = null;
$("show-options").onclick = () => options();
const markLevel = levelPicker($("level"), (id) => {
  change("level", id);
  markLevel();
  mapCards();
});
markLevel();
function closeDialog() {
  if (dialogKind === "options") leaveOptions();
  else if (dialogKind === "pause" && mode === "paused") resume();
  else if (dialogKind === "pause") {
    dialog.close();
    lock();
  } else if (dialogKind !== "result") dialog.close();
}
$("close").onclick = closeDialog;
dialog.addEventListener("cancel", (e) => {
  e.preventDefault();
  closeDialog();
});
function getWorld() {
  if (!world) {
    world = createWorld(viewport);
    world.renderTape.brightness(settings.light / 100);
    world.renderTape.blur(settings.blur / 100);
  }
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
// Câmera viva no menu: respira, segue o ponteiro e mexe a figura. Para se o
// aparelho não der conta, com o jogo aberto ou com movimento reduzido.
const gaze = { x: 0, y: 0, tx: 0, ty: 0 };
let beat = 0;
// Sem placa de vídeo cada quadro leva segundos: fica a imagem parada.
function softwareOnly() {
  const gl = world.renderer.getContext(),
    info = gl.getExtension("WEBGL_debug_renderer_info");
  return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(
    gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
  );
}
function watch() {
  if (!world || mode !== "menu") return;
  if (reducedMotion.matches || softwareOnly()) {
    world.preview();
    return world.render();
  }
  let shown = 0,
    slow = 0;
  beat = 0;
  requestAnimationFrame(function frame(t) {
    if (mode !== "menu") return;
    const ms = beat ? t - beat : 0;
    beat = t;
    slow = ms > 90 ? slow + Math.min(ms, 400) / 90 : Math.max(0, slow - 0.2);
    if (slow > 12) return;
    requestAnimationFrame(frame);
    if (t - shown < 30 || $("terminal").hidden || document.hidden) return;
    shown = t;
    gaze.x += (gaze.tx - gaze.x) * 0.06;
    gaze.y += (gaze.ty - gaze.y) * 0.06;
    world.preview(t / 1000, gaze.x, gaze.y);
    world.render();
  });
}
// A pausa de uma aba escondida não conta como lentidão.
document.addEventListener("visibilitychange", () => (beat = 0));
addEventListener("pointermove", (e) => {
  if (mode !== "menu" || e.pointerType === "touch") return;
  gaze.tx = (e.clientX / innerWidth) * 2 - 1;
  gaze.ty = (e.clientY / innerHeight) * 2 - 1;
  $("feed").style.setProperty("--beam-x", e.clientX + "px");
  $("feed").style.setProperty("--beam-y", e.clientY + "px");
});
new ResizeObserver(() => {
  if (world && mode === "menu") {
    world.preview();
    world.render();
  }
}).observe($("feed"));
watch();
$("feed").classList.add("live");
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
  if (pad.active || isTouch() || !game.requestPointerLock) return;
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
function start(seed) {
  if (dialog.open) dialog.close();
  try {
    getWorld();
  } catch {
    graphicsError();
    return;
  }
  const draw = net.active && Number.isFinite(seed) ? seed : Math.floor(Math.random() * 2 ** 32);
  world.arrange(layout(draw));
  const faceShelter = MAP.theme.kind === "forest" || MAP.theme.kind === "snow";
  session = {
    physics: createPhysics(),
    x: center(SPAWN[0]),
    z: center(SPAWN[1]),
    yaw: HIGHWAY ? -1.87 : faceShelter ? world.door.yaw : 0,
    pitch: 0,
    stamina: freshStamina(),
    breathClock: 0,
    restPhase: 0,
    pages: new Set(),
    light: true,
    // Fluido do isqueiro. Um tanque cheio dura 150 s na dificuldade normal.
    battery: 1,
    batteries: new Set(),
    errands: freshErrands(),
    stalk: 0,
    // Quedas de energia: a primeira vem depois da segunda página.
    power: true,
    nextOutage: Infinity,
    repair: 0,
    time: 0,
    phase: 0,
    gait: 0,
    sprint: 0,
    lastDraw: 0,
    speed: 0,
    enemyPhase: 0,
    enemyGait: 0,
    enemyYaw: 0,
    enemyX: center(ENEMY_START[0]),
    enemyZ: center(ENEMY_START[1]),
    haunt: MAP.id === "nivel0" && !(net.active && net.room.mode === "hunter") ? haunting() : null,
    hunt: false,
    interference: 0,
    path: [],
    gaze: 0,
    grace: 0,
    // Modo em grupo: quem é o anfitrião simula o Slender e as quedas de luz.
    coop: net.active,
    grouped: net.active,
    dead: false,
    remote: new Map(),
    netClock: 0,
    netEnemy: null,
    // Modo caçador: o anfitrião controla o Slender.
    hunted: net.active && net.room.mode === "hunter",
    hunter: net.active && net.room.mode === "hunter" && net.host,
    jump: 10,
    hudClock: 0,
    level: levelOf(settings.level),
  };
  if (session.hunted) {
    session.hunt = true;
    session.level = "normal";
  }
  if (session.hunter) {
    session.dead = true;
    session.light = false;
  }
  if (peers) peers.clear();
  world.notes.forEach((m) => (m.visible = true));
  world.batteries.forEach((b) => (b.visible = true));
  if (HIGHWAY) roadside ||= createRoadside();
  session.points = interactionPoints(world, roadside);
  // O servidor marca a hora para cada jogador, com até alguns milissegundos de
  // diferença. Vale a semente do anfitrião para todos.
  if (net.active && net.host) net.send({ k: "seed", seed: draw });
  closeShop();
  reader.close();
  errandsHud();
  world.setPower(true);
  lampLabel();
  world.enemy.visible = false;
  world.pose(0, 0);
  world.showExitReady(false);
  world.camera.fov = 68;
  world.camera.updateProjectionMatrix();
  near = null;
  clearInput();
  counter();
  document.body.classList.add("playing");
  game.classList.remove("captured", "blackout");
  game.inert = false;
  game.hidden = false;
  game.prepend(viewport);
  world.resize();
  mode = "playing";
  trackStart(MAP.id);
  sound.wake();
  sound.level(true);
  lock();
  note(
    session.hunter
      ? "Você é o Slender. Pegue todos antes que escapem. [Q] salta para perto de alguém."
      : session.hunted
        ? "O Slender é outro jogador. Recupere as páginas e olhe para ele de perto com o isqueiro aceso."
        : HIGHWAY
          ? "Recupere as 8 páginas, abasteça a viatura e fuja pela rodovia."
          : "Recupere as 8 páginas e volte à porta de saída.",
    6,
  );
  run();
}
$("start").onclick = start;
function pause() {
  if (mode !== "playing") return;
  if (session?.coop) {
    // Em grupo a partida não para: só abre o menu por cima.
    clearInput();
    unlock();
    if (dialog.open) return;
    groupMenu();
    return;
  }
  mode = "paused";
  cancelAnimationFrame(raf);
  clearInput();
  unlock();
  sound.level(false);
  pauseMenu();
}
function groupMenu() {
    show(
      "pause",
      "Partida em grupo",
      "<p>A partida continua para os outros jogadores enquanto este menu estiver aberto.</p>",
      [
        [
          "Voltar ao jogo",
          () => {
            dialog.close();
            lock();
          },
        ],
        ["Opções", () => options(groupMenu)],
        [
          "Sair da sala",
          () => {
            leaveRoom();
            menu();
          },
        ],
      ],
    );
}
function pauseMenu() {
  show(
    "pause",
    "Gravação pausada",
    "<p>" +
      session.pages.size +
      " de 8 páginas recuperadas nesta exploração. Dificuldade: " +
      LEVELS[session.level].name.toLowerCase() +
      ".</p>",
    [
      ["Continuar exploração", resume],
      ["Opções", () => options(pauseMenu)],
      ["Encerrar e voltar ao início", menu],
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
  if (mode === "playing" || mode === "paused")
    trackEnd("abandoned", session.pages.size, session.time);
  if (session?.coop) backToLobby();
  if (peers) peers.clear();
  reader.close();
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
  watch();
  $("start").focus();
}
let stopCapture = null;
function finish(win, reason = "", lastFrame = null) {
  if (mode === "ended") return;
  stopCapture?.();
  stopCapture = null;
  if (session.coop && net.active) {
    mode = "ended";
    trackEnd(win ? "escaped" : "captured", session.pages.size, session.time);
    cancelAnimationFrame(raf);
    unlock();
    sound.level(false);
    clearInput();
    const hunter = session.hunter;
    show(
      "result",
      hunter
        ? win
          ? "Eles escaparam"
          : "Você pegou todos"
        : win
          ? "O grupo escapou"
          : "Sinal perdido",
      "<p>" +
        (hunter
          ? win
            ? reason || "Um sobrevivente abriu a porta de saída."
            : "Nenhum sobrevivente saiu da floresta de corredores."
          : win
            ? reason || "Alguém do grupo abriu a porta de saída."
            : "A figura alcançou todo o grupo.") +
        '</p><div class="keyrow">Páginas recuperadas<kbd>' +
        session.pages.size +
        ' / 8</kbd></div><div class="keyrow">Tempo de exploração<kbd>' +
        stamp(session.time) +
        "</kbd></div>",
      [
        ["Voltar à sala", menu],
        [
          "Sair da sala",
          () => {
            leaveRoom();
            menu();
          },
        ],
      ],
    );
    return;
  }
  mode = "ended";
  reader.close();
  trackEnd(win ? "escaped" : "captured", session.pages.size, session.time);
  cancelAnimationFrame(raf);
  unlock();
  sound.level(false);
  clearInput();
  const name = LEVELS[session.level].name;
  let best = records?.[MAP.id]?.[session.level], fresh = false;
  // Quem continuou sozinho depois de perder a sala não disputa o recorde.
  if (win && !session.grouped) {
    ({ records, best, fresh } = addRecord(records, MAP.id, session.level, session.time));
    if (fresh) save("limiar.recordes", records);
  }
  const record = Number.isFinite(best)
    ? '<div class="keyrow' + (fresh ? " fresh" : "") + '">' +
      (fresh ? "Novo recorde" : "Fuga mais rápida") + " (" + name.toLowerCase() + ")<kbd>" + stamp(best) + "</kbd></div>"
    : "";
  show(
    "result",
    win ? "Saída encontrada" : "Sinal perdido",
    lastFrame ?
      '<div class="tape-id">' + MAP.title + ' &nbsp; / &nbsp; ' + stamp(session.time) + '</div>' +
      '<div class="lost-pages">' + String(session.pages.size).padStart(2,"0") + ' / 08 PÁGINAS' +
      (Number.isFinite(best) ? ' &nbsp; / &nbsp; RECORDE ' + stamp(best) : '') + '</div>'
    : "<p>" +
      (win
        ? HIGHWAY ? "Você fugiu na viatura." : "Você abriu a saída e escapou. Gravação concluída em " + MAP.title + "."
        : "A figura alcançou você. A gravação termina aqui.") +
      '</p><div class="keyrow">Páginas recuperadas<kbd>' +
      session.pages.size +
      ' / 8</kbd></div><div class="keyrow">Tempo de exploração<kbd>' +
      stamp(session.time) +
      "</kbd></div>" + record,
    [
      [lastFrame ? "Tentar novamente" : "Nova exploração", start],
      ["Voltar ao início", menu],
    ],
    lastFrame,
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
function look(dx, dy) {
  const s = session;
  const k = settings.look / 100;
  s.yaw -= dx * 0.0026 * k;
  s.pitch = Math.max(-1.42, Math.min(1.15, s.pitch - dy * 0.0024 * k));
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
// Painel de tarefas da rodovia e a loja do atendente.
function errandsHud() {
  let box = $("errands");
  if (!HIGHWAY || !session || session.hunter) {
    if (box) box.hidden = true;
    return;
  }
  if (!box) {
    box = document.createElement("div");
    box.id = "errands";
    $("notice").after(box);
  }
  box.hidden = false;
  box.innerHTML = "<b>TAREFAS</b>" + errandList(session.errands, session.pages.size).map((t) => "<div>" + t + "</div>").join("");
}
// O atendente fala: a voz sai da cabeça dele e o texto fica como legenda.
function clerkSays(line) {
  const { x, z } = roadside.clerk;
  void sound.say(line.id, { x, z: z + .95, y: 1.75 });
  return caption(line);
}
// Embalagens dos itens à venda, com o mesmo rótulo das prateleiras.
const thumbs = new Map();
function thumb(it) {
  if (!thumbs.has(it.id)) {
    const c = document.createElement("canvas"), g = c.getContext("2d");
    c.width = 84;
    c.height = 96;
    if (it.product) {
      const aspect = Math.min(.875, product[it.product].w / product[it.product].h);
      g.translate(42, 0);
      g.scale(96 / 256, 96 / 256);
      g.beginPath();
      g.rect(-128 * aspect, 0, 256 * aspect, 256);
      g.clip();
      paintLabel(g, product[it.product], aspect);
    } else {
      // Galão de plástico vermelho, sem rótulo.
      g.fillStyle = "#8f2a1f";
      g.fillRect(12, 26, 60, 66);
      g.fillRect(14, 10, 14, 18);
      g.fillStyle = "#c9b26a";
      g.fillRect(12, 4, 18, 9);
      g.strokeStyle = "#8f2a1f";
      g.lineWidth = 8;
      g.strokeRect(38, 14, 28, 18);
      g.strokeStyle = "#5c1811";
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(20, 36); g.lineTo(64, 84); g.moveTo(64, 36); g.lineTo(20, 84);
      g.stroke();
    }
    thumbs.set(it.id, c.toDataURL());
  }
  return thumbs.get(it.id);
}
function openShop(line = pickLine("greet")) {
  const e = session.errands;
  e.shop = true;
  let box = $("shop");
  if (!box) {
    box = document.createElement("div");
    box.id = "shop";
    box.addEventListener("click", event => {
      const item = event.target.closest("button[data-item]");
      if (item && mode === "playing" && session.errands.shop) buy(Number(item.dataset.item));
    });
    $("notice").after(box);
  }
  box.hidden = false;
  box.innerHTML =
    "<p>" + clerkSays(line) + "</p>" +
    ITEMS.map((it, i) => '<button data-item="' + i + '"><kbd>' + (pad.active ? "↑↓←→"[i] : i + 1) + "</kbd><img src=\"" + thumb(it) + "\" alt=\"\"><span>" + it.name + "<small>" + it.blurb + "</small></span><i>R$ " + priceText(it.price) + "</i></button>").join("") +
    "<p class=\"cash\">No bolso: R$ " + priceText(e.cash) + " • afaste-se para sair</p>";
}
function closeShop() {
  // Só se despede de quem sai da loja a meio de uma partida.
  if (session?.errands?.shop && mode === "playing" && !session.dead) note(clerkSays(pickLine("leave")), 5);
  if (session?.errands) session.errands.shop = false;
  const box = $("shop");
  if (box) box.hidden = true;
}
function buy(i) {
  const s = session, e = s.errands, it = ITEMS[i];
  if (!it) return;
  if (it.id === "gallon" && (e.gallon || e.fueled)) return openShop(pickLine("owned"));
  if (e.cash < it.price) return openShop(pickLine("broke"));
  e.cash -= it.price;
  if (it.id === "battery") (s.battery = Math.min(1, s.battery + 0.4)), lampLabel();
  if (it.id === "drink") (s.stamina.reserve = 1), (s.stamina.exhausted = false);
  if (it.id === "gallon") e.gallon = 1;
  if (it.id === "salt") e.salt++;
  sound.effect("cash");
  note(it.name + " comprado.", 3);
  openShop(thankFor(it.id));
  errandsHud();
}
function lampLabel() {
  const s = session;
  $("lamp-state").textContent =
    "ISQUEIRO " +
    (s.battery <= 0 ? "VAZIO" : s.light ? "ACESO" : "APAGADO") +
    " • " +
    Math.ceil(s.battery * 100) +
    "%";
}
function light() {
  if (session.dead) return;
  if (!session.light && session.battery <= 0) {
    note("Sem fluido. Procure um refil pelo mapa.", 3);
    return;
  }
  session.light = !session.light;
  lampLabel();
}
$("touch-light").onclick = light;
document.addEventListener("keydown", (e) => {
  // Em grupo a partida continua com um menu aberto: as teclas são do menu.
  if (mode !== "playing" || dialog.open) return;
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
  if (e.code === "KeyQ" || e.code === "Space") hunterJump();
  if (e.code === "KeyE") interact();
  if (session?.errands?.shop && /^Digit[1-4]$/.test(e.code)) buy(Number(e.code.slice(5)) - 1);
  if (e.code === "KeyP" || e.code === "Escape") pause();
});
document.addEventListener("keyup", (e) => keys.delete(e.code));
function tile(x, z) {
  return [Math.floor(x / TILE), Math.floor(z / TILE)];
}
// O alvo do Slender: o jogador vivo mais próximo (só o anfitrião decide).
function quarry() {
  const s = session,
    options = [];
  if (!s.dead) options.push({ id: "me", x: s.x, z: s.z });
  for (const [id, p] of s.remote)
    if (p.alive !== false) options.push({ id, x: p.x, z: p.z, look: p.look });
  let best = null,
    bestD = Infinity;
  for (const o of options) {
    const d = Math.hypot(o.x - s.enemyX, o.z - s.enemyZ);
    if (d < bestD) (bestD = d), (best = o);
  }
  return best;
}
function relocate(prey = quarry()) {
  const s = session;
  if (!prey) return;
  const nearby = pursuitTiles(tile(prey.x, prey.z), s.pages.size);
  const hidden = nearby.filter(
    ([x, z]) => !s.physics.clearSight(prey.x, prey.z, center(x), center(z)),
  );
  const choices = hidden.length ? hidden : nearby;
  const [x, z] = choices[Math.floor(Math.random() * choices.length)];
  s.enemyX = center(x);
  s.enemyZ = center(z);
  place(s.physics.enemy, s.enemyX, s.enemyZ);
  s.enemyGait = 0;
  s.path = [];
  s.gaze = 0;
  s.grace = rulesOf(s).grace;
}
const rulesOf = (s) => chaseRules(s.pages.size, !!s.haunt, s.level);
// Um som na posição do Slender, abafado se houver parede no meio.
function from(x, z, y = 1.4) {
  const s = session;
  return { x, y, z, muffled: !s.physics.clearSight(s.x, s.z, x, z) };
}
function repelTime(s) {
  if (s.hunted) return 1.4;
  return rulesOf(s).repel;
}
function chase(dt) {
  const s = session;
  if (!s.hunt) return;
  const rules = rulesOf(s);
  const prey = quarry();
  if (!prey) return;
  const e = world.enemy,
    dx = prey.x - s.enemyX,
    dz = prey.z - s.enemyZ,
    d = Math.hypot(dx, dz);
  const inSight =
    d < 14 && s.physics.clearSight(prey.x, prey.z, s.enemyX, s.enemyZ);
  const proximity = Math.min(1, Math.max(0, (14 - d) / 13));
  const target =
    proximity * proximity * (3 - 2 * proximity) * (inSight ? 1 : 0.28);
  const response = target > s.interference ? 7 : 3.5;
  s.interference += (target - s.interference) * (1 - Math.exp(-response * dt));
  let watching = !s.dead && s.light &&
    world.illuminates(s.enemyX, 2.23, s.enemyZ) &&
    (prey.id === "me" ? inSight : s.physics.clearSight(s.x, s.z, s.enemyX, s.enemyZ));
  if (!watching) {
    for (const p of s.remote.values()) {
      if (p.alive !== false && p.look) {
        watching = true;
        break;
      }
    }
  }
  let targetVX = 0,
    targetVZ = 0;
  s.gaze = focusTime(s.gaze, watching, dt);
  s.grace = Math.max(0, s.grace - dt);
  // Fora de vista ele vai atrás: reaparece mais perto, cada vez mais cedo.
  s.stalk = !inSight && d > 10 ? s.stalk + dt : 0;
  if (s.stalk > rules.stalk * (s.power ? 1 : 0.6)) {
    s.stalk = 0;
    relocate();
    s.grace = 1.2;
    sound.effect("rush", .31, from(s.enemyX, s.enemyZ));
  }
  // Com mais páginas é preciso manter o olhar por mais tempo.
  if (s.gaze >= repelTime(s)) {
    sound.effect("rush", .31, from(s.enemyX, s.enemyZ));
    relocate();
    note("A figura recuou.", 2);
  } else if (d < 0.75 && s.grace <= 0 && inSight && prey.id !== "me") {
    s.remote.get(prey.id).alive = false;
    net.send({ k: "caught", id: prey.id });
    relocate();
  } else if (d < 0.75 && s.grace <= 0 && inSight && s.errands?.salt > 0) {
    // Sal grosso: a figura recua uma vez.
    s.errands.salt--;
    relocate();
    sound.effect("salt");
    note("O sal se espalha no chão. A figura recua.", 3);
  } else if (d < 0.75 && s.grace <= 0 && inSight) {
    captured();
    return;
  } else if (!watching && s.grace <= 0) {
    const et = tile(s.enemyX, s.enemyZ),
      pt = tile(prey.x, prey.z);
    if (!s.path.length) s.path = pathBetween(et, pt).slice(0, 1);
    let target = s.path[0]?.map(center);
    if (et[0] === pt[0] && et[1] === pt[1]) {
      target = [prey.x, prey.z];
      s.path = [];
    }
    if (target) {
      const [wx, wz] = steerAroundBoards(s.enemyX, s.enemyZ, ...target);
      const tx = wx - s.enemyX,
        tz = wz - s.enemyZ;
      const scale = Math.min(
        1 / dt,
        rules.speed / Math.max(0.001, Math.hypot(tx, tz)),
      );
      targetVX = tx * scale;
      targetVZ = tz * scale;
      if (Math.hypot(target[0] - s.enemyX, target[1] - s.enemyZ) < 0.1)
        s.path.shift();
    }
  }
  drive(s.physics.enemy, targetVX, targetVZ, 28);
  e.visible = true;
}
function captured() {
  if (mode === "captured" || mode === "ended") return;
  const s = session;
  mode = "captured";
  reader.close();
  cancelAnimationFrame(raf);
  clearInput();
  unlock();
  game.inert = true;
  game.classList.add("captured");
  world.avatar.root.visible = false;
  world.flash.value = 0;
  stopCapture = playCapture(world, game, sound, (still) => {
    stopCapture = null;
    if (!s.coop || !net.active) return finish(false, "", still);
    // Em grupo, quem é pego fica assistindo até o fim da partida.
    s.dead = true;
    s.light = false;
    game.classList.remove("captured", "blackout");
    game.inert = false;
    world.camera.fov = 68;
    world.camera.updateProjectionMatrix();
    mode = "playing";
    net.send({ k: "p", x: s.x, z: s.z, yaw: s.yaw, light: false, alive: false });
    note("Você foi pego. Fique olhando enquanto o grupo tenta escapar.", 6);
    lock();
    sound.level(true);
    run();
  });
}
// Quem não é anfitrião só acompanha a posição do Slender recebida pela rede.
function follow() {
  const s = session,
    n = s.netEnemy,
    body = s.physics.enemy;
  if (!n) return;
  world.enemy.visible = n.hunt;
  s.hunt = n.hunt;
  const k = 0.25;
  body.position.x += (n.x - body.position.x) * k;
  body.position.z += (n.z - body.position.z) * k;
  body.velocity.set(0, body.velocity.y, 0);
}
function netTick(dt) {
  const s = session;
  if (!s.coop || !net.active) return;
  if (peers) peers.animate(dt);
  s.netClock += dt;
  if (s.netClock < 0.1) return;
  s.netClock = 0;
  const look =
    !s.dead &&
    s.light &&
    world.illuminates(s.enemyX, 2.23, s.enemyZ) &&
    s.physics.clearSight(s.x, s.z, s.enemyX, s.enemyZ);
  net.send({
    k: "p",
    x: s.x,
    z: s.z,
    yaw: s.yaw,
    light: s.light && !s.dead,
    look,
    alive: !s.dead,
  });
  if (net.host) {
    net.send({ k: "w", x: s.enemyX, z: s.enemyZ, hunt: s.hunt, pages: s.pages.size, gaze: s.gaze, d: s.level });
    const alive = !s.dead || [...s.remote.values()].some((p) => p.alive !== false);
    if (!alive && s.time > 3 && s.remote.size) {
      net.send({ k: "lost" });
      finish(false);
    }
  }
}
// Caçador: anda com o Slender pelas teclas, pega quem encostar e é
// atordoado quando encarado de perto à luz de uma chama.
function hunterControl(dt) {
  const s = session;
  s.grace = Math.max(0, s.grace - dt);
  s.jump = Math.max(0, s.jump - dt);
  const lit = [...s.remote.values()].some((p) => p.alive !== false && p.look);
  s.gaze = lit ? s.gaze + dt : Math.max(0, s.gaze - dt * 0.5);
  s.interference = Math.min(1, s.gaze / 1.4);
  if (s.gaze > 1.4) {
    s.gaze = 0;
    banish();
    note("A chama te expulsou. Espere para voltar.", 3);
  }
  let vx = 0,
    vz = 0;
  if (s.grace <= 0) {
    const f =
      Number(keys.has("KeyW") || keys.has("ArrowUp")) -
      Number(keys.has("KeyS") || keys.has("ArrowDown")) -
      (touch.y + pad.y);
    const r = Number(keys.has("KeyD")) - Number(keys.has("KeyA")) + touch.x + pad.x,
      len = Math.max(1, Math.hypot(f, r));
    const speed = (2.5 + s.pages.size * 0.2) / len;
    vx = (r * Math.cos(s.yaw) - f * Math.sin(s.yaw)) * speed;
    vz = (-r * Math.sin(s.yaw) - f * Math.cos(s.yaw)) * speed;
  }
  drive(s.physics.enemy, vx, vz, 20);
  for (const [id, p] of s.remote) {
    if (p.alive === false || s.grace > 0) continue;
    if (Math.hypot(p.x - s.enemyX, p.z - s.enemyZ) < 0.95) {
      p.alive = false;
      net.send({ k: "caught", id });
      sound.effect("slam");
      const name = net.room?.players.find((x) => x.id === id)?.name || "Um jogador";
      note(name + " foi pego.", 3);
    }
  }
  s.hudClock -= dt;
  if (s.hudClock <= 0) {
    s.hudClock = 0.25;
    const alive = [...s.remote.values()].filter((p) => p.alive !== false).length;
    $("lamp-state").textContent =
      "SLENDER • " +
      alive +
      " VIVO(S) • " +
      (s.grace > 0
        ? "ATORDOADO"
        : s.jump > 0
          ? "SALTO EM " + Math.ceil(s.jump) + "s"
          : "SALTO PRONTO [Q]");
  }
}
// Leva o caçador para longe de todos os sobreviventes.
function banish() {
  const s = session,
    people = [...s.remote.values()].filter((p) => p.alive !== false),
    tiles = [];
  PLAN.forEach((row, z) =>
    [...row].forEach((v, x) => {
      if (v !== ".") return;
      const far = people.every((p) => Math.hypot(center(x) - p.x, center(z) - p.z) > TILE * 6);
      if (far) tiles.push([x, z]);
    }),
  );
  if (!tiles.length) return;
  const [x, z] = tiles[Math.floor(Math.random() * tiles.length)];
  s.enemyX = center(x);
  s.enemyZ = center(z);
  place(s.physics.enemy, s.enemyX, s.enemyZ);
  s.grace = 3;
}
// Salto: reaparece escondido perto de um sobrevivente ao acaso.
function hunterJump() {
  const s = session;
  if (!s.hunter || s.jump > 0 || s.grace > 0) return;
  const people = [...s.remote.values()].filter((p) => p.alive !== false);
  if (!people.length) return;
  const p = people[Math.floor(Math.random() * people.length)];
  relocate({ x: p.x, z: p.z });
  s.grace = 0.8;
  s.jump = 28 - s.pages.size;
  sound.effect("rush");
}
function setPower(on, next) {
  const s = session;
  s.power = on;
  s.repair = 0;
  world.setPower(on);
  world.showExitReady(s.pages.size === 8 && (!HIGHWAY || s.errands.fueled));
  if (on) {
    if (next !== undefined) s.nextOutage = next;
    sound.effect("power");
    note("Energia restabelecida.", 3);
  } else {
    sound.effect("outage");
    note("A luz caiu. Encontre o quadro de energia e religue.", 5);
  }
}
function remoteMessage(from, data) {
  const s = session;
  if (!s || !s.coop || (mode !== "playing" && mode !== "paused" && mode !== "captured")) return;
  const info = net.room?.players.find((p) => p.id === from);
  const index = net.room ? net.room.players.findIndex((p) => p.id === from) : 0;
  if (data.k === "left") {
    s.remote.delete(from);
    peerList().remove(from);
    note((info?.name || "Um jogador") + " saiu da partida.", 3);
  } else if (data.k === "p") {
    const was = s.remote.get(from);
    s.remote.set(from, { ...data });
    peerList().update(from, index, info?.name || "Jogador", data);
    if (was && was.alive !== false && data.alive === false)
      note((info?.name || "Um jogador") + " foi pego.", 4);
  } else if (data.k === "seed" && from === net.room?.host && Number.isFinite(data.seed)) {
    world.arrange(layout(data.seed));
    s.points = interactionPoints(world, roadside);
  } else if (data.k === "w" && !net.host) {
    s.netEnemy = data;
    s.level = levelOf(data.d);
  }
  else if (data.k === "page") collectPage(data.id, false, info?.name);
  else if (data.k === "bat") {
    s.batteries.add(data.i);
    world.batteries[data.i].visible = false;
  } else if (data.k === "power") {
    if (data.on !== s.power) setPower(data.on, data.next);
  } else if (data.k === "caught" && data.id === net.you && !s.dead) captured();
  else if (data.k === "win") finish(true, (info?.name || "Alguém") + " abriu a porta de saída.");
  else if (data.k === "lost") finish(false);
}
function targeting() {
  const s = session;
  near = chooseTarget(s, near);
  if (near !== "clerk" && session.errands?.shop) closeShop();
  const button = $("interact");
  if (button.hidden !== (near === null)) button.hidden = near === null;
  if (near !== null) {
    const label =
      (pad.active ? "[A]  " : isTouch() ? "" : "[E]  ") +
      (near === "clerk"
        ? s.errands.shop ? (pad.active ? "Comprar com o direcional" : isTouch() ? "Fechar loja" : "Comprar com as teclas 1 a 4") : "Falar com o atendente"
        : String(near).startsWith("car-")
        ? "Revistar o carro"
        : String(near).startsWith("pump-")
        ? "Encher o galão (" + Math.round(s.errands.fill * 100) + "%)"
        : near === "breaker"
        ? "Religar o quadro (" + Math.round(s.repair * 100) + "%)"
        : near === "exit"
        ? exitAction(HIGHWAY, s)
        : String(near).startsWith("bat-")
          ? "Pegar fluido de isqueiro"
          : "Recolher página");
    if (button.textContent !== label) button.textContent = label;
  }
}
function interact() {
  if (mode !== "playing" || session.dead) return;
  targeting();
  const s = session;
  if (near === null) return putAway();
  if (near === "breaker") {
    // Três puxões na alavanca para religar.
    s.repair = Math.min(1, s.repair + 0.34);
    if (s.repair < 1) sound.effect("breaker");
    if (s.repair >= 1) {
      const next = s.time + 75 + Math.random() * 45 - s.pages.size * 4;
      setPower(true, next);
      if (s.coop) net.send({ k: "power", on: true, next });
    } else note("A alavanca emperra… puxe de novo.", 2);
    targeting();
    return;
  }
  if (near === "clerk") {
    if (!s.errands.shop) openShop();
    else closeShop();
    targeting();
    return;
  }
  if (String(near).startsWith("car-")) {
    const car = roadside.cars.find((c) => c.id === near);
    s.errands.searched.add(near);
    s.errands.cash += car.cash;
    sound.effect("cash");
    note("Carteira no porta-luvas • +R$ " + car.cash, 3);
    errandsHud();
    targeting();
    return;
  }
  if (String(near).startsWith("pump-")) {
    s.errands.fill = Math.min(1, s.errands.fill + 0.25);
    sound.effect("pump");
    if (s.errands.fill >= 1) {
      s.errands.gallon = 2;
      note("Galão cheio. Leve até a viatura.", 3);
      errandsHud();
    } else note("A bomba engasga… o contador gira sozinho.", 2);
    targeting();
    return;
  }
  if (near === "exit" && HIGHWAY && !s.hunter && !s.errands.fueled) {
    if (s.errands.gallon === 2) {
      s.errands.fueled = true;
      world.showExitReady(s.pages.size === 8);
      s.errands.gallon = 0;
      sound.effect("water");
      note("Viatura abastecida.", 3);
      errandsHud();
    } else note("A viatura está sem gasolina. O posto fica na pista.", 3);
    return;
  }
  if (near === "exit") {
    if (!s.power && !HIGHWAY) {
      note("A porta é elétrica. Religue o quadro de energia.", 3);
      return;
    }
    if (s.pages.size === 8) {
      if (s.coop) net.send({ k: "win" });
      finish(true, HIGHWAY ? "Você fugiu na viatura." : "Você abriu a porta de saída.");
    } else note((HIGHWAY ? "Ainda faltam páginas • " : "Porta trancada • ") + s.pages.size + " / 8 páginas");
    return;
  }
  if (String(near).startsWith("bat-")) {
    const i = Number(near.slice(4));
    s.batteries.add(i);
    world.batteries[i].visible = false;
    if (s.coop) net.send({ k: "bat", i });
    s.battery = Math.min(1, s.battery + 0.4);
    sound.effect("battery");
    note("Isqueiro reabastecido • " + Math.ceil(s.battery * 100) + "%", 3);
    lampLabel();
    targeting();
    return;
  }
  collectPage(near, true);
}
function putAway() {
  if (!reader.open) return;
  reader.close();
  sound.effect("paper", .14);
}
function collectPage(id, mine, who) {
  const s = session;
  if (s.pages.has(id)) return;
  if (mine && s.coop) net.send({ k: "page", id });
  s.pages.add(id);
  trackPage(s.pages.size, s.time);
  errandsHud();
  world.notes[id].visible = false;
  found.add(id);
  save(archiveKey, [...found]);
  archive();
  counter();
  sound.effect("paper");
  if (s.pages.size === 2 && s.nextOutage === Infinity) s.nextOutage = s.time + 8;
  if (mine) {
    const key = pad.active ? "[A]" : isTouch() ? "" : "[E]";
    reader.show(world.notes[id].material.map.image, PAGES[id], s.time, key && key + " guardar");
  }
  if (!mine) note((who || "Alguém") + " recuperou uma página.", 3);
  if (rulesOf(s).harmless) {
    // Sem perseguição ainda: a página na mão já diz tudo.
  } else if (!s.hunt) {
    world.enemy.visible = false;
    s.hunt = true;
    if (!s.coop || net.host) relocate();
    note(
      "A menos de 6 m, encare o rosto da figura com o isqueiro aceso.",
      6,
    );
  } else if (!mine || s.pages.size === 8)
    note(
      s.pages.size === 8
        ? HIGHWAY
          ? s.errands.fueled ? "Volte à viatura para fugir." : "Abasteça a viatura para fugir."
          : s.power ? "Volte à porta de saída." : "Religue o quadro para abrir a saída."
        : "Página recuperada • " + PAGES[id][2],
      4,
    );
  if (s.pages.size === 8) world.showExitReady(!HIGHWAY || s.errands.fueled);
  targeting();
}
$("interact").onclick = interact;
function surfaceAt(x, z) {
  return stepAt(MAP.theme.kind,x,z);
}
function update(dt) {
  const s = session;
  s.time += dt;
  trackTick(s.time);
  if (s.power && s.time > s.nextOutage && (!s.coop || net.host)) {
    setPower(false);
    if (s.coop) net.send({ k: "power", on: false });
  }
  if (s.light) {
    const before = Math.ceil(s.battery * 100);
    s.battery = Math.max(0, s.battery - dt * batteryDrain(s.level));
    if (s.battery <= 0) {
      s.light = false;
      note("Acabou o fluido do isqueiro.", 3);
    } else if (before > 20 && s.battery * 100 <= 20) note("Pouco fluido no isqueiro.", 3);
    if (Math.ceil(s.battery * 100) !== before) lampLabel();
  }
  if (pad.yaw || pad.pitch) look(pad.yaw * dt * 1080, pad.pitch * dt * 815);
  s.yaw +=
    ((keys.has("ArrowLeft") ? 1 : 0) - (keys.has("ArrowRight") ? 1 : 0)) *
    dt *
    1.9;
  const f = s.dead
    ? 0
    : Number(keys.has("KeyW") || keys.has("ArrowUp")) -
    Number(keys.has("KeyS") || keys.has("ArrowDown")) -
    (touch.y + pad.y);
  const r = s.dead
      ? 0
      : Number(keys.has("KeyD")) - Number(keys.has("KeyA")) + touch.x + pad.x,
    len = Math.max(1, Math.hypot(f, r));
  const moving = Math.abs(f) + Math.abs(r) > 0.05,
    running =
      moving && (keys.has("ShiftLeft") || keys.has("ShiftRight") || touch.run || pad.run);
  const { world: physics, player, enemy } = s.physics;
  const speed = (running ? sprintSpeed(s.stamina) : WALK) / len;
  const vx = (r * Math.cos(s.yaw) - f * Math.sin(s.yaw)) * speed;
  const vz = (-r * Math.sin(s.yaw) - f * Math.cos(s.yaw)) * speed;
  const traction = grounded(physics, player) ? 1 : 0.22;
  drive(player, vx, vz, (moving ? 18 : 26) * traction);
  if (s.hunter) hunterControl(dt);
  else if (!s.coop || net.host) chase(dt);
  else {
    follow();
    s.gaze = s.netEnemy?.gaze ?? 0;
  }
  if (mode !== "playing") return;
  if (HIGHWAY) {
    const ring = s.physics.slideDoors(dt, s.coop ? [...s.remote.values()] : undefined);
    world.syncDoors(s.physics.doors);
    const listener = s.hunter ? enemy.position : player.position;
    sound.market(insideMarket(listener.x, listener.z), ring);
  }
  physics.step(dt);
  netTick(dt);
  s.x = player.position.x;
  s.z = player.position.z;
  const travel = Math.hypot(
    s.x - player.previousPosition.x,
    s.z - player.previousPosition.z,
  );
  s.speed = grounded(physics, player) ? travel / dt : 0;
  updateStamina(s.stamina, s.speed, dt);
  const effort = s.dead || s.hunter ? 0 : exertion(s.stamina.reserve);
  s.restPhase = (s.restPhase + dt * (1.48 + 0.68 * s.gait)) % (Math.PI * 2);
  s.breathClock =
    effort > 0 ? (s.breathClock + dt * breathRate(effort)) % BREATH_LOOP : 0;

  // One footfall per half-cycle. Longer strides keep a sprint from sounding like a shuffle.
  const intensity = Math.min(
    1,
    Math.max(0, (s.speed - WALK) / (SPRINT - WALK)),
  );
  s.sprint += (intensity - s.sprint) * (1 - Math.exp(-6 * dt));
  const oldPhase = s.phase;
  if (s.speed > 0.08) s.phase += (Math.PI * travel) / (1.13 + 0.24 * intensity);
  s.gait +=
    (Math.min(1.35, s.speed / WALK) - s.gait) * (1 - Math.exp(-12 * dt));
  if (Math.floor(oldPhase / Math.PI) !== Math.floor(s.phase / Math.PI)) {
    const left = Math.floor(s.phase / Math.PI) % 2 === 0;
    if (!s.dead && !s.hunter) {
      const side = left ? -.1 : .1;
      const floor = surfaceAt(s.x + side * Math.cos(s.yaw), s.z - side * Math.sin(s.yaw));
      sound.step(floor, .82 + .46 * intensity, side);
    }
  }

  s.enemyX = enemy.position.x;
  s.enemyZ = enemy.position.z;
  const ex = s.enemyX - enemy.previousPosition.x,
    ez = s.enemyZ - enemy.previousPosition.z;
  const stride = Math.hypot(ex, ez);
  const lastStep = Math.floor(s.enemyPhase / Math.PI);
  s.enemyPhase += (stride * Math.PI) / 1.12;
  const footfall = Math.floor(s.enemyPhase / Math.PI) !== lastStep;
  if (footfall && s.hunter && !s.dead) {
    sound.step(surfaceAt(s.enemyX, s.enemyZ), .65, 0, true);
  } else if (footfall && s.hunt && !s.dead) {
    const dx = s.enemyX - s.x, dz = s.enemyZ - s.z;
    const distance = Math.hypot(dx, dz);
    if (distance < 16) {
      const clear = s.physics.clearSight(s.x, s.z, s.enemyX, s.enemyZ);
      sound.step(surfaceAt(s.enemyX, s.enemyZ), (1 - distance / 16) * (clear ? 1.65 : .8), { x: s.enemyX, z: s.enemyZ, muffled: !clear }, true);
    }
  }
  s.enemyGait +=
    (Math.min(1, stride / dt / 1.4) - s.enemyGait) * (1 - Math.exp(-12 * dt));
  const heading =
    stride > dt * 0.08
      ? Math.atan2(ex, ez)
      : Math.atan2(s.x - s.enemyX, s.z - s.enemyZ);
  const turn = Math.atan2(
    Math.sin(heading - s.enemyYaw),
    Math.cos(heading - s.enemyYaw),
  );
  s.enemyYaw += turn * (1 - Math.exp(-10 * dt));
  if (s.hunter) s.enemyYaw = s.yaw + Math.PI;
}
function draw(alpha) {
  const s = session,
    { player, enemy } = s.physics;
  const interpolate = (a, b) => a + (b - a) * alpha;
  const dt = Math.min(.18, s.time - s.lastDraw);
  s.lastDraw = s.time;
  const fov = reducedMotion.matches ? 68 : 68 + 4 * s.sprint;
  if (Math.abs(world.camera.fov - fov) > .01) {
    world.camera.fov = fov;
    world.camera.updateProjectionMatrix();
  }
  const motion = reducedMotion.matches ? 0 : s.gait;
  const sway = Math.sin(s.phase) * 0.02 * motion;
  const rise = (0.45 - Math.cos(2 * s.phase) * 0.55) * 0.046 * motion;
  const eye = s.hunter
    ? 2.3
    : interpolate(player.previousPosition.y, player.position.y) -
      player.height / 2 +
      1.58;
  const effort = s.dead || s.hunter ? 0 : exertion(s.stamina.reserve);
  s.breathClock = sound.breathe(effort, s.breathClock);
  const lift = chestLift(s.restPhase, s.breathClock, effort);
  const x = s.hunter
      ? interpolate(enemy.previousPosition.x, s.enemyX)
      : interpolate(player.previousPosition.x, s.x),
    z = s.hunter
      ? interpolate(enemy.previousPosition.z, s.enemyZ)
      : interpolate(player.previousPosition.z, s.z);
  const eyeOffset = 0.055 + 0.105 * Math.max(0, -Math.sin(s.pitch));
  world.camera.position.set(
    x + Math.cos(s.yaw) * sway - eyeOffset * Math.sin(s.yaw),
    eye + rise + (reducedMotion.matches ? 0 : lift * 0.33),
    z - Math.sin(s.yaw) * sway - eyeOffset * Math.cos(s.yaw),
  );
  world.camera.rotation.set(
    s.pitch - Math.cos(2 * s.phase) * 0.004 * motion,
    s.yaw,
    -sway * 0.25,
    "YXZ",
  );
  sound.listen(x, eye, z, s.yaw);
  if (HIGHWAY) world.speak(sound.speaking());
  world.enemy.position.set(
    interpolate(enemy.previousPosition.x, s.enemyX),
    interpolate(enemy.previousPosition.y, enemy.position.y) - enemy.height / 2,
    interpolate(enemy.previousPosition.z, s.enemyZ),
  );
  world.enemy.rotation.y = s.enemyYaw;
  if (world.enemy.visible)
    world.pose(s.enemyPhase, s.enemyGait, s.time, s.interference);
  world.avatar.pose({
    x,
    y: eye - 1.58,
    z,
    yaw: s.yaw,
    pitch: s.pitch,
    phase: s.phase,
    gait: s.gait,
    velocityX: player.velocity.x,
    velocityZ: player.velocity.z,
    lift,
    aspect: world.camera.aspect,
    light: s.light,
    fuel: s.battery,
    reset: s.time === 0,
    dt,
    reduced: reducedMotion.matches,
    physics: s.physics,
  });
  if (s.hunter) {
    // O caçador vê pelos olhos do Slender: sem braço e sem o próprio corpo.
    world.avatar.root.visible = false;
    world.enemy.visible = false;
  }
  world.flash.value = s.hunter ? 0 : 1.65 * world.avatar.flamePower;
  const focus = $("focus");
  const progress = s.dead || !s.hunt || !s.light ? 0 : Math.min(1, s.gaze / repelTime(s));
  if (focus.hidden !== !progress) focus.hidden = !progress;
  if (progress) focus.style.setProperty("--arc", Math.round(progress * 360) + "deg");
  const percent = Math.floor(s.stamina.reserve * 100);
  const meter = $("stamina-meter");
  const state = s.stamina.exhausted ? "RECUPERANDO" : "FÔLEGO";
  if (meter.value !== percent || $("stamina-state").textContent !== state) {
    meter.value = percent;
    $("stamina-state").textContent = state;
    $("stamina-value").textContent = percent + "%";
    meter.parentElement.classList.toggle("exhausted", s.stamina.exhausted);
    meter.setAttribute(
      "aria-valuetext",
      s.stamina.exhausted
        ? percent +
            "%, corrida disponível a partir de " +
            Math.round(READY_AT * 100) +
            "%"
        : percent + "%, corrida disponível",
    );
  }
  if (noticeUntil && performance.now() > noticeUntil) {
    $("notice").textContent = "";
    noticeUntil = 0;
  }
  targeting();
  reader.update(s.time, s.interference);
  const echo = s.haunt?.(s, world, sound) ?? 0;
  const glimpse = s.haunt && !s.hunt && world.enemy.visible;
  const noise = Math.max(s.interference, glimpse ? 0.19 : 0, echo * 0.1);
  sound.ambience(MAP.theme.kind, s.time, s.power, s.pages.size, noise);
  sound.interference(noise);
  // Include the sub-tick fraction: several frames can share a physics tick.
  world.renderTape(s.time + alpha*TICK, reducedMotion.matches, false, noise, echo);
}
// Continua lendo o controle mesmo quando a simulação está pausada.
function pollController() {
  let devices;
  try {
    devices = navigator.getGamepads();
  } catch {
    // A página pode estar incorporada sem permissão para controles.
    input.poll([]);
    requestAnimationFrame(pollController);
    return;
  }
  requestAnimationFrame(pollController);
  const used = pad.active;
  const { hit, lost } = input.poll(devices, document.hidden || !document.hasFocus());
  if (lost && used && mode === "playing" && !dialog.open) return pause();
  if (pad.active !== used) document.body.classList.toggle("using-pad", pad.active);
  if (!hit.some(Boolean)) return;
  if (dialog.open || mode === "menu") {
    if (dialog.open && (hit[1] || (hit[9] && dialogKind === "pause"))) {
      if (dialogKind === "pause") $("dialog-actions").firstElementChild.click();
      else closeDialog();
      return;
    }
    if (dialog.open && dialogKind === "controls" && (hit[12] || hit[13])) {
      dialog.scrollBy(0, hit[12] ? -120 : 120);
      return;
    }
    const tuning = dialog.open && dialogKind === "options";
    if (tuning && (hit[14] || hit[15]) && document.activeElement?.type === "range") {
      const input = document.activeElement;
      hit[14] ? input.stepDown() : input.stepUp();
      input.dispatchEvent(new Event("input"));
      return;
    }
    const root = tuning ? dialog : dialog.open ? $("dialog-actions") : document;
    const buttons = [...root.querySelectorAll(tuning ? "input,#dialog-actions button" : "button:enabled")].filter(b => b.getClientRects().length);
    const current = buttons.includes(document.activeElement) ? document.activeElement :
      dialog.open ? buttons[0] : $("start");
    const step = hit[12] || hit[14] ? -1 : hit[13] || hit[15] ? 1 : 0;
    if (step) {
      const next = buttons[(buttons.indexOf(current) + step + buttons.length) % buttons.length];
      next?.focus();
    } else if (hit[0] || hit[9]) current?.click();
    return;
  }
  if (mode !== "playing") return;
  if (hit[9]) return pause();
  if (hit[2]) light();
  if (hit[3]) hunterJump();
  if (session.errands?.shop) {
    if (hit[1]) return closeShop();
    const item = hit.slice(12, 16).indexOf(true);
    if (item >= 0) buy(item);
  } else if (hit[0]) interact();
}
if (navigator.getGamepads && window.isSecureContext) requestAnimationFrame(pollController);
// O navegador só mostra o controle depois de um botão ser apertado com a página em foco.
addEventListener("gamepadconnected", (e) => {
  if (mode === "playing") note("Controle conectado: " + e.gamepad.id.slice(0, 28), 3);
  else document.body.classList.add("using-pad");
});
function leaveController() {
  document.body.classList.remove("using-pad");
  pad.active = false;
  if (mode === "playing" && !document.hidden) sound.wake();
}
document.addEventListener("keydown", leaveController);
document.addEventListener("pointerdown", leaveController);

function run() {
  last = performance.now();
  let accumulator = 0;
  function frame(t) {
    if (mode !== "playing") return;
    world.adapt(t - last);
    accumulator += Math.min(0.18, (t - last) / 1000);
    last = t;
    while (accumulator >= TICK && mode === "playing") {
      update(TICK);
      accumulator -= TICK;
    }
    if (mode !== "playing") return;
    draw(accumulator / TICK);
    raf = requestAnimationFrame(frame);
  }
  draw(1);
  raf = requestAnimationFrame(frame);
}
