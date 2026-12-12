// Ligação com o servidor de salas e o painel "Jogar em grupo" do menu.
import { MAP } from "./maps.js";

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
      } else if (msg.t === "error") status(msg.reason);
      else if (msg.t === "start") net.onStart();
      else if (msg.t === "left") {
        net.peers.delete(msg.id);
        net.onMessage(msg.id, { k: "left" });
      } else if (msg.t === "msg") net.onMessage(msg.from, msg.data || {});
    };
  });
}

async function request(payload) {
  const name = $("coop-name").value.trim() || "Jogador";
  try {
    localStorage.setItem("limiar.name", name);
  } catch {
    /* sem armazenamento */
  }
  status("Conectando…");
  try {
    const ws = await connect();
    ws.send(JSON.stringify({ ...payload, name }));
    status("");
  } catch {
    status("Não foi possível conectar ao servidor de salas.");
  }
}

function render() {
  const room = net.room;
  $("coop-room").hidden = !room;
  $("coop-join-row").hidden = !!room;
  $("start").hidden = !!room;
  document.querySelectorAll("#maps button").forEach((b) => (b.disabled = !!room));
  if (!room) return;
  $("coop-code-label").textContent = room.code;
  $("coop-players").replaceChildren(
    ...room.players.map((p) => {
      const li = document.createElement("li");
      li.textContent = p.name + (p.id === room.host ? " · anfitrião" : "") + (p.id === net.you ? " (você)" : "");
      return li;
    }),
  );
  for (const [id, mode] of [["coop-mode-coop", "coop"], ["coop-mode-hunter", "hunter"]]) {
    $(id).setAttribute("aria-checked", String(room.mode === mode));
    $(id).disabled = !net.host;
  }
  $("coop-mode-help").textContent =
    room.mode === "hunter"
      ? "O anfitrião é o Slender. Os outros fogem, recolhem as páginas e usam as lanternas para atordoá-lo."
      : "Todos juntos contra o Slender. Páginas, pilhas e energia são do grupo.";
  $("coop-start").hidden = !net.host;
  $("coop-start").disabled = room.players.length < 2;
  $("coop-wait").hidden = net.host;
  $("coop-wait").textContent = "Aguardando o anfitrião começar…";
}

export function leaveRoom() {
  if (net.ws?.readyState === 1) net.ws.send(JSON.stringify({ t: "leave" }));
  net.room = null;
  net.peers.clear();
  render();
}

export function backToLobby() {
  if (net.host && net.ws?.readyState === 1) net.ws.send(JSON.stringify({ t: "lobby" }));
}

export function setupLobby() {
  $("coop-name").value = savedName();
  $("coop-open").onclick = () => {
    $("coop-panel").hidden = !$("coop-panel").hidden;
    if (!$("coop-panel").hidden) $("coop-name").focus();
  };
  $("coop-create").onclick = () => request({ t: "create", map: MAP.id });
  $("coop-join").onclick = () => {
    const code = $("coop-code").value.trim().toUpperCase();
    if (code.length !== 4) return status("O código tem 4 letras.");
    request({ t: "join", code });
  };
  $("coop-code").onkeydown = (e) => e.key === "Enter" && $("coop-join").click();
  $("coop-mode-coop").onclick = () => net.ws?.send(JSON.stringify({ t: "mode", mode: "coop" }));
  $("coop-mode-hunter").onclick = () => net.ws?.send(JSON.stringify({ t: "mode", mode: "hunter" }));
  $("coop-start").onclick = () => net.ws?.send(JSON.stringify({ t: "start" }));
  $("coop-leave").onclick = leaveRoom;
  const invite = new URLSearchParams(location.search).get("sala");
  if (invite) {
    $("coop-panel").hidden = false;
    $("coop-code").value = invite;
    if (savedName()) request({ t: "join", code: invite });
    else status("Escreva seu nome e clique em Entrar.");
  }
}
