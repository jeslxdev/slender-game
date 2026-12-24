// Coisas vivas do cenário: folhas (ou lixo) que caem, rodopiam com o vento,
// pousam e são chutadas quando o jogador passa; pegadas na neve; árvores que
// balançam. Tudo calculado à mão, sem motor de física, para ficar leve.
import * as T from "three";

const wind = { value: 0 };

/** Intensidade da rajada no momento: varia devagar entre calmaria e sopro forte. */
export function gust(t) {
  return 0.55 + 0.45 * Math.sin(t * 0.21) * Math.sin(t * 0.083 + 1.3) + 0.25 * Math.max(0, Math.sin(t * 0.6));
}

function leafTexture(canvasTexture, kind) {
  return canvasTexture(
    64,
    64,
    (g, w, h) => {
      g.clearRect(0, 0, w, h);
      if (kind === "trash") {
        g.fillStyle = "#d8d0b8";
        g.fillRect(8, 14, 48, 36);
        g.fillStyle = "rgba(60,55,45,.6)";
        for (let y = 20; y < 46; y += 6) g.fillRect(12, y, 38, 2);
        return;
      }
      // Folha: forma de gota com nervura central.
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.moveTo(32, 4);
      g.quadraticCurveTo(60, 26, 32, 60);
      g.quadraticCurveTo(4, 26, 32, 4);
      g.fill();
      g.strokeStyle = "rgba(0,0,0,.35)";
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(32, 6);
      g.lineTo(32, 58);
      for (let k = 0; k < 4; k++) {
        g.moveTo(32, 18 + k * 10);
        g.lineTo(20, 12 + k * 10);
        g.moveTo(32, 18 + k * 10);
        g.lineTo(44, 12 + k * 10);
      }
      g.stroke();
    },
    false,
  );
}

/**
 * Folhas (floresta) ou papéis (mercado) soltos. Caem do alto perto do jogador,
 * oscilam e giram com o vento, ficam no chão e voam de novo quando chutadas.
 */
