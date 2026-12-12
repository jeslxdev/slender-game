// Os outros jogadores da sala: bonecos low-poly com lanterna e nome.
import * as T from "three";

const colors = [0x3d6e8f, 0x8f5a3d, 0x4f8f3d, 0x7a3d8f];

function label(text) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const g = c.getContext("2d");
  g.fillStyle = "rgba(10,10,8,.55)";
  g.fillRect(0, 8, 256, 48);
  g.fillStyle = "#e3dcae";
  g.font = "bold 30px monospace";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, 128, 32);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  const sprite = new T.Sprite(new T.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sprite.scale.set(0.9, 0.22, 1);
  return sprite;
}

function figure(index, name) {
  const root = new T.Group();
  const cloth = new T.MeshBasicMaterial({ color: colors[index % colors.length] });
  const skin = new T.MeshBasicMaterial({ color: 0xb98a68 });
  const dark = new T.MeshBasicMaterial({ color: 0x23241f });
  const part = (w, h, d, x, y, z, m) => {
    const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    root.add(mesh);
    return mesh;
  };
  part(0.42, 0.62, 0.24, 0, 1.12, 0, cloth);
  part(0.24, 0.26, 0.24, 0, 1.6, 0, skin);
  const legs = [part(0.16, 0.78, 0.18, -0.11, 0.39, 0, dark), part(0.16, 0.78, 0.18, 0.11, 0.39, 0, dark)];
  part(0.12, 0.56, 0.14, -0.28, 1.12, 0, cloth);
  const arm = part(0.12, 0.14, 0.5, 0.26, 1.28, -0.2, cloth);
  part(0.06, 0.06, 0.2, 0.26, 1.3, -0.5, dark);
  // Feixe da lanterna: um cone translúcido que aponta para a frente.
  const beam = new T.Mesh(
    new T.ConeGeometry(0.9, 5, 10, 1, true),
    new T.MeshBasicMaterial({ color: 0xfff1c4, transparent: true, opacity: 0.08, depthWrite: false, side: T.DoubleSide }),
  );
  beam.rotation.x = Math.PI / 2;
  beam.position.set(0.26, 1.3, -3.1);
  root.add(beam);
  const tag = label(name);
  tag.position.y = 2.05;
  root.add(tag);
  return { root, legs, arm, beam };
}

export function createPeers(scene) {
  const list = new Map();
  return {
    list,
    update(id, index, name, state, dt) {
      let p = list.get(id);
      if (!p) {
        p = { ...figure(index, name), x: state.x, z: state.z, yaw: state.yaw, phase: 0 };
        scene.add(p.root);
        list.set(id, p);
      }
      p.target = state;
    },
    remove(id) {
      const p = list.get(id);
      if (!p) return;
      scene.remove(p.root);
      list.delete(id);
    },
    clear() {
      for (const id of [...list.keys()]) this.remove(id);
    },
    animate(dt) {
      for (const p of list.values()) {
        const s = p.target;
        if (!s) continue;
        const k = 1 - Math.exp(-12 * dt);
        const dx = s.x - p.x,
          dz = s.z - p.z;
        p.x += dx * k;
        p.z += dz * k;
        p.yaw += Math.atan2(Math.sin(s.yaw - p.yaw), Math.cos(s.yaw - p.yaw)) * k;
        const speed = Math.hypot(dx, dz) / Math.max(dt, 0.001);
        p.phase += Math.min(speed, 5) * dt * 3;
        const swing = Math.min(1, speed / 2) * Math.sin(p.phase) * 0.5;
        p.legs[0].rotation.x = swing;
        p.legs[1].rotation.x = -swing;
        p.root.position.set(p.x, 0, p.z);
        p.root.rotation.y = p.yaw;
        p.beam.visible = !!s.light;
        p.root.visible = s.alive !== false;
      }
    },
  };
}
