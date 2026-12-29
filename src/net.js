// Ligação com o servidor de salas e o painel "Jogar em grupo" do menu.
import { MAP, MAPS } from "./maps.js";

const $ = (id) => document.getElementById(id);

export const net = {
  ws: null,
  room: null,
  you: null,
  peers: new Map(),
  onMessage: () => {},
  onStart: () => {},
  onLeft: () => {},
  get active() {
    return !!this.room;
  },
  get host() {
    return !!this.room && this.room.host === this.you;
  },
  send(data) {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify({ t: "msg", data }));
  },
};

let rooms = null; // null = ainda não carregou

const mapTitle = (id) => MAPS.find((m) => m.id === id)?.title || id;
const modeTitle = (mode) => (mode === "hunter" ? "Caçador" : "Cooperativo");

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function status(text) {
  $("coop-status").textContent = text;
}

function savedName() {
  try {
    return localStorage.getItem("limiar.name") || "";
  } catch {
    return "";
  }
}

function connect() {
  return new Promise((resolve, reject) => {
    if (net.ws && net.ws.readyState === 1) return resolve(net.ws);
    const url = (location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/api/rooms";
    const ws = new WebSocket(url);
    net.ws = ws;
    ws.onopen = () => resolve(ws);
    ws.onerror = () => reject(new Error("offline"));
    ws.onclose = () => {
      const was = net.room;
      net.room = null;
      net.peers.clear();
      render();
      if (was) {
        status("Conexão com a sala perdida.");
        net.onLeft();
      }
    };
    ws.onmessage = (event) => {
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }
      if (msg.t === "room") {
        net.room = msg;
        net.you = msg.you;
        if (msg.map !== MAP.id && !msg.started) {
          // A sala usa o mapa do anfitrião: recarrega nele e volta a entrar.
          const url = new URL(location.href);
          url.searchParams.set("mapa", msg.map);
          url.searchParams.set("sala", msg.code);
          location.href = url.toString();
          return;
        }
        for (const id of [...net.peers.keys()])
          if (!msg.players.some((p) => p.id === id)) net.peers.delete(id);
        render();
      } else if (msg.t === "list") {
        rooms = Array.isArray(msg.rooms) ? msg.rooms : [];
        renderList();
      } else if (msg.t === "error") status(msg.reason);
      else if (msg.t === "start") net.onStart(msg.seed);
      else if (msg.t === "left") {
        net.peers.delete(msg.id);
        net.onMessage(msg.id, { k: "left" });
      } else if (msg.t === "msg") net.onMessage(msg.from, msg.data || {});
    };
  });
}

function saveName() {
  const name = $("coop-name").value.trim();
  try {
    localStorage.setItem("limiar.name", name);
  } catch {
    /* sem armazenamento */
  }
  return name;
}

async function request(payload) {
  const name = saveName();
  if (!name && payload.t !== "list") {
    $("coop-name").focus();
    return status("Escreva seu nome antes de entrar numa sala.");
  }
  if (payload.t !== "list") status("Conectando…");
  try {
    const ws = await connect();
    ws.send(JSON.stringify({ ...payload, name }));
    if (payload.t !== "list") status("");
  } catch {
    rooms = rooms || [];
    renderList("O servidor de salas não respondeu.");
    status("Não foi possível abrir as salas agora. Tente de novo daqui a pouco.");
  }
}

const refresh = () => request({ t: "list" });

function renderList(error) {
  const list = $("coop-list");
  if (error || !rooms || !rooms.length) {
    list.replaceChildren(
      el("li", {
        className: "empty",
        textContent: error || (rooms ? "Nenhuma sala aberta. Crie uma e chame os amigos." : "Procurando salas…"),
      }),
    );
    return;
  }
  const sorted = [...rooms].sort((x, y) => x.started - y.started || y.players - x.players);
  list.replaceChildren(
    ...sorted.map((r) => {
      const full = r.players >= r.max;
      const join = el("button", {
        type: "button",
        textContent: r.started ? "Em jogo" : full ? "Cheia" : "Entrar",
        disabled: r.started || full,
      });
      join.onclick = () => request({ t: "join", code: r.code });
      return el(
        "li",
        {},
        el("div", { className: "info" },
          el("b", { textContent: "Sala de " + r.name }),
          el("span", { textContent: mapTitle(r.map) + " · " + modeTitle(r.mode) + " · " + r.code })),
        el("span", { className: "seats" + (full ? " full" : ""), textContent: r.players + "/" + r.max }),
        join,
      );
    }),
  );
}

