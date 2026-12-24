import * as T from "three";
import { sinews, porcelain } from "./apparition.js";
import { blendClip, figureClips, figureMesh, slenderHeadAt, slenderRig } from "./figures.js";
import { dissolvable } from "./mist.js";
import { footing } from "./tailoring.js";

// Rest curves in metres, relative to the roots on the back of the jacket.
// The high pair arches over the shoulders; the low pair trails behind the hips.
const dorsalCurves = [
  [[0,0,0],[.22,.16,-.22],[.33,.52,-.3],[.59,.81,-.28],[.92,.92,-.18],
    [1.18,.8,.06],[1.19,.59,.27],[1.05,.49,.4],[.99,.59,.49]],
  [[0,0,0],[.31,.07,-.27],[.64,.32,-.54],[.93,.28,-.36],[1.19,.05,-.19],
    [1.43,-.15,.06],[1.67,-.04,.14],[1.76,.23,.07],[1.68,.35,.02]],
  [[0,0,0],[.23,-.11,-.25],[.59,-.44,-.58],[.69,-.9,-.4],[.93,-1.21,-.08],
    [1.22,-1.18,.19],[1.35,-.93,.35],[1.26,-.71,.46],[1.14,-.68,.55]],
];
const JOINTS = 9;

function dorsalArm(side,tier,material,anchor) {
  const curve = new T.CatmullRomCurve3(dorsalCurves[tier].map(([x,y,z],i) => {
    const skew = side < 0 ? i/8 : 0;
    return new T.Vector3(side*x*(1-.11*skew), y+skew*[-.46,.36,.43][tier], z+.17*skew);
  }));
  const mesh = new T.SkinnedMesh(sinews(curve,tier,side,JOINTS), material),
    bones = [];
  let previous = new T.Vector3();
  for (let j = 0; j <= JOINTS; j++) {
    const p = curve.getPointAt(j / JOINTS),
      bone = new T.Bone();
    bone.position.copy(p).sub(previous);
    (j ? bones[j - 1] : mesh).add(bone);
    bones.push(bone);
    previous = p;
  }
  mesh.bind(new T.Skeleton(bones));
  mesh.name = "tendril";
  mesh.position.set(side * .1, 1.96 - tier * .19, -.085).sub(anchor);
  // Keep the moving tips inside the culling volume.
  mesh.boundingSphere = new T.Sphere(new T.Vector3(), 2.5);
  return {
    mesh, bones, side,
    seed: Math.floor(Math.random() * 0x7fffffff),
    rate: 0.85 + Math.random() * 0.55,
  };
}

// Alvos independentes interpolados pelo relógio da partida. A mesma pose
// pode ser recalculada sem depender do FPS ou de quadros intermediários.
function target(seed, index) {
  let n = Math.imul(seed ^ index, 0x45d9f3b);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1;
}

function drift(seed, t) {
  const i = Math.floor(t), f = t - i;
  const a = target(seed, i);
  return a + (target(seed, i + 1) - a) * f * f * (3 - 2 * f);
}

// Duração, em segundos, dos laços que não seguem os passos.
const IDLE = 8.5, THREAT = 3.6, CAPTURE = 2.2;
const LEGS = /^(hips|thigh|shin|foot|toe|tail)/;
let clips;

