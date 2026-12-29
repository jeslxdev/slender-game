// Produtos do mercado da Rodovia 47: catálogo, arrumação das prateleiras e
// geometria. As embalagens são pintadas em packaging.js, num único atlas.
import * as T from "three";

// Medidas em metros. Nas latas e garrafas `w` é o diâmetro. `look` traz fundo,
// destaque e letra do rótulo; `body` é a cor do resto da embalagem.
export const PRODUCTS = [
  { id:"cafe", name:"CAFÉ", brand:"SERRA NEGRA", kind:"torrado e moído", size:"500 g", price:11.9, form:"brick", w:.21,h:.30,d:.15, look:["#3a1712","#c9963c","#f6e3b4"], icon:"cup" },
  { id:"filtro", name:"FILTRO", brand:"COADOR", kind:"de papel nº 103", size:"30 un", price:3.4, form:"box", w:.25,h:.21,d:.12, look:["#d9cba4","#7d2f20","#4a1f16"], icon:"filter" },
  { id:"acucar", name:"AÇÚCAR", brand:"CRISTALINO", kind:"refinado", size:"1 kg", price:4.2, form:"bag", w:.23,h:.30,d:.17, look:["#e6e3d6","#24568a","#173a62"], icon:"cube" },
  { id:"biscoito", name:"BISCOITO", brand:"DONA CIDA", kind:"de maisena", size:"200 g", price:3.8, form:"box", w:.27,h:.19,d:.13, look:["#c8901f","#7a1d16","#fff1c9"], icon:"cookie" },
  { id:"leitepo", name:"LEITE EM PÓ", brand:"BOA VACA", kind:"integral", size:"400 g", price:14.5, form:"can", w:.21,h:.27, look:["#e8dfbd","#1d5a3c","#17402c"], icon:"cow" },
  { id:"choco", name:"ACHOCOLATADO", brand:"LOBO", kind:"em pó instantâneo", size:"400 g", price:8.9, form:"can", w:.20,h:.26, look:["#a3301d","#e0b23a","#fff0c2"], icon:"wolf" },

  { id:"arroz", name:"ARROZ", brand:"CAMPO SANTO", kind:"agulhinha tipo 1", size:"1 kg", price:7.9, form:"bag", w:.25,h:.33,d:.18, look:["#e4ddc4","#a22a1f","#7a1b14"], icon:"grain" },
  { id:"feijao", name:"FEIJÃO", brand:"TERRA PRETA", kind:"carioca tipo 1", size:"1 kg", price:8.4, form:"bag", w:.25,h:.31,d:.18, look:["#6b3320","#d9b36c","#fae7bd"], icon:"bean" },
  { id:"macarrao", name:"MACARRÃO", brand:"NONNA ZITA", kind:"espaguete nº 8", size:"500 g", price:4.6, form:"bag", w:.23,h:.33,d:.13, look:["#1f4d7c","#e3bb48","#fff4cf"], icon:"pasta" },
  { id:"farinha", name:"FARINHA", brand:"CASA VELHA", kind:"de mandioca torrada", size:"1 kg", price:5.2, form:"bag", w:.25,h:.30,d:.18, look:["#d8b56a","#5a2d17","#4a2412"], icon:"wheat" },
  { id:"sal", name:"SAL GROSSO", brand:"SALINA", kind:"não iodado", size:"1 kg", price:12, form:"bag", w:.24,h:.30,d:.17, look:["#dfe4e6","#1c3f6b","#132c4c"], icon:"salt" },
  { id:"sardinha", name:"SARDINHA", brand:"MAR FUNDO", kind:"em óleo comestível", size:"125 g", price:6.3, form:"tin", w:.27,h:.09,d:.17, look:["#1b4e74","#d8a531","#fdf0c8"], icon:"fish" },
  { id:"milho", name:"MILHO VERDE", brand:"ESPANTALHO", kind:"em conserva", size:"200 g", price:4.9, form:"can", w:.19,h:.21, look:["#2f6b35","#e6bd36","#fff5c6"], icon:"corn" },
  { id:"extrato", name:"EXTRATO", brand:"SANGRIA", kind:"de tomate", size:"340 g", price:3.9, form:"can", w:.19,h:.22, look:["#96201a","#e9d9a4","#fff0cd"], icon:"tomato" },
  { id:"oleo", name:"ÓLEO", brand:"LUME", kind:"de soja refinado", size:"900 ml", price:7.5, form:"bottle", w:.18,h:.35, body:"#c79a35", cap:"#b8322a", look:["#e9cf57","#2b6a3b","#1f4a2b"], icon:"drop" },

  { id:"energetico", name:"ENERGÉTICO", brand:"VIGÍLIA", kind:"não durma agora", size:"473 ml", price:8, form:"can", w:.15,h:.29, look:["#101113","#b7e03a","#e9f7c0"], icon:"eye" },
  { id:"guarana", name:"GUARANÁ", brand:"MATA FUNDA", kind:"refrigerante", size:"2 L", price:6.5, form:"bottle", w:.19,h:.36, body:"#2c4a24", cap:"#c9c3a8", look:["#1f6a35","#d43f28","#fff3c9"], icon:"leaf" },
  { id:"cola", name:"KOLA 47", brand:"POSTO", kind:"refrigerante", size:"2 L", price:6.9, form:"bottle", w:.19,h:.36, body:"#24100c", cap:"#a92a1f", look:["#a32219","#f1e6cb","#fff6e0"], icon:"bubble" },
  { id:"agua", name:"ÁGUA", brand:"FONTE FRIA", kind:"mineral sem gás", size:"1,5 L", price:3, form:"bottle", w:.18,h:.35, body:"#86aebb", cap:"#2c5f94", look:["#d6e6ea","#2a6796","#153f66"], icon:"drop" },
  { id:"cerveja", name:"CERVEJA", brand:"SEM LUA", kind:"tipo escura", size:"350 ml", price:4.5, form:"can", w:.16,h:.25, look:["#c1932f","#1d1712","#1d1712"], icon:"moon" },
  { id:"suco", name:"SUCO DE UVA", brand:"PARREIRAL", kind:"integral", size:"1 L", price:9.8, form:"bottle", w:.18,h:.35, body:"#2d1230", cap:"#c9b26a", look:["#e6dbc0","#5a2064","#43164c"], icon:"grapes" },
  { id:"leite", name:"LEITE", brand:"BOA VACA", kind:"longa vida integral", size:"1 L", price:5.4, form:"box", w:.18,h:.34,d:.17, look:["#e7e8e2","#2560a0","#173f70"], icon:"cow" },

  { id:"sabao", name:"SABÃO EM PÓ", brand:"ALVO", kind:"remove manchas difíceis", size:"1 kg", price:5.5, form:"box", w:.27,h:.34,d:.13, look:["#1f63a8","#f0c63c","#fffbe6"], icon:"burst" },
  { id:"sanitaria", name:"ÁGUA SANITÁRIA", brand:"CLARA", kind:"cloro ativo", size:"1 L", price:4.3, form:"bottle", w:.19,h:.35, body:"#c9ccc4", cap:"#2a5b9c", look:["#2a5b9c","#f2f2ea","#f7fbff"], icon:"wave" },
  { id:"detergente", name:"DETERGENTE", brand:"LÍMPIDO", kind:"neutro", size:"500 ml", price:2.9, form:"bottle", w:.15,h:.32, body:"#88a84b", cap:"#d8d4c2", look:["#e9ecd2","#4c7a2b","#2f521a"], icon:"bubble" },
  { id:"papel", name:"PAPEL HIGIÊNICO", brand:"NUVEM", kind:"folha dupla", size:"4 rolos", price:6.2, form:"box", w:.28,h:.29,d:.24, look:["#dfe0dc","#7d6aa3","#4d3f70"], icon:"roll" },
  { id:"fluido", name:"FLUIDO", brand:"CHAMA", kind:"para isqueiro", size:"133 ml", price:10, form:"tin", w:.15,h:.26,d:.10, look:["#d9a51f","#a1231a","#2a1510"], icon:"flame" },
  { id:"velas", name:"VELAS", brand:"SETE DIAS", kind:"acenda antes da noite", size:"8 un", price:5, form:"box", w:.24,h:.19,d:.13, look:["#241a2c","#e2b655","#f6e6bf"], icon:"candle" },

  { id:"chocolate", name:"CHOCOLATE", brand:"BREU", kind:"meio amargo", size:"90 g", price:3.5, form:"box", w:.15,h:.19,d:.05, look:["#24110d","#a9742b","#f0d7a2"], icon:"cube" },
  { id:"batata", name:"BATATA", brand:"PALHA SECA", kind:"frita ondulada", size:"96 g", price:6, form:"bag", w:.16,h:.20,d:.09, look:["#d3a022","#a2261c","#7b1610"], icon:"chip" },
  { id:"chiclete", name:"CHICLETE", brand:"GELO SECO", kind:"sabor menta", size:"5 un", price:1.5, form:"box", w:.15,h:.10,d:.10, look:["#1d6f6a","#e3f1e4","#f4fff5"], icon:"leaf" },
  { id:"fosforos", name:"FÓSFOROS", brand:"OLHO MORTO", kind:"cabeça vermelha", size:"40 un", price:1.2, form:"box", w:.15,h:.10,d:.10, look:["#b8982f","#8f1d17","#5a100c"], icon:"eye" },
];
export const product = Object.fromEntries(PRODUCTS.map((p, i) => [p.id, { ...p, index: i }]));
export const priceText = (value) => value.toFixed(2).replace(".", ",");

