import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { SPRINT } from "./physics.js";

const vector = (x, y, z) => new T.Vector3(x, y, z);
const up = vector(0, 1, 0);
const cloth = (color) =>
  new T.MeshLambertMaterial({ color, flatShading: true });
function part(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
function oval(parent, material, x, y, z, rx, ry, rz) {
  const mesh = part(parent, new T.SphereGeometry(1, 10, 7), material, x, y, z);
  mesh.scale.set(rx, ry, rz);
  return mesh;
}
function link(parent, material, r1, r2) {
  return part(parent, new T.CylinderGeometry(r2, r1, 1, 9), material);
}
const axis = vector(0, 0, 0);
function segment(mesh, a, b) {
  axis.subVectors(b, a);
  mesh.scale.y = axis.length();
  mesh.position.copy(a).lerp(b, 0.5);
  mesh.quaternion.setFromUnitVectors(up, axis.normalize());
}
// Batch rigid pieces within a joint. The fingers and knurling stay attached to
// the grip without paying a draw call for every knuckle and ring.
function batch(group) {
  const buckets = new Map();
  for (const mesh of [...group.children]) {
    if (!mesh.isMesh) continue;
    mesh.updateMatrix();
    const geo = mesh.geometry.index
      ? mesh.geometry.toNonIndexed()
      : mesh.geometry.clone();
    geo.applyMatrix4(mesh.matrix);
    if (!buckets.has(mesh.material)) buckets.set(mesh.material, []);
    buckets.get(mesh.material).push(geo);
    group.remove(mesh);
    mesh.geometry.dispose();
  }
  for (const [material, geos] of buckets) {
    group.add(new T.Mesh(mergeGeometries(geos), material));
    geos.forEach((g) => g.dispose());
  }
}

export function createPlayer() {
  const root = new T.Group(),
    chest = new T.Group(),
    grip = new T.Group(),
    lens = new T.Group();
  root.add(chest, grip);
  grip.add(lens);
  root.visible = false;
  const jacket = cloth(0x4b503f),
    seam = cloth(0x33392e),
    pants = cloth(0x393c3e);
  const boot = cloth(0x282320),
    skin = cloth(0xbd8c71),
    knuckle = cloth(0xb47f63);
  const rubber = cloth(0x252a2a),
    metal = new T.MeshPhongMaterial({ color: 0x555e5b, shininess: 28 });
  const brass = cloth(0xb09a68),
    glass = new T.MeshBasicMaterial({ color: 0xffe9b5 });
  const torso = part(
    chest,
    new T.LatheGeometry(
      [
        [0.19, 0.0],
        [0.21, 0.055],
        [0.172, 0.21],
        [0.198, 0.37],
        [0.225, 0.46],
        [0.175, 0.5],
        [0.1, 0.53],
      ].map(([r, y]) => new T.Vector2(r, y)),
      12,
    ),
    jacket,
  );
  torso.scale.z = 0.65;
  oval(chest, seam, 0, 0.04, 0, 0.199, 0.045, 0.13);
  part(chest, new T.BoxGeometry(0.011, 0.38, 0.01), seam, 0, 0.25, -0.115);
  for (const side of [-1, 1]) {
    const pocket = part(
      chest,
      new T.BoxGeometry(0.084, 0.072, 0.014),
      seam,
      side * 0.092,
      0.34,
      -0.112,
    );
    pocket.rotation.y = -side * 0.3;
  }
  batch(chest);
  oval(root, pants, 0, 0.84, 0.07, 0.176, 0.11, 0.105);

  const legs = [-1, 1].map((side) => {
    const hip = new T.Group(),
      knee = new T.Group(),
      foot = new T.Group();
    hip.position.set(side * 0.09, 0.85, 0.065);
    root.add(hip);
    hip.add(knee);
    knee.position.y = -0.4;
    knee.add(foot);
    foot.position.y = -0.37;
    part(hip, new T.CylinderGeometry(0.09, 0.066, 0.4, 9), pants, 0, -0.2);
    part(knee, new T.CylinderGeometry(0.068, 0.047, 0.37, 9), pants, 0, -0.185);
    oval(foot, boot, 0, -0.012, -0.048, 0.07, 0.064, 0.14);
    part(
      foot,
      new T.BoxGeometry(0.132, 0.027, 0.224),
      rubber,
      0,
      -0.062,
      -0.045,
    );
    batch(foot);
    return { side, hip, knee, foot };
  });
  const left = new T.Group();
  root.add(left);
  left.position.set(-0.175, 1.38, 0.08);
  const hanging = link(left, jacket, 0.079, 0.056);
  segment(hanging, vector(0, 0, 0), vector(-0.062, -0.29, 0.07));
  const lower = link(left, jacket, 0.056, 0.045);
  segment(lower, vector(-0.062, -0.29, 0.07), vector(-0.045, -0.53, 0));
  oval(left, skin, -0.043, -0.59, -0.01, 0.044, 0.083, 0.035);
  batch(left);

  // Battery torch points down local -Z. The knuckles wrap over the grip;
  // the thumb folds back across the inside of the hand.
  function barrel(back, front, rBack, rFront, material) {
    const m = part(
      grip,
      new T.CylinderGeometry(rBack, rFront, back - front, 14),
      material,
      0,
      0,
      (back + front) / 2,
    );
    m.rotation.x = Math.PI / 2;
    return m;
  }
  barrel(0.066, -0.1, 0.032, 0.035, metal);
  barrel(0.069, 0.054, 0.036, 0.036, rubber);
  for (let j = 0; j < 7; j++)
    barrel(0.048 - j * 0.02, 0.043 - j * 0.02, 0.036, 0.036, rubber);
  barrel(-0.1, -0.164, 0.036, 0.061, metal);
  barrel(-0.156, -0.165, 0.058, 0.061, brass);
  barrel(-0.164, -0.184, 0.063, 0.063, rubber);
  barrel(-0.183, -0.185, 0.055, 0.055, glass);
  lens.position.z = -0.19;
  part(grip, new T.BoxGeometry(0.017, 0.009, 0.027), rubber, 0, 0.034, -0.067);
  // Mão arredondada: dedos em cápsulas com nós salientes e unhas, palma e
  // pulso ovais, pele com sombreamento suave para não parecer feita de caixas.
  const flesh = new T.MeshLambertMaterial({ color: 0xbd8c71 }),
    joint = new T.MeshLambertMaterial({ color: 0xb07a60 }),
    nail = new T.MeshLambertMaterial({ color: 0xd9b5a0 });
  function bone(material, r, from, to) {
    const dir = to.clone().sub(from),
      len = Math.max(0.001, dir.length());
    const mesh = part(grip, new T.CapsuleGeometry(r, len, 4, 10), material);
    mesh.position.copy(from).lerp(to, 0.5);
    mesh.quaternion.setFromUnitVectors(up, dir.normalize());
    return mesh;
  }
  const palm = oval(grip, flesh, 0.047, 0.004, 0.05, 0.017, 0.035, 0.05);
  palm.rotation.z = 0.12;
  oval(grip, flesh, 0.044, -0.006, 0.096, 0.018, 0.03, 0.024);
  // Tendões nas costas da mão.
  for (const dz of [-0.022, -0.004, 0.014, 0.03])
    oval(grip, joint, 0.062, 0.006, 0.05 + dz * 0.6, 0.003, 0.03, 0.004).rotation.z = 0.12;
  const around = (radius, angle, z) =>
    vector(radius * Math.cos(angle), radius * Math.sin(angle), z);
  const fingers = [
    [-0.031, 0.0115, 1.05],
    [-0.008, 0.012, 1.12],
    [0.015, 0.0115, 1.04],
    [0.036, 0.0098, 0.88],
  ];
  for (const [z, r, size] of fingers) {
    const radius = 0.036 + r * 1.1 + 0.004;
    const points = [0.15, 1.0, 1.65, 2.1].map((angle, k) =>
      around(radius, k ? 0.15 + (angle - 0.15) * size : angle, z - k * 0.002),
    );
    for (let j = 0; j < 3; j++) {
      const w = r * (1 - j * 0.12);
      bone(flesh, w, points[j], points[j + 1]);
      // Nó do dedo: um pouco mais largo e avermelhado.
      oval(grip, joint, points[j].x, points[j].y, points[j].z, w * 1.12, w * 1.12, w * 1.05);
    }
    // Unha na ponta, virada para fora.
    const tipPoint = points[3],
      out = tipPoint.clone().setZ(0).normalize();
    const n = oval(
      grip,
      nail,
      tipPoint.x + out.x * r * 0.55,
      tipPoint.y + out.y * r * 0.55,
      tipPoint.z,
      r * 0.45,
      r * 0.75,
      r * 0.8,
    );
    n.quaternion.setFromUnitVectors(up, out);
  }
  const thumbPoints = [
    vector(0.04, -0.036, 0.064),
    around(0.052, -0.9, 0.03),
    around(0.049, -1.6, 0.004),
    around(0.046, -2.1, -0.014),
  ];
  [0.0125, 0.011, 0.0095].forEach((w, j) => {
    bone(flesh, w, thumbPoints[j], thumbPoints[j + 1]);
    oval(grip, joint, thumbPoints[j].x, thumbPoints[j].y, thumbPoints[j].z, w * 1.15, w * 1.15, w * 1.1);
  });
  batch(grip);

  const upper = link(root, jacket, 0.083, 0.063),
    fore = link(root, jacket, 0.068, 0.042),
    cuff = link(root, seam, 0.046, 0.042);
  const shoulder = vector(0.17, 1.37, 0.082),
    elbow = vector(0, 0, 0),
    wrist = vector(0, 0, 0);
  const armAxis = vector(0, 0, 0),
    pole = vector(0, 0, 0),
    cuffStart = vector(0, 0, 0);
  const tip = vector(0, 0, 0),
    start = vector(0, 0, 0),
    end = vector(0, 0, 0);
  // 0 com a lanterna erguida, 1 com ela abaixada junto ao corpo.
  let lowered = 0;
  function pose({
    x,
    y,
    z,
    yaw,
    pitch,
    phase,
    gait,
    velocityX,
    velocityZ,
    lift,
    aspect,
    light,
    reduced,
    physics,
  }) {
    root.visible = true;
    root.position.set(x, y, z);
    root.rotation.y = yaw;
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw);
    const lateral = (velocityX * cos - velocityZ * sin) / SPRINT;
    const forward = (-velocityX * sin - velocityZ * cos) / SPRINT;
    const bounce = (1 - Math.cos(2 * phase)) * 0.011 * gait;
    const lookingDown = Math.max(0, -Math.sin(pitch));
    chest.position.set(0, 0.86 + bounce + lift, 0.082 + 0.055 * lookingDown);
    chest.scale.y = 1 + lift * 0.55;
    for (const { side, hip, knee, foot } of legs) {
      const swing = Math.sin(phase) * side;
      hip.rotation.set(
        0.11 + swing * 0.52 * forward,
        0,
        swing * 0.38 * lateral,
      );
      knee.rotation.x =
        -0.14 - Math.max(0, -side * Math.cos(phase)) * 0.45 * gait;
      foot.rotation.x = -hip.rotation.x - knee.rotation.x;
    }
    left.rotation.x = -Math.sin(phase) * 0.3 * forward;
    const sway = reduced ? 0 : gait,
      breath = reduced ? lift * 0.33 : lift;
    lowered += ((light ? 0 : 1) - lowered) * 0.08;
    const offsetX = Math.min(0.182, Math.max(0.07, aspect * 0.12));
    const reach = 0.45 - 0.12 * lowered,
      drop =
        -0.148 - 0.2 * lowered + breath * 0.76 + (reduced ? 0 : bounce * 0.45);
    grip.position.set(
      offsetX + 0.009 * Math.sin(phase) * sway,
      1.58 + drop * Math.cos(pitch) + reach * Math.sin(pitch),
      drop * Math.sin(pitch) -
        reach * Math.cos(pitch) -
        0.3 * lookingDown * lookingDown,
    );
    grip.rotation.set(
      pitch +
        0.105 -
        0.95 * lowered +
        breath * 0.8 +
        0.024 * Math.cos(2 * phase) * sway,
      0.105,
      -0.32 + 0.02 * Math.sin(phase) * sway,
      "YXZ",
    );
    tip.copy(lens.position).applyQuaternion(grip.quaternion).add(grip.position);
    start.set(x, y + 1.35, z);
    end.set(
      x + tip.x * cos + tip.z * sin,
      y + tip.y,
      z - tip.x * sin + tip.z * cos,
    );
    const clearance = physics.lampClearance(start, end);
    if (clearance < 1) {
      grip.position.x -= tip.x * (1 - clearance);
      grip.position.y -= (tip.y - 1.35) * (1 - clearance);
      grip.position.z -= tip.z * (1 - clearance);
    }
    wrist
      .set(0.041, -0.017, 0.102)
      .applyQuaternion(grip.quaternion)
      .add(grip.position);
    armAxis.subVectors(wrist, shoulder);
    const length = armAxis.length();
    armAxis.normalize();
    pole
      .set(0.35, -1, 0.18)
      .addScaledVector(armAxis, -pole.dot(armAxis))
      .normalize();
    elbow
      .copy(shoulder)
      .lerp(wrist, 0.5)
      .addScaledVector(
        pole,
        Math.sqrt(Math.max(0, 0.295 ** 2 - (length / 2) ** 2)),
      );
    segment(upper, shoulder, elbow);
    segment(fore, elbow, wrist);
    cuffStart.copy(wrist).lerp(elbow, 0.14);
    segment(cuff, cuffStart, wrist);
    glass.color.setHex(light ? 0xffe9b5 : 0x545b52);
  }
  return { root, lens, pose };
}
