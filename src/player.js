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
    skin = new T.MeshLambertMaterial({color: 0xb88064});
  const rubber = new T.MeshLambertMaterial({color: 0x343936}),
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
  // Bolso lateral da jaqueta, à altura do quadril direito.
  part(chest, new T.BoxGeometry(.097,.18,.072), jacket, .145,.119,-.118);
  part(chest, new T.BoxGeometry(.104,.032,.081), seam, .145,.209,-.119);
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

  // Battery torch points down local -Z. Fingers curl beneath the grip.
  function barrel(back, front, rBack, rFront, material) {
    const m = part(
      grip,
      new T.CylinderGeometry(rBack, rFront, back - front, 20),
      material,
      0,
      0,
      (back + front) / 2,
    );
    m.rotation.x = Math.PI / 2;
    return m;
  }
  barrel(0.066, -0.1, 0.032, 0.035, metal);
  // Recessed switch, retaining ring and knurled rear cap.
  barrel(.069, .054, .036, .036, rubber);
  barrel(.071, .068, .032, .034, metal);
  barrel(.072, .071, .026, .028, brass);
  barrel(.074, .072, .022, .024, rubber);
  barrel(.075, .074, .015, .017, seam);
  for (let j = 0; j < 16; j++) {
    const a = Math.PI * j / 8;
    const rib = part(grip, new T.BoxGeometry(.004, .004, .014), rubber,
      Math.sin(a)*.036, Math.cos(a)*.036, .061);
    rib.rotation.z = -a;
  }
  const power = new T.MeshBasicMaterial();
  const diode = part(grip, new T.BoxGeometry(.013,.004,.001), power, 0, .004, .0757);
  diode.name = "charge";
  for (let j = 0; j < 7; j++)
    barrel(0.048 - j * 0.02, 0.043 - j * 0.02, 0.036, 0.036, rubber);
  barrel(-0.1, -0.164, 0.036, 0.061, metal);
  barrel(-.102, -.112, .04, .044, brass);
  for (let i = 0; i < 3; i++) {
    const z = -.118 - i * .011, radius = .047 + i * .0045;
    barrel(z, z - .005, radius, radius + .002, rubber);
  }
  barrel(-0.156, -0.165, 0.058, 0.061, brass);
  barrel(-0.164, -0.184, 0.063, 0.063, rubber);
  barrel(-0.183, -0.185, 0.055, 0.055, glass);
  lens.position.z = -0.19;
  part(grip, new T.BoxGeometry(0.017, 0.009, 0.027), rubber, 0, 0.034, -0.067);
  // Seções elípticas em milímetros, perpendiculares à curva de cada dedo.
  function sculpt(rows, reference, parent = grip) {
    const points = rows.map(([x, y, z]) => vector(x, y, z).multiplyScalar(0.001));
    const vertices = [], indices = [], sides = 10;
    rows.forEach(([, , , r, depth = r], i) => {
      const tangent = points[Math.min(i + 1, points.length - 1)]
        .clone().sub(points[Math.max(0, i - 1)]).normalize();
      const u = tangent.clone().cross(reference).normalize();
      const v = tangent.clone().cross(u);
      for (let j = 0; j < sides; j++) {
        const a = j * 2 * Math.PI / sides;
        vertices.push(...points[i].clone()
          .addScaledVector(u, r * Math.cos(a) / 1000)
          .addScaledVector(v, depth * Math.sin(a) / 1000).toArray());
        if (!i) continue;
        const k = i * sides + j, n = i * sides + (j + 1) % sides;
        indices.push(k - sides, n - sides, k, k, n - sides, n);
      }
    });
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute("uv", new T.BufferAttribute(new Float32Array(vertices.length / 3 * 2), 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    part(parent, geometry, skin);
  }
  sculpt([
    [46, 0, -39, 0], [46, 0, -30, 12, 22], [47, 0, -12, 15, 30],
    [48, -1, 22, 17, 34], [48, -4, 51, 19, 34], [43, -10, 76, 24, 31],
    [41, -17, 102, 29, 29], [41, -20, 114, 0],
  ], up);
  for (const [z, width, arc] of [[-27, 11, 3.14], [-5, 11.5, 3.26], [17, 10.5, 3.09], [37, 9, 2.92]]) {
    const rows = [[48, -4, z, 0]];
    for (const [t, scale] of [[0.09, 1.1], [0.28, 1], [0.43, 1.04], [0.58, 0.9],
      [0.71, 0.94], [0.86, 0.82], [0.95, 0.72], [0.985, 0.45], [1, 0]]) {
      const a = -arc * t, r = width * scale, radius = 35 + Math.max(6, r);
      rows.push([radius * Math.cos(a), radius * Math.sin(a), z - t * 4, r]);
    }
    sculpt(rows, vector(0, 0, 1));
  }
  sculpt([
    [46, 5, 67, 0], [44, 14, 48, 19], [36, 28, 28, 17],
    [23, 40, 10, 14], [13, 45, -5, 12], [7, 46, -20, 12],
    [4, 46, -33, 10], [3, 46, -38, 7], [3, 46, -41, 0],
  ], up);
  const nail = oval(grip, cloth(0xd6a88d), 0.005, 0.0557, -0.028, 0.007, 0.0015, 0.008);
  nail.rotation.set(-0.16, 0.2, -0.08);
  batch(grip);
  grip.name = "held-torch";

  // Local origin at the wrist, fingers loosely curled toward the thigh.
  const hand = new T.Group();
  hand.name = "relaxed-hand";
  root.add(hand);
  const across = vector(1,0,0);
  sculpt([[0,10,0,0],[0,4,0,27,27],[0,-32,-3,42,24],
    [0,-68,-3,43,19],[-2,-82,-2,37,14],[0,-91,0,0]],across,hand);
  for (const [z,r,len] of [[-32,10,75],[-11,10.5,82],[10,10,76],[29,8.5,60]]) {
    const base = -71 + (z>20?8:0);
    sculpt([[0,base+8,z,0],[0,base,z,r],[-2,base-len*.36,z,r],
      [-9,base-len*.68,z,r*.89],[-18,base-len*.91,z,r*.77],
      [-21,base-len,z,0]],vector(0,0,1),hand);
  }
  sculpt([[-6,-16,-20,0],[-10,-28,-30,16],[-15,-47,-45,13],
    [-23,-66,-52,11],[-29,-83,-50,9],[-31,-89,-49,0]],across,hand);
  batch(hand);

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
  // A single reversible timeline prevents snapping on rapid toggles.
  const pocket = vector(), rest = vector(), pocketRotation = new T.Quaternion()
    .setFromEuler(new T.Euler(-Math.PI/2,0,-.06,"YXZ"));
  let stow = 0;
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
    battery = 1,
    reset = false,
    dt = 1/60,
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
    const target = light ? 0 : 1;
    stow = reduced || reset ? target : T.MathUtils.clamp(stow + (light ? -1 : 1)*dt/.52,0,1);
    const lower = T.MathUtils.smoothstep(stow,0,.68);
    const release = T.MathUtils.smoothstep(stow,.68,1);
    grip.visible = stow < .68;
    hand.visible = !grip.visible;
    power.color.setHex(!light ? 0x282725 : battery <= .2 ? 0xff4421 : battery < .5 ? 0xffb241 : 0x94e4a0);
    const offsetX = Math.min(0.182, Math.max(0.07, aspect * 0.12));
    const reach = .45;
    const drop = -.148 + breath*.76 + (reduced ? 0 : bounce*.45);
    grip.position.set(
      offsetX + 0.009 * Math.sin(phase) * sway,
      1.58 + drop * Math.cos(pitch) + reach * Math.sin(pitch),
      drop * Math.sin(pitch) -
        reach * Math.cos(pitch) -
        0.3 * lookingDown * lookingDown,
    );
    grip.rotation.set(
      pitch +
        0.105 +
        breath * 0.8 +
        0.024 * Math.cos(2 * phase) * sway,
      0.105,
      -0.32 + 0.02 * Math.sin(phase) * sway,
      "YXZ",
    );
    pocket.set(.15,1.077+bounce+lift,chest.position.z-.123);
    grip.position.lerp(pocket,lower);
    grip.position.x += .052*Math.sin(Math.PI*lower);
    grip.rotation.order = "YXZ";
    grip.quaternion.slerp(pocketRotation,lower);
    tip.copy(lens.position).applyQuaternion(grip.quaternion).add(grip.position);
    start.set(x, y + 1.35, z);
    end.set(
      x + tip.x * cos + tip.z * sin,
      y + tip.y,
      z - tip.x * sin + tip.z * cos,
    );
    const clearance = grip.visible ? physics.lampClearance(start, end) : 1;
    if (clearance < 1) {
      grip.position.x -= tip.x * (1 - clearance);
      grip.position.y -= (tip.y - 1.35) * (1 - clearance);
      grip.position.z -= tip.z * (1 - clearance);
    }
    wrist
      .set(0.041, -0.017, 0.102)
      .applyQuaternion(grip.quaternion)
      .add(grip.position);
    if (hand.visible) {
      const swing = reduced ? 0 : Math.sin(phase)*forward*.36;
      rest.set(.244+.012*sway, .823+bounce+.048*Math.abs(swing), .005+.51*swing);
      wrist.lerp(rest,release);
      wrist.x += .046*Math.sin(Math.PI*release);
      hand.position.copy(wrist);
      hand.rotation.set(-swing-.14,.09,-.05);
    }
    armAxis.subVectors(wrist, shoulder);
    const length = armAxis.length();
    armAxis.normalize();
    pole
      .set(.35, -1, .18+.92*lower)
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
  return { root, lens, pose, get beamStrength() {
    return 1-T.MathUtils.smoothstep(stow,.02,.43);
  } };
}