// Cada corredor vende o que a placa anuncia. O sal e as velas ficam à mão.
export const STOCK = {
  10: ["cafe","leitepo","biscoito","acucar","choco","filtro"],
  12: ["arroz","feijao","macarrao","milho","sal","extrato","farinha","sardinha","oleo"],
  14: ["guarana","agua","cola","leite","cerveja","suco","energetico"],
  16: ["sabao","sanitaria","papel","detergente","velas","fluido"],
};
export const COLD = ["guarana","cerveja","cola","agua","energetico","suco"];
export const IMPULSE = ["chocolate","batata","chiclete","fosforos","chocolate"];

export const SLOTS = 10, PITCH = .317;
// Três grupos por prateleira, cada um com a sua etiqueta de preço.
const GROUPS = [[0,3],[3,7],[7,10]];
/** Prateleira de um corredor: o que está em cada vaga e onde ficam as etiquetas. */
export function shelfPlan(x, z, level, side) {
  const stock = STOCK[x], items = [], tags = [];
  GROUPS.forEach(([from, to], g) => {
    const id = stock[(level * 3 + g + (z - 14) * 2 + (side > 0 ? 0 : 4)) % stock.length];
    tags.push({ id, slot: (from + to - 1) / 2 });
    for (let k = from; k < to; k++) {
      const seed = (x*13 + z*17 + k*5 + level*7 + side*3 + z*k) % 37;
      const empty = seed < (x === 16 ? 14 : 6) || (level === 3 && z === 16);
      // Uma vaga vazia às vezes ainda tem a embalagem do fundo.
      if (empty && (seed % 2 || level === 3)) continue;
      items.push({ id, slot: k, back: empty, fallen: !empty && seed === 36, turn: ((seed * 7) % 11 - 5) * .022 });
    }
  });
  return { items, tags };
}

