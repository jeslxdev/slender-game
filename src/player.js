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
  // Both arms use the same relaxed hand, mirrored at the left wrist.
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
  // Narrow handle, flared reflector. All diameters are independent of the hand pose.
  barrel(.066, -.1, .0256, .028, metal);
  // Recessed switch, retaining ring and knurled rear cap.
  barrel(.069, .054, .029, .029, rubber);
  barrel(.071, .068, .026, .027, metal);
  barrel(.072, .071, .021, .0225, brass);
  barrel(.074, .072, .0175, .019, rubber);
  barrel(.075, .074, .012, .0135, seam);
  for (let j = 0; j < 16; j++) {
    const a = Math.PI * j / 8;
    const rib = part(grip, new T.BoxGeometry(.004, .004, .014), rubber,
      Math.sin(a)*.029, Math.cos(a)*.029, .061);
    rib.rotation.z = -a;
  }
  const power = new T.MeshBasicMaterial();
  const diode = part(grip, new T.BoxGeometry(.013,.004,.001), power, 0, .004, .0757);
  diode.name = "charge";
  for (let j = 0; j < 7; j++)
    barrel(0.048 - j * 0.02, 0.043 - j * 0.02, .029, .029, rubber);
  barrel(-0.1, -0.164, .029, 0.061, metal);
  barrel(-.102, -.112, .04, .044, brass);
  for (let i = 0; i < 3; i++) {
    const z = -.118 - i * .011, radius = .047 + i * .0045;
    barrel(z, z - .005, radius, radius + .002, rubber);
  }
  barrel(-0.156, -0.165, 0.058, 0.061, brass);
  barrel(-0.164, -0.184, 0.063, 0.063, rubber);
  barrel(-0.183, -0.185, 0.055, 0.055, glass);
  lens.position.z = -0.19;
  part(grip, new T.BoxGeometry(0.017, 0.009, 0.027), rubber, 0, .028, -0.067);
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
  // The heel of the palm widens into the thumb pad and narrows at the cuff.
  sculpt([
    [36,-6,-45,0], [36,-6,-38,11,19], [39,-6,-20,14,28],
    [40,-7,5,16,33], [40,-10,28,18,33], [41,-12,45,20,31],
    [45,-18,65,24,31], [47,-20,78,25,30], [48,-21,89,26,28],
    [50,-23,105,28,28], [52,-24,115,0],
  ], up);
  const nail = new T.MeshLambertMaterial({color:0xc69278});
  const along = vector(0,0,1);
  // Offset each knuckle along the handle. The little finger closes lower.
  for (const [z,r,tipY] of [[-31,10,18],[-10,10.4,21],[10,9.8,15],[28,8.6,6]]) {
    const tipX = tipY >= 18 ? -33 : -36;
    sculpt([
      [41,0,z,0], [36,-16,z,r*1.22], [26,-29,z-1,r*1.12],
      [11,-37,z-2,r], [-6,-38,z-3,r*1.02], [-21,-32,z-4,r*.94],
      [-32,-21,z-5,r], [-37,-10,z-6,r*.88],
      [-37,tipY*.32,z-7,r*.86], [tipX,tipY-2,z-8,r*.77],
      [tipX+1,tipY+2,z-8,r*.61], [tipX+3,tipY+6,z-8,0],
    ],along);
    const plate = oval(grip,nail,(tipX-r*.76)/1000,(tipY-3)/1000,(z-8)/1000,.0014,.0058,.005);
    plate.rotation.z = -.32;
  }
  sculpt([
    [40,-4,64,0], [39,6,49,17,16], [34,17,31,17,17],
    [25,29,16,14,15], [12,38,3,12,13], [3,40,-8,11,11],
    [-6,39,-17,10,10], [-11,37,-23,8,8], [-15,34,-27,0],
  ],up);
  const thumbNail = oval(grip,nail,-.006,.048,-.017,.0068,.0016,.008);
  thumbNail.rotation.set(-.18,.73,.11);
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
  const leftHand = hand.clone();
  leftHand.name = "left-hand";
  leftHand.scale.x = -1;
  leftHand.position.set(-.045, -.523, 0);
  leftHand.rotation.x = -.14;
  left.add(leftHand);

  const upper = link(root, jacket, 0.083, 0.063),
    fore = link(root, jacket, .062, .037),
    cuff = link(root, seam, .041, .037);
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
        0.248 * lookingDown * lookingDown,
    );
    grip.rotation.set(
      pitch +
        0.105 +
        breath * 0.8 +
        0.024 * Math.cos(2 * phase) * sway,
      0.105,
      -.15 - .05 * lookingDown + .02 * Math.sin(phase) * sway,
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
      .set(.05, -.023, .099)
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
      .set(.42, -1, .18+.92*lower+.42*lookingDown)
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
