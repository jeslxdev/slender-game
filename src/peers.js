import { equipment } from "./equipment.js";
import { fieldJacket, form, footing, joint, legsFor, oval, sleeve } from "./tailoring.js";
import * as T from "three";
import { assembly } from "./details.js";

const colors = [0xc85622, 0x336585, 0x70814c, 0x98506a];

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
  footing(root);
  const cloth = colors[index % colors.length], skin = 0x343535, dark = 0x292927;
  const body = fieldJacket(cloth,true);
  body.position.set(0,.86,.065);
  root.add(body);
  const walk = legsFor(root);
  const head=equipment("respirator");
  head.position.set(0,1.59,.024);
  root.add(head);
  const arms = [-1,1].map(side => {
    const shoulder = joint(root,'shoulder',.219*side,1.311,.06);
    const elbow = joint(shoulder,'elbow',0,-.298);
    const upper = assembly(), lower = assembly();
    upper.piece(sleeve(true).scale(1,.298,1),cloth,0,-.149,0);
    lower.piece(sleeve(false).scale(1,.274,1),cloth,0,-.137,0);
    lower.piece(form([[-.286,.042,.046],[-.232,.05,.05]],12),dark,0,0,0);
    lower.piece(form([[-.371,.021,.033],[-.349,.03,.045],[-.306,.035,.046],
      [-.264,.029,.03]],12),skin,0,0,0);
    for(let n=0;n<4;n++) {
      const z = (n-1.5)*.02;
      const l = [.032,.039,.043,.039][n];
      lower.piece(oval(.012,l,.011,8),skin,-side*.009,-.354-l*.48,z,.05,side*-.24);
    }
    lower.piece(oval(.017,.041,.016),skin,-side*.019,-.327,-.047,.4);
    upper.piece(form([[-.183,.083,.086],[-.142,.084,.087]],16),0xede0bd,0,0,0);
    lower.piece(form([[-.205,.058,.059],[-.165,.06,.064]],16),0xede0bd,0,0,0);
    shoulder.add(upper.finish());
    elbow.add(lower.finish());
    return {shoulder,elbow,side};
  });
  // The reflector and the beam share a single pivot on the right hand.
  const lamp = joint(arms[1].elbow,'lamp',-.031,-.33,0);
  const torch=equipment("torch");
  torch.rotation.x=-Math.PI/2;
  lamp.add(torch);
  const lens = new T.Mesh(new T.CircleGeometry(.04,16),
    new T.MeshBasicMaterial({color:0xffedbd}));
  lens.rotation.x = Math.PI/2;
  lens.position.y = -.193;
  lens.name = "lens";
  lamp.add(lens);
  const beam = new T.Mesh(new T.CylinderGeometry(.04,.85,5,16,1,true),
    new T.MeshBasicMaterial({color:0xfff1c4,transparent:true,opacity:.055,
      depthWrite:false,side:T.DoubleSide}));
  beam.position.y = lens.position.y - 2.5;
  beam.name = "beam";
  lamp.add(beam);
  const tag = label(name);
  tag.position.y = 2.05;
  root.add(tag);
  return {root,walk,arms,beam,lamp,lens,aim:0};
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
        const gait = Math.min(1,speed/2);
        const scale = gait / Math.max(.0001,Math.hypot(dx,dz));
        const sn = Math.sin(p.yaw), cs = Math.cos(p.yaw);
        const forward = -(dx*sn+dz*cs)*scale;
        p.walk(p.phase,gait,forward,(dx*cs-dz*sn)*scale);
        p.root.position.set(p.x, 0, p.z);
        p.root.rotation.y = p.yaw;
        p.aim += (Number(!!s.light)-p.aim)*k;
        for (const {shoulder,elbow,side} of p.arms) {
          const lift = side === 1 ? p.aim : 0;
          const swing = -side * Math.sin(p.phase) * forward * .41;
          shoulder.rotation.z = side*.106*(1-lift);
          shoulder.rotation.x = T.MathUtils.lerp(-.1+swing,.73,lift);
          elbow.rotation.x = T.MathUtils.lerp(.25,.84,lift);
        }
        p.lamp.visible = s.light || p.aim > .32;
        p.lens.visible = p.beam.visible = !!s.light && p.aim > .89;
        p.root.visible = s.alive !== false;
      }
    },
  };
}