/** Aumenta as embalagens pequenas para encherem a vaga sem tocar na de cima. */
export function shelfScale(id) {
  const { w, h, form } = product[id];
  return Math.min(.272 / w, (id === "sardinha" ? .125 : .372) / h, form === "bottle" ? 1.1 : 1.3);
}

// Atlas de 2048 px: 8 colunas de produtos, depois etiquetas e cartazes.
export const ATLAS = 2048, CELL = 256, FRONT = 200;
export const cellAt = (i) => [(i % 8) * CELL, Math.floor(i / 8) * CELL];
export const tagAt = (i) => [(i % 8) * CELL, 1024 + Math.floor(i / 8) * 128, CELL, 128];
export const POSTERS = { oferta:[0,1536], dinheiro:[512,1536], tabela:[1024,1536], aviso:[1536,1536] };
/** Proporção do rótulo já aberto: meia volta nas peças redondas. */
export function labelAspect(p) {
  if (p.form === "can") return Math.PI * p.w / 2 / p.h;
  if (p.form === "bottle") return Math.PI * p.w / 2 / (p.h * .62);
  return p.w / p.h;
}

function remap(geo, x, y, w, h, inset = 3) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, (x + inset + uv.getX(i) * (w - inset * 2)) / ATLAS,
      1 - (y + inset + (1 - uv.getY(i)) * (h - inset * 2)) / ATLAS);
  return geo;
}
/** Peças de um produto apoiado em y=0, com a frente (e o verso) em Z. */
export function productParts(id) {
  const p = product[id], [x, y] = cellAt(p.index), parts = [];
  // Coluna da direita da célula: lateral impressa, cor do corpo, tampa e metal.
  const plain = (geo, row) => parts.push(remap(geo, x + FRONT + 8, y + 160 + row * 32, 40, 32, 9));
  const { w, h, d } = p;
  if (p.form === "can" || p.form === "bottle") {
    const r = w / 2, tall = p.form === "can" ? h : h * .62;
    for (const start of [-Math.PI / 2, Math.PI / 2])
      parts.push(remap(new T.CylinderGeometry(r, r, tall, 5, 1, true, start, Math.PI).translate(0, tall / 2, 0), x, y, FRONT, CELL));
    if (p.form === "can") {
      // Virolas de metal, um pouco para dentro do rótulo.
      plain(new T.CylinderGeometry(r * .95, r * .95, h + .014, 10).translate(0, h / 2, 0), 2);
    } else {
      plain(new T.CylinderGeometry(r * .36, r, h * .2, 10, 1, true).translate(0, h * .72, 0), 0);
      plain(new T.CylinderGeometry(r * .36, r * .36, h * .1, 8, 1, true).translate(0, h * .86, 0), 0);
      plain(new T.CircleGeometry(r, 10).rotateX(Math.PI / 2).translate(0, .003, 0), 0);
      plain(new T.CylinderGeometry(r * .43, r * .43, h * .09, 8).translate(0, h * .945, 0), 1);
    }
    return parts;
  }
  const bag = p.form === "bag" || p.form === "brick";
  const box = new T.BoxGeometry(w, h, d, bag ? 2 : 1, bag ? 3 : 1, 1).translate(0, h / 2, 0);
  if (bag) {
    // Saco: barriga cheia, topo fechado e base mais estreita.
    const pos = box.attributes.position, soft = p.form === "bag";
    for (let i = 0; i < pos.count; i++) {
      const t = pos.getY(i) / h, middle = 1 - Math.abs(pos.getX(i)) / (w / 2);
      const depth = t > .9 ? (soft ? .16 : .55) : t > .5 ? .94 : t > .1 ? 1.08 : .86;
      pos.setZ(i, pos.getZ(i) * depth * (soft ? .8 + .28 * middle : 1));
      if (soft && t > .1 && t < .9) pos.setX(i, pos.getX(i) * 1.05);
    }
    box.computeVertexNormals();
  }
  // Separa frente e verso, laterais e tampa conforme a normal original da caixa.
  const uv = box.attributes.uv;
  for (const { start, count, materialIndex: face } of box.groups) {
    const seen = new Set(box.index.array.slice(start, start + count));
    const [rx, ry, rw, rh, inset] = face > 3 ? [x, y, FRONT, CELL, 3]
      : face < 2 ? [x + FRONT, y, 56, 160, 4]
      : p.form === "tin" ? [x + FRONT + 8, y + 224, 40, 32, 9] : [x + FRONT + 8, y + 160, 40, 32, 9];
    for (const i of seen)
      uv.setXY(i, (rx + inset + uv.getX(i) * (rw - inset * 2)) / ATLAS,
        1 - (ry + inset + (1 - uv.getY(i)) * (rh - inset * 2)) / ATLAS);
  }
  box.clearGroups();
  return [box];
}

