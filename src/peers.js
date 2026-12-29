import {createPlayer} from "./player.js";
import {footing} from "./tailoring.js";
import * as T from "three";

const colors = [0xffffff,0xa6c5ff,0xffd69c,0xff9bb7];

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
  const player=createPlayer({remote:true,tint:colors[index%colors.length]});
  const {root}=player;
  footing(root);
  const tag = label(name);
  tag.position.y = 2.05;
  root.add(tag);
  return player;
}

export function createPeers(scene) {
  const list = new Map();
  const reduce=globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
  return {
    list,
    update(id, index, name, state, dt) {
      let p = list.get(id);
      if (!p) {
        p = Object.assign(figure(index, name), {
          x: state.x,
          z: state.z,
          yaw: state.yaw,
          phase: 0,
        });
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
        object.skeleton?.dispose();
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
        const gait = Math.min(1,speed/2);
        const scale=Math.min(5,speed)/Math.max(.0001,Math.hypot(dx,dz));
        p.pose({x:p.x,y:0,z:p.z,yaw:p.yaw,pitch:0,phase:p.phase,gait,
          velocityX:dx*scale,velocityZ:dz*scale,lift:.004*Math.sin(p.phase),aspect:1.6,
          light:s.light,dt,reduced:reduce?.matches,reset:!p.ready});
        p.ready=true;
        p.root.visible = s.alive !== false;
      }
    },
  };
}
