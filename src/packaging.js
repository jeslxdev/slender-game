// Embalagens, etiquetas de preço e cartazes do mercado, pintados em canvas.
// Marcas inventadas, com o ar de um mercado de estrada dos anos 90.
import { ITEMS } from "./roadside.js";
import { PRODUCTS, product, ATLAS, CELL, FRONT, cellAt, tagAt, POSTERS, labelAspect, priceText } from "./products.js";

const SANS = '"Barlow Condensed","Arial Narrow",Arial,sans-serif';
const TAU = Math.PI * 2;

function text(g, value, x, y, width, size, color, { weight = 800, align = "center", edge } = {}) {
  g.font = weight + " " + size + "px " + SANS;
  const fit = Math.min(1, width / g.measureText(value).width);
  // Encolhe a letra antes de a apertar, para o nome continuar legível.
  g.save();
  g.translate(x, y);
  g.scale(fit, Math.max(fit, .74));
  g.textAlign = align;
  g.textBaseline = "middle";
  if (edge) {
    g.strokeStyle = edge;
    g.lineWidth = size * .16;
    g.lineJoin = "round";
    g.strokeText(value, 0, 0);
  }
  g.fillStyle = color;
  g.fillText(value, 0, 0);
  g.restore();
}
const disc = (g, x, y, rx, ry = rx, turn = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, TAU); g.fill(); };
const shape = (g, points) => { g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
const line = (g, width, points) => { g.lineWidth = width; g.lineCap = "round"; g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };

// Cada desenho cabe num quadrado de -1 a 1. `a` é o destaque, `b` o fundo.
const icons = {
  cup(g, a, b) {
    g.fillStyle = "#efe6d0"; shape(g, [[-.62,-.15],[.42,-.15],[.27,.62],[-.47,.62]]);
    g.strokeStyle = "#efe6d0"; g.lineWidth = .13; g.beginPath(); g.arc(.45, .14, .23, -1.3, 1.5); g.stroke();
    g.fillStyle = "#1c0d09"; disc(g, -.1, -.15, .52, .13);
    g.strokeStyle = a; for (const x of [-.36,-.08,.2]) line(g, .08, [[x,-.36],[x+.09,-.53],[x-.03,-.7],[x+.07,-.9]]);
    g.fillStyle = a; disc(g, -.1, .74, .82, .1);
  },
  filter(g, a) { g.fillStyle = "#f3ead2"; shape(g, [[-.85,-.55],[.85,-.55],[.35,.7],[-.35,.7]]); g.strokeStyle = a; for (const x of [-.5,-.17,.17,.5]) line(g, .05, [[x,-.48],[x*.45,.62]]); },
  cube(g, a) { for (const [x,y] of [[-.45,.35],[.42,.35],[0,-.4]]) { g.fillStyle = a; g.fillRect(x-.37,y-.32,.74,.64); g.fillStyle = "#fff5"; g.fillRect(x-.37,y-.32,.74,.17); g.fillStyle = "#0004"; g.fillRect(x+.22,y-.32,.15,.64); } },
  cookie(g) { for (const [x,y] of [[.33,.22],[-.3,-.1]]) { g.fillStyle = "#5e3412"; disc(g,x,y+.04,.62); g.fillStyle = "#dfab5c"; disc(g,x,y,.58); g.fillStyle = "#8d571f"; for (let i=0;i<9;i++) disc(g,x+.36*Math.cos(i*.7),y+.36*Math.sin(i*.7),.045); disc(g,x,y,.05); } },
  cow(g, a) {
    g.fillStyle = "#1c1714"; disc(g,-.68,-.28,.26,.13,.4); disc(g,.68,-.28,.26,.13,-.4);
    g.fillStyle = "#f1ecdf"; disc(g,0,-.03,.5,.7); g.fillStyle = "#1c1714"; disc(g,.24,-.26,.23,.33,.3);
    g.fillStyle = "#c98f80"; disc(g,0,.47,.42,.27); g.fillStyle = "#1c1714"; disc(g,-.15,.46,.06); disc(g,.15,.46,.06);
    // Olhos sem pupila.
    g.fillStyle = "#fffdf0"; disc(g,-.2,-.16,.09); disc(g,.22,-.16,.09);
  },
  wolf(g, a) { g.fillStyle = "#1e1210"; shape(g,[[-.75,-.85],[-.25,-.42],[.25,-.42],[.75,-.85],[.7,.05],[.22,.72],[0,.86],[-.22,.72],[-.7,.05]]); g.fillStyle = a; shape(g,[[-.48,-.1],[-.14,.06],[-.4,.12]]); shape(g,[[.48,-.1],[.14,.06],[.4,.12]]); g.fillStyle = "#f3e6cd"; shape(g,[[-.2,.5],[-.1,.5],[-.15,.68]]); shape(g,[[.2,.5],[.1,.5],[.15,.68]]); },
  grain(g, a) { for (let i=0;i<34;i++) { const t=i*2.4, r=.16*Math.sqrt(i); g.fillStyle = i%3 ? "#fffdf2" : "#c8bd98"; disc(g,r*Math.cos(t),r*Math.sin(t)*.8,.15,.055,t*1.7); } },
  bean(g, a) { for (let i=0;i<24;i++) { const t=i*2.4, r=.18*Math.sqrt(i); g.fillStyle = i%3 ? "#c99561" : "#8d5530"; disc(g,r*Math.cos(t),r*Math.sin(t)*.8,.17,.11,t); g.fillStyle="#4b2614"; disc(g,r*Math.cos(t),r*Math.sin(t)*.8,.05,.02,t); } },
  pasta(g, a) { g.strokeStyle = a; for (let i=-7;i<=7;i++) line(g,.055,[[i*.1,-.9],[i*.045,0],[i*.1,.9]]); g.fillStyle = "#b32b20"; g.fillRect(-.4,-.12,.8,.24); },
  wheat(g, a) { g.strokeStyle = a; g.fillStyle = a; for (const x of [-.45,0,.45]) { line(g,.05,[[x*.4,.9],[x,-.7]]); for (let i=0;i<6;i++) for (const s of [-1,1]) disc(g,x*(1-i*.08)+s*.1,-.75+i*.18,.12,.055,-s*.9); } },
  salt(g, a) { g.fillStyle = a; for (let i=0;i<30;i++) { const t=i*2.4, r=.16*Math.sqrt(i); g.save(); g.translate(r*Math.cos(t),r*Math.sin(t)*.7+.1); g.rotate(t); g.fillStyle = i%2 ? "#ffffff" : a+"88"; g.fillRect(-.08,-.08,.16,.16); g.restore(); } },
  fish(g, a) { g.fillStyle = "#c5d3d8"; disc(g,-.12,0,.68,.27); shape(g,[[.42,0],[.95,-.34],[.95,.34]]); g.fillStyle = "#6d8894"; disc(g,-.12,-.12,.6,.12); g.fillStyle = "#fff"; disc(g,-.52,-.04,.09); g.fillStyle = "#a3170f"; disc(g,-.52,-.04,.045); },
  corn(g, a) { g.fillStyle = "#1d4a24"; disc(g,-.3,.3,.24,.75,.5); disc(g,.3,.3,.24,.75,-.5); for (let y=-8;y<=6;y++) for (let x=-3;x<=3;x++) { const w=1-((y+1)/9)**2; if (Math.abs(x)>3.4*Math.sqrt(Math.max(0,w))) continue; g.fillStyle = (x+y)%2 ? a : "#c9951f"; disc(g,x*.11,y*.105,.062); } },
  tomato(g, a) { g.fillStyle = "#e04a2c"; disc(g,-.28,.12,.46,.42); disc(g,.28,.12,.46,.42); g.fillStyle = "#f58a5e"; disc(g,-.4,-.06,.13,.08,-.5); g.fillStyle = "#3d6b2c"; for (let i=0;i<5;i++) disc(g,.2*Math.cos(i*1.26-1.5),-.26+.08*Math.sin(i*1.26-1.5),.22,.06,i*1.26-1.5); g.fillStyle = "#e04a2c"; shape(g,[[-.06,.5],[.06,.5],[.03,.95],[-.03,.95]]); },
  drop(g, a) { g.fillStyle = a; g.beginPath(); g.moveTo(0,-.9); g.bezierCurveTo(.2,-.4,.62,-.05,.62,.32); g.arc(0,.32,.62,0,Math.PI); g.bezierCurveTo(-.62,-.05,-.2,-.4,0,-.9); g.fill(); g.fillStyle = "#fff9"; disc(g,-.25,.3,.1,.24,.3); },
  eye(g, a) { g.fillStyle = "#f4efda"; g.beginPath(); g.moveTo(-.95,0); g.quadraticCurveTo(0,-.95,.95,0); g.quadraticCurveTo(0,.95,-.95,0); g.fill(); g.fillStyle = a; disc(g,0,0,.4); g.fillStyle = "#0a0706"; disc(g,0,0,.1,.36); g.strokeStyle = "#a8231a"; for (const s of [-1,1]) for (const y of [-.13,.02,.15]) line(g,.025,[[s*.8,y*.4],[s*.6,y],[s*.44,y*.8]]); },
  leaf(g, a) { g.fillStyle = a; disc(g,-.3,0,.3,.72,.6); disc(g,.3,0,.3,.72,-.6); disc(g,0,-.2,.26,.7); g.strokeStyle = "#0005"; line(g,.04,[[0,.8],[0,-.7]]); },
  bubble(g, a) { for (const [x,y,r] of [[-.3,.3,.46],[.42,.05,.34],[-.05,-.5,.27],[.5,.65,.17],[-.62,-.35,.15]]) { g.fillStyle = a; disc(g,x,y,r); g.fillStyle = "#fffa"; disc(g,x-r*.35,y-r*.35,r*.24); } },
  moon(g, a, b) { g.fillStyle = a; disc(g,0,0,.82); g.fillStyle = b; disc(g,.12,-.05,.7); g.fillStyle = a; for (const [x,y] of [[.3,-.3],[-.05,.25],[.38,.2]]) disc(g,x,y,.045); },
  grapes(g, a) { g.fillStyle = "#3f6b2f"; disc(g,.15,-.72,.32,.17,-.3); for (let r=0;r<5;r++) for (let i=0;i<5-r;i++) { const x=(i-(4-r)/2)*.32, y=-.4+r*.28; g.fillStyle = a; disc(g,x,y,.18); g.fillStyle = "#fff5"; disc(g,x-.06,y-.06,.05); } },
  burst(g, a) { g.fillStyle = a; shape(g,Array.from({length:28},(_,i)=>{const r=i%2?.55:.95,t=i*TAU/28;return [r*Math.cos(t),r*Math.sin(t)];})); g.fillStyle = "#fff"; disc(g,0,0,.46); g.fillStyle = "#b9261d"; disc(g,0,0,.3); g.fillStyle = "#fff"; disc(g,0,0,.13); },
  wave(g, a) { g.strokeStyle = a; for (const y of [-.45,0,.45]) line(g,.17,Array.from({length:17},(_,i)=>[-.85+i*.106,y+.15*Math.sin(i*.9)])); },
  roll(g, a) { g.fillStyle = "#fbfaf4"; g.fillRect(-.55,-.4,1.1,1); disc(g,0,.6,.55,.2); g.fillStyle = "#d8d5ca"; disc(g,0,-.4,.55,.2); g.fillStyle = a; disc(g,0,-.4,.2,.075); },
  flame(g, a) { g.fillStyle = "#b3261a"; g.beginPath(); g.moveTo(.05,-.95); g.bezierCurveTo(.2,-.45,.7,-.2,.55,.4); g.bezierCurveTo(.4,.95,-.45,.95,-.55,.38); g.bezierCurveTo(-.62,-.05,-.2,-.2,.05,-.95); g.fill(); g.fillStyle = "#ffd65a"; g.beginPath(); g.moveTo(0,-.2); g.bezierCurveTo(.4,.2,.35,.75,0,.78); g.bezierCurveTo(-.35,.75,-.35,.25,0,-.2); g.fill(); },
  candle(g, a) { for (const [x,h] of [[-.5,.75],[0,1.1],[.5,.55]]) { g.fillStyle = "#e9dcbd"; g.fillRect(x-.15,.85-h,.3,h); g.fillStyle = "#cbb98d"; g.fillRect(x+.05,.85-h,.1,h); g.fillStyle = a; disc(g,x,.68-h,.085,.17); } },
  chip(g, a) { for (const [x,y,t] of [[-.3,-.2,.4],[.35,0,-.5],[-.05,.4,.1]]) { g.save(); g.translate(x,y); g.rotate(t); g.fillStyle = "#f3cf6a"; disc(g,0,0,.5,.32); g.strokeStyle = "#c28c25"; for (const k of [-.25,-.08,.09,.26]) line(g,.04,[[k,-.22],[k,.22]]); g.restore(); } },
};
function icon(g, name, x, y, size, a, b) {
  g.save();
  g.translate(x, y);
  g.scale(size, size);
  icons[name](g, a, b);
  g.restore();
}

/** Rótulo com 256 de altura e a largura da peça, centrado em x=0. */
export function paintLabel(g, p, aspect = labelAspect(p)) {
  const [bg, accent, ink] = p.look, H = 256, W = H * aspect;
  const round = p.form === "can" || p.form === "bottle";
  const safe = W * (round ? .64 : .88);
  g.fillStyle = bg;
  g.fillRect(-W / 2, 0, W, H);
  const index = PRODUCTS.findIndex((q) => q.id === p.id);
  if (aspect > 2.2) {
    // Lata baixa: desenho à esquerda, nome à direita.
    g.fillStyle = accent;
    g.fillRect(-W / 2, 0, W, 34);
    g.fillRect(-W / 2, 222, W, 34);
    icon(g, p.icon, -W * .27, 130, 78, accent, bg);
    text(g, p.brand, W * .19, 74, W * .5, 48, accent);
    text(g, p.name, W * .19, 128, W * .54, 82, ink);
    text(g, p.kind + "  " + p.size, W * .19, 190, W * .52, 36, ink, { weight: 600 });
    return;
  }
  const style = index % 3;
  if (style === 0) {
    g.fillStyle = accent;
    g.fillRect(-W / 2, 0, W, 54);
    g.fillRect(-W / 2, 60, W, 4);
    g.fillRect(-W / 2, 236, W, 20);
  } else if (style === 1) {
    g.fillStyle = accent;
    g.beginPath();
    g.moveTo(-W / 2, 0); g.lineTo(W / 2, 0); g.lineTo(W / 2, 44);
    g.quadraticCurveTo(0, 82, -W / 2, 44);
    g.fill();
    g.fillRect(-W / 2, 226, W, 5);
  } else {
    g.fillStyle = accent;
    for (const s of [-1, 1]) g.fillRect(s * W * .47 - W * .02, 0, W * .04, H);
    g.fillRect(-W / 2, 10, W, 44);
    g.fillRect(-W / 2, 240, W, 7);
  }
  text(g, p.brand, 0, 31, safe, 40, bg);
  text(g, p.name, 0, 98, safe, 68, ink);
  text(g, p.kind, 0, 135, safe, 25, ink, { weight: 600 });
  // O peso fica à direita e o desenho desvia-se para não o tapar.
  const size = Math.min(40, safe * .27);
  icon(g, p.icon, -safe * .17, 188, size, accent, bg);
  text(g, p.size, safe / 2, 212, safe * .34, 23, ink, { weight: 700, align: "right" });
}

function barcode(g, x, y, w, h, random) {
  g.fillStyle = "#f4f0e2";
  g.fillRect(x, y, w, h);
  g.fillStyle = "#1b1714";
  for (let i = x + 2; i < x + w - 2; i += 1 + random() * 2.4) g.fillRect(i, y + 2, .5 + random() * 1.4, h - 4);
}

function wear(g, x, y, w, h, random, amount) {
  for (let i = 0; i < amount; i++) {
    g.fillStyle = random() < .6 ? "#1a0f0826" : "#fff6dc1f";
    g.fillRect(x + random() * w, y + random() * h, 1 + random() * 3, 1 + random() * 2);
  }
  // Vincos e pó acumulado junto da base.
  g.strokeStyle = "#fffbe81c";
  for (let i = 0; i < 3; i++) {
    const a = x + random() * w, b = y + random() * h;
    g.lineWidth = .7 + random();
    g.beginPath(); g.moveTo(a, b); g.lineTo(a + (random() - .5) * 60, b + random() * 60); g.stroke();
  }
  const dust = g.createLinearGradient(0, y, 0, y + h);
  dust.addColorStop(0, "#1b120a22"); dust.addColorStop(.2, "#0000"); dust.addColorStop(.72, "#0000"); dust.addColorStop(1, "#1b120a66");
  g.fillStyle = dust;
  g.fillRect(x, y, w, h);
}
function clipped(g, x, y, w, h, draw) {
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  draw();
  g.restore();
}

function tag(g, p, [x, y, w, h], random, offer) {
  clipped(g, x, y, w, h, () => {
    g.fillStyle = offer ? "#dcb52f" : "#dcd4b8";
    g.fillRect(x, y, w, h);
    g.fillStyle = offer ? "#a3231a" : "#28392f";
    g.fillRect(x, y, w, 40);
    text(g, p.name + " " + p.brand, x + 10, y + 21, w - 20, 31, "#fbf3da", { align: "left" });
    const ink = offer ? "#8d1710" : "#1b1613";
    text(g, "R$", x + 10, y + 58, 40, 28, ink, { align: "left" });
    text(g, p.size, x + 10, y + 80, 62, 17, ink, { align: "left", weight: 600 });
    text(g, priceText(p.price), x + 164, y + 85, 166, 84, ink);
    if (offer) text(g, "OFERTA", x + 10, y + 107, 64, 20, ink, { align: "left" });
    else barcode(g, x + 10, y + 94, 56, 25, random);
    wear(g, x, y, w, h, random, 90);
  });
}

const posters = {
  oferta(g) {
    g.fillStyle = "#d9b233"; g.fillRect(0, 0, 512, 512);
    g.fillStyle = "#a3231a"; g.fillRect(0, 0, 512, 124); g.fillRect(0, 452, 512, 60);
    text(g, "OFERTA DA NOITE", 256, 66, 470, 92, "#fff3cf");
    text(g, "ARROZ CAMPO SANTO 1 kg", 256, 166, 460, 50, "#3b130d");
    text(g, "R$", 62, 250, 80, 70, "#8d1710");
    text(g, priceText(product.arroz.price), 306, 316, 350, 250, "#8d1710");
    text(g, "leve antes que ele chegue", 256, 482, 460, 36, "#fff3cf", { weight: 600 });
  },
  dinheiro(g) {
    g.fillStyle = "#d8d0b6"; g.fillRect(0, 0, 512, 512);
    g.strokeStyle = "#7c1a13"; g.lineWidth = 14; g.strokeRect(18, 18, 476, 476);
    text(g, "SÓ DINHEIRO", 256, 118, 430, 112, "#7c1a13");
    text(g, "NÃO ACEITAMOS CARTÃO", 256, 214, 430, 56, "#1d1815");
    text(g, "NÃO ACEITAMOS CHEQUE", 256, 280, 430, 56, "#1d1815");
    text(g, "NÃO ACEITAMOS PROMESSA", 256, 346, 430, 56, "#1d1815");
    text(g, "não chame o vendedor pelo nome", 256, 436, 420, 38, "#7c1a13", { weight: 600 });
  },
  // Os quatro itens à venda no balcão, com os preços da loja.
  tabela(g) {
    g.fillStyle = "#152620"; g.fillRect(0, 0, 512, 512);
    g.fillStyle = "#a3231a"; g.fillRect(0, 0, 512, 92);
    text(g, "PEÇA AO VENDEDOR", 256, 49, 460, 68, "#ffeec4");
    ITEMS.forEach(({ name, price }, i) => {
      const y = 150 + i * 88;
      text(g, name.toUpperCase(), 28, y, 296, 58, "#e6ddba", { align: "left", weight: 700 });
      text(g, priceText(price), 486, y, 150, 76, "#f0c54a", { align: "right" });
      g.fillStyle = "#e6ddba40"; g.fillRect(28, y + 40, 456, 3);
    });
  },
  aviso(g) {
    g.fillStyle = "#cfc6aa"; g.fillRect(0, 0, 512, 512);
    g.fillStyle = "#1d1815"; g.fillRect(0, 0, 512, 104);
    text(g, "VOCÊ VIU?", 256, 56, 440, 92, "#e9dfc2");
    g.fillStyle = "#6b6655"; g.fillRect(146, 126, 220, 236);
    g.fillStyle = "#24211c"; disc(g, 256, 224, 52, 70); shape(g, [[160,362],[196,300],[316,300],[352,362]]);
    // A fotografia ficou riscada onde devia estar o rosto.
    g.strokeStyle = "#0b0a09"; for (let i = 0; i < 17; i++) line(g, 5, [[204 + i * 6, 172 + (i * 37) % 40], [212 + (i * 29) % 96, 268 - (i * 23) % 50]]);
    text(g, "PAROU AQUI PARA ABASTECER", 256, 398, 440, 44, "#1d1815");
    text(g, "KM 47  •  NÃO SAIU", 256, 452, 440, 52, "#7c1a13");
  },
};

/** Pinta o atlas inteiro. `random` vem de uma semente fixa. */
export function paintAtlas(g, random) {
  g.fillStyle = "#6b6455";
  g.fillRect(0, 0, ATLAS, ATLAS);
  PRODUCTS.forEach((p, i) => {
    const [x, y] = cellAt(i), aspect = labelAspect(p), side = x + FRONT;
    clipped(g, x, y, FRONT, CELL, () => {
      g.save();
      g.translate(x + FRONT / 2, y);
      g.scale(FRONT / (CELL * aspect), 1);
      paintLabel(g, p, aspect);
      g.restore();
      wear(g, x, y, FRONT, CELL, random, 260);
    });
    // Lateral: faixa da marca, ingredientes, código de barras e validade.
    clipped(g, side, y, 56, 160, () => {
      g.fillStyle = p.look[0]; g.fillRect(side, y, 56, 160);
      g.fillStyle = p.look[1]; g.fillRect(side, y, 56, 26);
      text(g, p.name, side + 28, y + 14, 48, 17, p.look[0]);
      g.fillStyle = p.look[2];
      for (let row = 0; row < 11; row++) g.fillRect(side + 7, y + 36 + row * 6, 28 + random() * 14, 2);
      barcode(g, side + 7, y + 108, 42, 26, random);
      text(g, "VAL 11/96", side + 28, y + 146, 46, 12, p.look[2], { weight: 600 });
      wear(g, side, y, 56, 160, random, 60);
    });
    [p.body ?? p.look[0], p.cap ?? p.look[1], "#a9aaa4"].forEach((color, row) => {
      g.fillStyle = color;
      g.fillRect(side, y + 160 + row * 32, 56, 32);
      wear(g, side, y + 160 + row * 32, 56, 32, random, 14);
    });
    tag(g, p, tagAt(i), random, i % 9 === 6);
  });
  for (const [name, [x, y]] of Object.entries(POSTERS)) {
    clipped(g, x, y, 512, 512, () => {
      g.save();
      g.translate(x, y);
      posters[name](g);
      g.restore();
      wear(g, x, y, 512, 512, random, 900);
    });
  }
}