function render() {
  const room = net.room;
  $("coop-room").hidden = !room;
  $("coop-browse").hidden = !!room;
  $("start").hidden = !!room;
  $("coop-name").closest("label").hidden = !!room;
  document.querySelectorAll("#maps button").forEach((b) => (b.disabled = !!room));
  $("coop-map-name").textContent = MAP.title;
  if (!room) return;
  const max = room.max || 4;
  $("coop-code-label").textContent = room.code;
  $("coop-room-meta").textContent =
    "Mapa: " + mapTitle(room.map) + (net.host ? " — para trocar, saia e escolha outro mapa." : "");
  $("coop-count").textContent = room.players.length + "/" + max;
  const slots = room.players.map((p) =>
    el("li", {},
      el("span", { textContent: p.name + (p.id === net.you ? " (você)" : "") }),
      el("span", { className: "tag", textContent: p.id === room.host ? "ANFITRIÃO" : "" })),
  );
  for (let i = room.players.length; i < max; i++)
    slots.push(el("li", { className: "slot", textContent: "Vaga livre" }));
  $("coop-players").replaceChildren(...slots);
  for (const [id, mode] of [["coop-mode-coop", "coop"], ["coop-mode-hunter", "hunter"]]) {
    $(id).setAttribute("aria-checked", String(room.mode === mode));
    $(id).disabled = !net.host;
  }
  $("coop-mode-help").textContent =
    room.mode === "hunter"
      ? "O anfitrião controla o Slender. Os outros fogem, recolhem as páginas e encaram a figura com o isqueiro aceso para atordoá-la."
      : "Todos juntos contra o Slender. Páginas, refis e energia são do grupo. Vale a dificuldade escolhida pelo anfitrião.";
  $("coop-visibility-row").hidden = !net.host;
  $("coop-visibility").checked = room.public !== false;
  $("coop-start").hidden = !net.host;
  $("coop-start").disabled = room.players.length < 2;
  $("coop-wait").textContent = net.host
    ? room.players.length < 2
      ? "Precisa de pelo menos 2 jogadores. Partilhe o código " + room.code + " ou o convite."
      : ""
    : "Aguardando o anfitrião começar a partida…";
}

export function leaveRoom() {
  if (net.ws?.readyState === 1) net.ws.send(JSON.stringify({ t: "leave" }));
  net.room = null;
  net.peers.clear();
  render();
  if (!$("coop-panel").hidden) refresh();
}

export function backToLobby() {
  if (net.host && net.ws?.readyState === 1) net.ws.send(JSON.stringify({ t: "lobby" }));
}

function openPanel(open) {
  $("coop-panel").hidden = !open;
  $("coop-open").setAttribute("aria-expanded", String(open));
  if (open) {
    render();
    renderList();
    if (!net.room) refresh();
    ($("coop-name").value ? $("coop-close") : $("coop-name")).focus();
  } else {
    if (net.ws?.readyState === 1 && !net.room) net.ws.send(JSON.stringify({ t: "unlist" }));
    $("coop-open").focus();
  }
}

export function setupLobby() {
  $("coop-name").value = savedName();
  $("coop-name").onchange = saveName;
  $("coop-open").onclick = () => openPanel(true);
  $("coop-close").onclick = () => openPanel(false);
  $("coop-panel").onkeydown = (e) => e.key === "Escape" && !net.room && openPanel(false);
  $("coop-refresh").onclick = refresh;
  $("coop-create").onclick = () => request({ t: "create", map: MAP.id, public: !$("coop-private").checked });
  $("coop-join").onclick = () => {
    const code = $("coop-code").value.trim().toUpperCase();
    if (code.length !== 4) return status("O código tem 4 letras.");
    request({ t: "join", code });
  };
  $("coop-code").onkeydown = (e) => e.key === "Enter" && $("coop-join").click();
  $("coop-mode-coop").onclick = () => net.ws?.send(JSON.stringify({ t: "mode", mode: "coop" }));
  $("coop-mode-hunter").onclick = () => net.ws?.send(JSON.stringify({ t: "mode", mode: "hunter" }));
  $("coop-visibility").onchange = (e) => net.ws?.send(JSON.stringify({ t: "visibility", public: e.target.checked }));
  $("coop-start").onclick = () => net.ws?.send(JSON.stringify({ t: "start" }));
  $("coop-leave").onclick = leaveRoom;
  $("coop-invite").onclick = async () => {
    const url = new URL(location.href);
    url.search = "";
    url.searchParams.set("mapa", net.room.map);
    url.searchParams.set("sala", net.room.code);
    try {
      await navigator.clipboard.writeText(url.toString());
      status("Convite copiado.");
    } catch {
      status("Convite: " + url.toString());
    }
    setTimeout(() => status(""), 2500);
  };
  render();
  const invite = new URLSearchParams(location.search).get("sala");
  if (invite) {
    openPanel(true);
    $("coop-code").value = invite;
    if (savedName()) request({ t: "join", code: invite });
    else status("Escreva seu nome e clique em Entrar com código.");
  }
}
