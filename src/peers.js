// Os outros jogadores da sala: bonecos low-poly com lanterna e nome.
import * as T from "three";
import { assembly } from "./details.js";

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
  const sprite = new T.Sprite(
    new T.SpriteMaterial({ map: tex, depthTest: false, transparent: true }),
  );
  sprite.scale.set(0.9, 0.22, 1);
  return sprite;
}

function figure(index, name) {
  const root = new T.Group();
  const cloth = colors[index % colors.length],
    skin = 0xb98a68,
    dark = 0x282725;
  const body = assembly();
  // The jacket, rucksack and head form one rigid mesh. Local forward is -Z.
  const oval = (w, h, d) => new T.SphereGeometry(1, 10, 7).scale(w, h, d);
  body.piece(
    new T.CylinderGeometry(0.232, 0.184, 0.57, 10).scale(1, 1, 0.65),
    cloth,
    0,
    1.13,
    0,
  );
  body.piece(oval(0.25, 0.115, 0.16), cloth, 0, 1.385, 0);
  body.piece(oval(0.12, 0.159, 0.135), skin, 0, 1.59, -0.014);
  body.piece(oval(0.127, 0.106, 0.143), dark, 0, 1.664, 0);
  body.box(0.2, 0.014, 0.11, dark, 0, 1.65, -0.138);
  body.box(0.31, 0.39, 0.16, 0x494738, 0, 1.21, 0.167);
  body.box(0.265, 0.15, 0.045, dark, 0, 1.14, 0.256);
  body.box(0.23, 0.025, 0.01, 0xbdac78, 0, 1.3, 0.256);
  for (const side of [-1, 1]) {
    body.box(0.039, 0.43, 0.046, dark, side * 0.143, 1.227, -0.106);
    body.piece(oval(0.011, 0.009, 0.006), dark, side * 0.045, 1.607, -0.139);
  }
  body.piece(
    new T.CylinderGeometry(0.082, 0.053, 0.49, 8),
    cloth,
    -0.249,
    1.15,
    0.013,
    0,
    -0.1,
  );
  body.piece(oval(0.049, 0.079, 0.054), skin, -0.277, 0.866, 0.013);
  const arm = assembly(), torch = assembly();
  arm.piece(new T.CylinderGeometry(.079,.065,.29,8),cloth,0,-.145,0);
  arm.piece(new T.CylinderGeometry(.065,.047,.304,8),cloth,0,-.44,0);
  arm.piece(oval(.05,.077,.048),skin,0,-.622,0);
  const right = arm.finish();
  right.position.set(.254,1.395,0);
  torch.piece(new T.CylinderGeometry(.04,.04,.21,10),dark,0,-.636,0);
  torch.piece(new T.CylinderGeometry(.041,.069,.098,10),0x515451,0,-.775,0);
  const lamp = torch.finish();
  right.add(lamp);
  root.add(right);
  root.add(body.finish());
  const legs = [-1, 1].map((side) => {
    const leg = assembly();
    leg.piece(
      new T.CylinderGeometry(0.098, 0.065, 0.75, 8),
      0x353839,
      0,
      -0.367,
      0,
    );
    leg.box(0.145, 0.128, 0.245, dark, 0, -0.764, -0.043);
    const mesh = leg.finish();
    mesh.position.set(side * 0.105, 0.83, 0);
    root.add(mesh);
    return mesh;
  });
  // Feixe da lanterna: um cone translúcido que aponta para a frente.
  const beam = new T.Mesh(
    new T.ConeGeometry(0.9, 5, 10, 1, true),
    new T.MeshBasicMaterial({
      color: 0xfff1c4,
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  beam.rotation.x = Math.PI / 2;
  beam.position.set(.254,1.28,-3.31);
  root.add(beam);
  const tag = label(name);
  tag.position.y = 2.05;
  root.add(tag);
  return { root, legs, beam, right, lamp };
}

export function createPeers(scene) {
  const list = new Map();
  return {
    list,
    update(id, index, name, state, dt) {
      let p = list.get(id);
      if (!p) {
        p = {
          ...figure(index, name),
          x: state.x,
          z: state.z,
          yaw: state.yaw,
          phase: 0,
        };
        scene.add(p.root);
        list.set(id, p);
      }
      p.target = state;
    },
    remove(id) {
      const p = list.get(id);
      if (!p) return;
      scene.remove(p.root);
      p.root.traverse((object) => {
        if (object.isMesh) object.geometry.dispose();
        object.material?.map?.dispose();
        object.material?.dispose();
      });
      list.delete(id);
    },
    clear() {
      for (const id of list.keys()) this.remove(id);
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
        p.yaw +=
          Math.atan2(Math.sin(s.yaw - p.yaw), Math.cos(s.yaw - p.yaw)) * k;
        const speed = (Math.hypot(dx, dz) * k) / Math.max(dt, 0.001);
        p.phase += Math.min(speed, 5) * dt * 3;
        const swing = Math.min(1, speed / 2) * Math.sin(p.phase) * 0.5;
        p.legs[0].rotation.x = swing;
        p.legs[1].rotation.x = -swing;
        p.root.position.set(p.x, 0, p.z);
        p.root.rotation.y = p.yaw;
        const aim = s.light ? 1.43 : .07-swing;
        p.right.rotation.x += (aim-p.right.rotation.x)*k;
        p.lamp.visible = !!s.light || p.right.rotation.x > .67;
        p.beam.visible = !!s.light && p.right.rotation.x > 1.28;
        p.root.visible = s.alive !== false;
      }
    },
  };
}
