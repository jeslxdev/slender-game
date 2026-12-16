// Registo anónimo de acessos e partidas. Não pede nem envia dados pessoais:
// só um identificador aleatório guardado neste navegador e o que acontece no jogo.
const ENDPOINT = "/api/telemetry";
const HEARTBEAT = 30;

function visitorId() {
  try {
    let id = localStorage.getItem("limiar.visitor");
    if (!/^[a-f0-9]{32}$/.test(id || "")) {
      id = [...crypto.getRandomValues(new Uint8Array(16))]
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
      localStorage.setItem("limiar.visitor", id);
    }
    return id;
  } catch {
    return null;
  }
}

const visitor = location.protocol === "file:" ? null : visitorId();
let run = null;
let beat = 0;

function send(event, data = {}) {
  if (!visitor || import.meta.env.DEV) return;
  const body = JSON.stringify({ visitor, event, run: run?.id, ...data });
  try {
    if (
      navigator.sendBeacon?.(
        ENDPOINT,
        new Blob([body], { type: "application/json" }),
      )
    )
      return;
  } catch {
    // cai no fetch abaixo
  }
  fetch(ENDPOINT, {
    method: "POST",
    body,
    keepalive: true,
    headers: { "Content-Type": "application/json" },
  }).catch(() => {});
}

export function trackVisit() {
  send("visit", {
    screen: `${screen.width}x${screen.height}`,
    touch: matchMedia("(pointer: coarse)").matches,
    lang: navigator.language,
  });
}

export function trackStart(map) {
  if (run) trackEnd("abandoned", run.pages, run.time);
  run = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
    pages: 0,
    time: 0,
  };
  beat = 0;
  send("game_start", { map });
}

export function trackPage(pages, time) {
  if (!run) return;
  run.pages = pages;
  run.time = time;
  send("page", { pages, time: Math.round(time) });
}

/** Chamado a cada frame com o tempo da partida; manda sinal de vida a cada 30 s. */
export function trackTick(time) {
  if (!run) return;
  run.time = time;
  if (time - beat >= HEARTBEAT) {
    beat = time;
    send("heartbeat", { pages: run.pages, time: Math.round(time) });
  }
}

export function trackEnd(result, pages, time) {
  if (!run) return;
  send("game_end", { result, pages, time: Math.round(time) });
  run = null;
}

addEventListener("pagehide", () => {
  if (run) trackEnd("abandoned", run.pages, run.time);
});
