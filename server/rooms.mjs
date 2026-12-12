// Servidor de salas do modo cooperativo. Só repassa mensagens entre os
// jogadores da mesma sala; quem manda no Slender e nas quedas de energia é o
// anfitrião (o primeiro da sala, ou o seguinte se ele sair).
import { WebSocketServer } from "ws";

const PORT = Number(process.env.PORT || 5192);
const HOST = process.env.HOST || "127.0.0.1";
const MAX_PLAYERS = 4;
const MAPS = new Set(["nivel0", "mercado", "floresta", "nevasca", "garagem"]);
const rooms = new Map();
// Quem está no menu, fora de sala, e pediu a lista de salas.
const watchers = new Set();
let nextId = 1;

const clean = (name) =>
  String(name || "")
    .replace(/[^\p{L}\p{N} _.-]/gu, "")
    .trim()
    .slice(0, 16) || "Jogador";

function code() {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  let c;
  do c = Array.from({ length: 4 }, () => letters[Math.floor(Math.random() * letters.length)]).join("");
  while (rooms.has(c));
  return c;
}

function send(ws, msg) {
  if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(msg));
}

function summary() {
  return [...rooms.values()]
    .filter((r) => r.public)
    .map((r) => ({
      code: r.code,
      name: r.players.get(r.host)?.name || "Sala",
      map: r.map,
      mode: r.mode,
      players: r.players.size,
      max: MAX_PLAYERS,
      started: r.started,
    }));
}

let listTimer = null;
function publish() {
  // Agrupa mudanças próximas num só envio.
  if (listTimer) return;
  listTimer = setTimeout(() => {
    listTimer = null;
    const msg = { t: "list", rooms: summary() };
    for (const ws of watchers) send(ws, msg);
  }, 150);
}

function announce(room) {
  publish();
  const players = [...room.players.values()].map((p) => ({ id: p.id, name: p.name }));
  for (const p of room.players.values())
    send(p.ws, {
      t: "room",
      code: room.code,
      you: p.id,
      host: room.host,
      map: room.map,
      mode: room.mode,
      started: room.started,
      public: room.public,
      max: MAX_PLAYERS,
      players,
    });
}

function leave(ws) {
  const room = rooms.get(ws.room);
  if (!room) return;
  room.players.delete(ws.id);
  ws.room = null;
  if (!room.players.size) {
    rooms.delete(room.code);
    publish();
    return;
  }
  if (room.host === ws.id) room.host = room.players.keys().next().value;
  for (const p of room.players.values()) send(p.ws, { t: "left", id: ws.id });
  announce(room);
}

const wss = new WebSocketServer({ host: HOST, port: PORT, maxPayload: 4096 });

wss.on("connection", (ws) => {
  ws.id = nextId++;
  ws.alive = true;
  ws.budget = 60;
  ws.on("pong", () => (ws.alive = true));
  ws.on("message", (raw) => {
    // Limite simples: até 60 mensagens por segundo por jogador.
    if (--ws.budget < 0) return;
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    if (!msg || typeof msg !== "object") return;
    if (msg.t === "create") {
      leave(ws);
      const room = {
        code: code(),
        host: ws.id,
        map: MAPS.has(msg.map) ? msg.map : "nivel0",
        started: false,
        mode: "coop",
        public: msg.public !== false,
        players: new Map(),
      };
      rooms.set(room.code, room);
      room.players.set(ws.id, { id: ws.id, name: clean(msg.name), ws });
      ws.room = room.code;
      watchers.delete(ws);
      announce(room);
    } else if (msg.t === "list") {
      watchers.add(ws);
      send(ws, { t: "list", rooms: summary() });
    } else if (msg.t === "unlist") {
      watchers.delete(ws);
    } else if (msg.t === "join") {
      const room = rooms.get(String(msg.code || "").toUpperCase());
      if (!room) return send(ws, { t: "error", reason: "Sala não encontrada." });
      if (room.started) return send(ws, { t: "error", reason: "A partida dessa sala já começou." });
      if (room.players.size >= MAX_PLAYERS) return send(ws, { t: "error", reason: "A sala está cheia." });
      leave(ws);
      room.players.set(ws.id, { id: ws.id, name: clean(msg.name), ws });
      ws.room = room.code;
      watchers.delete(ws);
      announce(room);
    } else if (msg.t === "start" || msg.t === "lobby") {
      const room = rooms.get(ws.room);
      if (!room || room.host !== ws.id) return;
      room.started = msg.t === "start";
      if (room.started)
        for (const p of room.players.values()) send(p.ws, { t: "start", seed: Date.now() });
      announce(room);
    } else if (msg.t === "map") {
      const room = rooms.get(ws.room);
      if (!room || room.host !== ws.id || room.started || !MAPS.has(msg.map)) return;
      room.map = msg.map;
      announce(room);
    } else if (msg.t === "mode") {
      // "hunter": o anfitrião joga como o Slender contra os outros.
      const room = rooms.get(ws.room);
      if (!room || room.host !== ws.id || room.started) return;
      room.mode = msg.mode === "hunter" ? "hunter" : "coop";
      announce(room);
    } else if (msg.t === "msg") {
      const room = rooms.get(ws.room);
      if (!room) return;
      const data = JSON.stringify({ t: "msg", from: ws.id, data: msg.data });
      for (const p of room.players.values())
        if (p.id !== ws.id && p.ws.readyState === p.ws.OPEN) p.ws.send(data);
    } else if (msg.t === "visibility") {
      const room = rooms.get(ws.room);
      if (!room || room.host !== ws.id) return;
      room.public = !!msg.public;
      announce(room);
    } else if (msg.t === "leave") leave(ws);
  });
  ws.on("close", () => {
    watchers.delete(ws);
    leave(ws);
  });
});

setInterval(() => {
  for (const ws of wss.clients) {
    ws.budget = 60;
  }
}, 1000);

setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) {
      ws.terminate();
      continue;
    }
    ws.alive = false;
    ws.ping();
  }
}, 15000);

console.log("salas do slender em " + HOST + ":" + PORT);
