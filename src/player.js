import { equipment } from "./equipment.js";
import { fieldJacket, form, legsFor, sleeve } from "./tailoring.js";
import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { SPRINT } from "./physics.js";

const vector = (x, y, z) => new T.Vector3(x, y, z);
const up = vector(0, 1, 0);
const cloth = (color) =>
  new T.MeshLambertMaterial({ color });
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
const axis = vector(0, 0, 0);
function segment(mesh, a, b) {
  // Profiles run from the wrist toward the shoulder.
  axis.subVectors(a, b);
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
  const jacket = cloth(0xc85622),
    seam = cloth(0x292e32);
  const glove = new T.MeshPhongMaterial({color: 0x383938, vertexColors:true,shininess:12,specular:0x292927});
  const leather = cloth(0x90603a), reflector = cloth(0xf6df9f);
  chest.add(fieldJacket(jacket.color));
  const walk = legsFor(root);
  const waist = root.getObjectByName("waist");
  const left = new T.Group();
  root.add(left);
  left.position.set(-0.175, 1.38, 0.08);
  const hanging = part(left, sleeve(true), jacket);
  segment(hanging, vector(0, 0, 0), vector(-0.062, -0.29, 0.07));
  const lower = part(left, sleeve(false), jacket);
  segment(lower, vector(-0.062, -0.29, 0.07), vector(-0.045, -0.53, 0));
  const leftCuff = part(left, new T.CylinderGeometry(.048,.043,1,16), seam);
  segment(leftCuff, vector(-.048,-.49,.012), vector(-.045,-.534,0));
  // Both arms use the same relaxed hand, mirrored at the left wrist.
  batch(left);

  // The LCD is an independent dynamic overlay on the Blender housing.
  const power = new T.MeshBasicMaterial();
  const gauge = new T.Group();
  gauge.name = "charge";
  grip.add(gauge);
  const bars = Array.from({length:5},(_,i)=>
    part(gauge,new T.BoxGeometry(.0066,.015,.001),power,(i-2)*.009,0,.0995));
  lens.position.z = -.194;
  // Seções elípticas em milímetros, perpendiculares à curva de cada dedo.
  function sculpt(rows, reference, parent = grip) {
    const points = rows.map(([x, y, z]) => vector(x, y, z).multiplyScalar(0.001));
    const vertices = [], indices = [], sides = 12;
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
        if (rows[i-1][3]) indices.push(k - sides, n - sides, k);
        if (r) indices.push(k, n - sides, n);
      }
    });
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute("uv", new T.BufferAttribute(new Float32Array(vertices.length / 3 * 2), 2));
    // Bake soft contact shadows between fingers and against the handle.
    const colors = [];
    for (let j = 0; j < vertices.length; j += 3) {
      const [x,y,z] = vertices.slice(j,j+3);
      const contact = parent === grip && z < .06
        ? T.MathUtils.smoothstep(Math.hypot(x,y),.025,.043) : 1;
      const row = rows[Math.floor(j/(3*sides))];
      const crease = row[3] < 14 && row[3] > 0
        ? Math.min(1, Math.abs(z*1000-row[2])/row[3]) : 0;
      const shade = (.62+.38*contact)*(1-.26*crease**3);
      colors.push(shade,shade*(.94+.06*contact),shade*(.9+.1*contact));
    }
    geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    part(parent, geometry, glove);
  }
  // The heel of the palm widens into the thumb pad and narrows at the cuff.
  sculpt([
    [36,-6,-45,0], [36,-6,-38,12,20], [39,-7,-20,16,29],
    [40,-7,5,18,34], [40,-10,28,20,35], [41,-12,45,22,34],
    [45,-18,65,26,32], [47,-20,78,27,30], [48,-21,89,29,29],
    [50,-23,105,31,30], [52,-24,122,0],
  ], up);
  // Suede pads follow the grip, leaving a dark seam between the fingers.
  const along = vector(0,0,1);
  // Offset each knuckle along the handle. The little finger closes lower.
  for (const [z,r,tipY] of [[-31,10,18],[-10,10.4,21],[10,9.8,15],[28,8.6,6]]) {
    const tipX = tipY >= 18 ? -33 : -36;
    sculpt([
      [41,0,z,0], [36,-16,z,r*1.33], [26,-29,z-1,r*1.2],
      [11,-37,z-2,r], [-6,-38,z-3,r*1.02], [-21,-32,z-4,r*.94],
      [-32,-21,z-5,r], [-37,-10,z-6,r*.88],
      [-37,tipY*.32,z-7,r*.86], [tipX,tipY-2,z-8,r*.77],
      [tipX+1,tipY+2,z-8,r*.61], [tipX+3,tipY+6,z-8,0],
    ],along);
    const pad = oval(grip,leather,-.039,(tipY*.37-4)/1000,(z-7)/1000,
      .007,.015,.007);
    pad.rotation.z=-.17;
    const stitch=oval(grip,reflector,-.045,(tipY*.37-1)/1000,(z-7)/1000,.001,.001,.0047);
    stitch.rotation.z=-.17;
  }

  sculpt([
    [40,-4,64,0], [39,6,49,19,18], [34,17,31,18,17],
    [25,29,16,15,16], [12,38,3,13,13], [3,40,-8,11,11],
    [-6,38,-17,10,10], [-11,35,-23,8,8], [-13,33,-25,6,6], [-15,31,-27,0],
  ],up);
  const thumbPad = oval(grip,leather,0,.046,-.012,.011,.004,.021);
  thumbPad.rotation.set(-.25,.73,.17);
  const patch=oval(grip,leather,.042,.012,.045,.021,.014,.035);
  patch.rotation.set(.33,.1,-.35);
  batch(grip);
  grip.add(equipment("torch"));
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

  const upper = part(root, sleeve(true), jacket),
    fore = part(root, sleeve(false), jacket),
    cuff = part(root, form([
      [-.6,.039,.039],[-.5,.044,.044],[-.43,.045,.045],
      [-.36,.043,.043],[.28,.046,.046],[.38,.048,.048],[.5,.048,.048]
    ],20), seam);
  part(fore,form([[-.21,.057,.058],[-.16,.057,.06],[-.10,.059,.063]],16),reflector);
  part(cuff,form([[-.28,.046,.046],[-.19,.046,.046]],20),leather);
  cuff.name = "wrist-cuff";
  fore.name = "forearm";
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
    // The eyes can turn farther than the arm. Let the wrist turn inward
    // and settle to the side rather than orbiting past the player's waist.
    const lowerAim = T.MathUtils.smoothstep(-pitch, .26, 1.42);
    chest.position.set(0, 0.86 + bounce + lift, 0.082 + 0.078 * lookingDown);
    waist.position.z = chest.position.z - .01;
    chest.scale.y = 1 + lift * 0.55;
    walk(phase,gait,forward,lateral);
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
    for (let i=0;i<bars.length;i++) bars[i].visible = light && battery > i/5;
    const offsetX = Math.min(.192,Math.max(.06,aspect*.118));
    const reach = .464 + .091 * lowerAim;
    const drop = -.157 + breath*.76 + (reduced ? 0 : bounce*.45);
    grip.position.set(
      offsetX + Math.min(.112,aspect*.086)*lowerAim + .009*Math.sin(phase)*sway,
      1.58 + drop * Math.cos(pitch) + reach * Math.sin(pitch),
      drop * Math.sin(pitch) -
        reach * Math.cos(pitch) -
        (.214 * lookingDown * lookingDown + .063 * lowerAim),
    );
    grip.rotation.set(
      pitch +
        .105 + .185 * lowerAim +
        breath * 0.8 +
        0.024 * Math.cos(2 * phase) * sway,
      .143 + .54*lowerAim,
      -.16 - .42 * lowerAim + .02 * Math.sin(phase) * sway,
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
      .set(.42+.15*lowerAim, -1+.64*lowerAim, .18+.92*lower+.7*lookingDown)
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
    cuffStart.copy(wrist).lerp(elbow, 0.165);
    segment(cuff, cuffStart, wrist);

  }
  return { root, lens, pose, get beamStrength() {
    return 1-T.MathUtils.smoothstep(stow,.02,.43);
  } };
}