export function createLeaves(scene, { kind, count, free, tile, canvasTexture, palette }) {
  // Folhas arqueadas na nervura e papéis amassados, em vez de cartões planos.
  const geo = kind === "trash" ? new T.PlaneGeometry(0.22, 0.18, 2, 2) : new T.PlaneGeometry(0.14, 0.14, 2, 2);
  const shape = geo.attributes.position;
  for (let i = 0; i < shape.count; i++) {
    const x = shape.getX(i), y = shape.getY(i);
    shape.setZ(i, kind === "trash" ? 0.02 * Math.sin(x * 23 + y * 17) + 0.012 : 0.26 * Math.abs(x) + 1.7 * y * y);
  }
  const material = new T.MeshBasicMaterial({
    map: leafTexture(canvasTexture, kind),
    alphaTest: 0.4,
    side: T.DoubleSide,
  });
  const mesh = new T.InstancedMesh(geo, material, count);
  mesh.frustumCulled = false;
  const color = new T.Color();
  const items = [];
  for (let i = 0; i < count; i++) {
    color.setHex(palette[i % palette.length]).multiplyScalar(0.75 + Math.random() * 0.4);
    mesh.setColorAt(i, color);
    items.push({
      p: new T.Vector3(),
      v: new T.Vector3(),
      r: new T.Euler(),
      spin: new T.Vector3(),
      grounded: false,
      phase: Math.random() * 10,
    });
  }
  scene.add(mesh);
  const dummy = new T.Object3D();
  let ready = false;

  function spawn(it, around, high) {
    if (kind === "trash") high = false;
    for (let tries = 0; tries < 12; tries++) {
      const a = Math.random() * Math.PI * 2,
        d = 2 + Math.random() * 14;
      const x = around.x + Math.cos(a) * d,
        z = around.z + Math.sin(a) * d;
      if (!free(Math.floor(x / tile), Math.floor(z / tile))) continue;
      it.p.set(x, high ? 3 + Math.random() * 5 : 0.012, z);
      break;
    }
    it.v.set(0, 0, 0);
    it.grounded = !high;
    it.r.set(high ? Math.random() * 6 : -Math.PI / 2, 0, Math.random() * 6);
    it.spin.set((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4, (Math.random() - 0.5) * 6);
  }

  return {
    update(dt, t, eye, stride) {
      if (!ready) {
        // Metade já começa no chão, metade caindo.
        items.forEach((it, i) => spawn(it, eye, i % 6 === 0));
        ready = true;
      }
      const g = gust(t),
        wx = 0.9 * g,
        wz = 0.35 * g;
      for (let i = 0; i < count; i++) {
        const it = items[i];
        const dx = it.p.x - eye.x,
          dz = it.p.z - eye.z,
          dist = Math.hypot(dx, dz);
        if (dist > 17) spawn(it, eye, Math.random() < 0.7);
        if (it.grounded) {
          // Chutada pelos pés do jogador ou levantada por uma rajada forte.
          if ((dist < 0.75 && stride > 0.9) || (g > 1.05 && Math.random() < dt * 0.15)) {
            const k = dist < 0.75 ? 1 : 0.4;
            it.grounded = false;
            it.v.set((dx / (dist || 1)) * 1.8 * k + wx * 0.5, 0.9 + Math.random() * 1.3 * k, (dz / (dist || 1)) * 1.8 * k + wz * 0.5);
          } else if (Math.random() < dt * 0.02) {
            // De vez em quando uma folha velha some e outra começa a cair.
            spawn(it, eye, true);
          }
        } else {
          it.phase += dt * 3;
          // Arrasto do ar: tende à velocidade do vento, cai devagar balançando.
          const flutter = Math.sin(it.phase) * 0.9;
          it.v.x += (wx + flutter * 0.6 - it.v.x) * dt * 1.6;
          it.v.z += (wz + Math.cos(it.phase * 0.8) * 0.5 - it.v.z) * dt * 1.6;
          it.v.y += (-0.55 - Math.abs(flutter) * 0.25 - it.v.y) * dt * 2.2;
          it.p.addScaledVector(it.v, dt);
          it.r.x += it.spin.x * dt;
          it.r.y += it.spin.y * dt;
          it.r.z += it.spin.z * dt;
          const tx = Math.floor(it.p.x / tile),
            tz = Math.floor(it.p.z / tile);
          if (!free(tx, tz) && it.p.y < 3.2) {
            // Bateu num muro ou tronco: escorrega para baixo.
            it.v.x *= -0.3;
            it.v.z *= -0.3;
            it.p.addScaledVector(it.v, dt * 2);
          }
          if (it.p.y <= 0.012) {
            it.p.y = 0.012 + (i % 5) * 0.001;
            it.grounded = true;
            it.r.set(-Math.PI / 2, 0, it.r.z);
          }
        }
        dummy.position.copy(it.p);
        dummy.rotation.copy(it.r);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/** Pegadas na neve: aparecem atrás do jogador e somem aos poucos com o vento. */
export function createFootprints(scene, canvasTexture) {
  const tex = canvasTexture(
    64,
    96,
    (g, w, h) => {
      g.clearRect(0, 0, w, h);
      const s = g.createRadialGradient(32, 60, 4, 32, 60, 30);
      s.addColorStop(0, "rgba(90,105,125,.75)");
      s.addColorStop(1, "rgba(90,105,125,0)");
      g.fillStyle = s;
      g.beginPath();
      g.ellipse(32, 60, 16, 28, 0, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.ellipse(32, 18, 12, 14, 0, 0, Math.PI * 2);
      g.fill();
    },
    false,
  );
  const geo = new T.PlaneGeometry(0.16, 0.3);
  const max = 140,
    prints = [];
  for (let i = 0; i < max; i++) {
    const m = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -3 }),
    );
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    scene.add(m);
    prints.push({ m, born: 0 });
  }
  let next = 0,
    travelled = 0,
    left = false,
    last = null;
  return {
    update(t, eye, yaw) {
      if (last) travelled += Math.hypot(eye.x - last.x, eye.z - last.z);
      last = { x: eye.x, z: eye.z };
      if (travelled > 0.62) {
        travelled = 0;
        left = !left;
        const p = prints[next];
        next = (next + 1) % max;
        const side = left ? 0.13 : -0.13;
        p.m.position.set(eye.x + Math.cos(yaw) * side, 0.014, eye.z - Math.sin(yaw) * side);
        p.m.rotation.z = yaw;
        p.m.visible = true;
        p.born = t;
      }
      for (const p of prints) {
        if (!p.m.visible) continue;
        // A neve que cai cobre as pegadas em uns 40 segundos.
        const age = t - p.born;
        p.m.material.opacity = Math.max(0, 0.85 - age / 45);
        if (age > 40) p.m.visible = false;
      }
    },
  };
}

/** Copas e galhos balançam com o vento (desloca vértices pela altura). */
export function swayMaterials(materials, strength = 0.07) {
  for (const m of materials) {
    m.onBeforeCompile = (shader) => {
      shader.uniforms.windTime = wind;
      shader.vertexShader =
        "uniform float windTime;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          float lift = max(0.0, transformed.y - 1.4);
          float g = 0.6 + 0.4 * sin(windTime * 0.21) * sin(windTime * 0.083 + 1.3);
          float wave = sin(windTime * 1.7 + transformed.x * 0.35 + transformed.z * 0.22);
          transformed.x += wave * lift * ${strength.toFixed(3)} * g;
          transformed.z += cos(windTime * 1.3 + transformed.x * 0.2) * lift * ${(strength * 0.5).toFixed(3)} * g;`,
        );
    };
    m.needsUpdate = true;
  }
}

export function tickWind(t) {
  wind.value = t;
}