/** Placa plana com um recorte do atlas (etiqueta ou cartaz), de frente para +Z. */
export const plate = (w, h, rect) => remap(new T.PlaneGeometry(w, h), ...rect, 2);

/** Ferramentas de cenário: tudo entra no mesmo lote e numa só textura. */
export function stocker(push, material) {
  const cache = new Map();
  return {
    goods(id, x, y, z, yaw = 0, { scale = 1, fallen = false } = {}) {
      if (!cache.has(id)) cache.set(id, productParts(id));
      const p = product[id];
      for (const part of cache.get(id)) {
        const geo = part.clone();
        // Tombado de lado: o rótulo continua virado para o corredor.
        if (fallen) geo.translate(0, -p.h / 2, 0).rotateZ(Math.PI / 2).translate(0, p.w / 2, 0).scale(.86, .86, .86);
        push(geo.scale(scale, scale, scale).rotateY(yaw).translate(x, y, z), material);
      }
    },
    tag(id, x, y, z, yaw, w = .23) {
      push(plate(w, w / 2, tagAt(product[id].index)).rotateY(yaw).translate(x, y, z), material);
    },
    poster(name, w, h, x, y, z, yaw) {
      push(plate(w, h, [...POSTERS[name], 512, 512]).rotateY(yaw).translate(x, y, z), material);
    },
  };
}