export function createSlender() {
  const g = new T.Group();
  footing(g);
  const count = slenderRig.length;
  clips ??= figureClips("slenderClips", count);

  const at = slenderRig.map(([, , x, y, z]) => new T.Vector3(x, y, z));
  const bones = slenderRig.map(([name, parent], i) => {
    const bone = new T.Bone();
    bone.name = name;
    bone.position.copy(at[i]);
    if (parent >= 0) bone.position.sub(at[parent]);
    return bone;
  });
  slenderRig.forEach(([, parent], i) => parent >= 0 && bones[parent].add(bones[i]));
  const slot = (name) => slenderRig.findIndex(([n]) => n === name);
  const bone = (name) => bones[slot(name)];

  const geometry = figureMesh("slenderBody");
  const body = new T.SkinnedMesh(geometry, new T.MeshPhongMaterial({
    vertexColors: true, side: T.DoubleSide, specular: 0x17171c, shininess: 14,
  }));
  body.name = "body";
  body.add(bones[0]);
  body.bind(new T.Skeleton(bones));
  body.boundingSphere = new T.Sphere(new T.Vector3(0, 1.3, .1), 1.75);
  g.add(body);

  const tendrilMaterial = new T.MeshPhongMaterial({
    vertexColors: true, specular: 0x565365, shininess: 28,
  });
  const chest = bone("chest"), tendrils = [];
  for (const side of [-1,1]) for (let tier = 0; tier < dorsalCurves.length; tier++) {
    const arm = dorsalArm(side, tier, tendrilMaterial, at[slot("chest")]);
    tendrils.push(arm);
    chest.add(arm.mesh);
  }

  // The shading is baked in Blender: the blank face stays readable in the dark.
  const head = new T.Mesh(
    figureMesh("slenderHead", 1e-5),
    new T.MeshBasicMaterial({ vertexColors: true, map: porcelain() }),
  );
  head.name = "head";
  head.position.set(...slenderHeadAt);
  bone("head").add(head);
  const formed = dissolvable([body.material, tendrilMaterial, head.material]);

  // Pontos da sola de cada pé, para apoiar a figura no chão em qualquer mistura.
  const { position, skinIndex, skinWeight } = geometry.attributes;
  const legs = ["E", "D"].map((side) => {
    const chain = ["thigh.", "shin.", "foot.", "toe."].map((n) => slot(n + side));
    const soles = [];
    for (let i = 0; i < position.count; i++) {
      if (position.getY(i) > .004) continue;
      const k = chain.indexOf(skinIndex.getX(i));
      if (k < 2 || skinWeight.getX(i) < .5) continue;
      soles.push([k, new T.Vector3().fromBufferAttribute(position, i).sub(at[chain[k]])]);
    }
    return { chain, soles };
  });
  const joint = new T.Vector3(), spot = new T.Vector3();
  const turns = Array.from({ length: 4 }, () => new T.Quaternion());
  const places = Array.from({ length: 4 }, () => new T.Vector3());
  function plant() {
    let low = Infinity;
    for (const { chain, soles } of legs) {
      let turn = bones[0].quaternion, from = bones[0].position;
      chain.forEach((b, k) => {
        places[k].copy(joint.copy(bones[b].position).applyQuaternion(turn)).add(from);
        turns[k].copy(turn).multiply(bones[b].quaternion);
        turn = turns[k];
        from = places[k];
      });
      for (const [k, p] of soles)
        low = Math.min(low, spot.copy(p).applyQuaternion(turns[k]).y + places[k].y);
    }
    bones[0].position.y -= low;
  }

  const upper = slenderRig.map(([name]) => !LEGS.test(name));
  const mix = new Float32Array(count * 4 + 3);
  function settle() {
    for (let i = 0; i < count; i++) bones[i].quaternion.fromArray(mix, i * 4);
    bones[0].position.fromArray(mix, count * 4).add(at[0]);
    plant();
  }

  function writhe(time, proximity) {
    for (const { bones: links, side, seed, rate } of tendrils) {
      const clock = time * rate;
      const activity = 0.72 + 0.51 * drift(seed + 11, clock * 0.57);
      for (let j = 0; j < JOINTS; j++) {
        // O impulso sai das costas e ganha amplitude até a ponta.
        const u = j / (JOINTS - 1);
        const t = clock - u * 0.82;
        const curl = drift(seed + 31, t * 2.8);
        const flex = (0.036 + 0.112 * u * u) * (activity + 0.46 * proximity);
        links[j].rotation.set(
          flex * drift(seed + 53, t * 1.41),
          side * flex * (drift(seed + 73, t * 1.16) + 0.35 * u * curl),
          side * (flex * (drift(seed, t * 1.63) + 0.5 * u * curl) + 0.015 * proximity),
        );
      }
    }
  }

  // Tudo depende só dos argumentos: a mesma entrada produz a mesma pose.
  function pose(phase, weight, time = 0, proximity = 0) {
    mix.fill(0);
    blendClip(mix, clips.parado, time / IDLE, 1, count);
    blendClip(mix, clips.andar, phase / (2 * Math.PI), Math.min(1, weight), count);
    blendClip(mix, clips.ameaca, time / THREAT, T.MathUtils.smoothstep(proximity, .3, .95), count, true, upper);
    settle();
    writhe(time, proximity);
  }

  /** Quadro da animação de captura; `time` em segundos desde o contato. */
  function seize(time) {
    mix.fill(0);
    blendClip(mix, clips.captura, time / CAPTURE, 1, count, false);
    settle();
    writhe(time * 1.75, 1);
  }
  return { enemy: g, pose, seize, head, formed };
}
