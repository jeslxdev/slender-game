import * as T from "three";

// Rest curves in metres, relative to the roots on the back of the jacket.
// The high pair arches over the shoulders; the low pair trails behind the hips.
const dorsalCurves = [
  [
    [0, 0, 0],
    [0.19, 0.2, -0.2],
    [0.49, 0.61, -0.38],
    [0.85, 0.77, -0.32],
    [1.1, 0.64, -0.16],
    [1.19, 0.42, 0.04],
    [1.15, 0.3, 0.19],
  ],
  [
    [0, 0, 0],
    [0.24, 0.04, -0.27],
    [0.58, 0.12, -0.49],
    [0.92, 0.3, -0.39],
    [1.21, 0.23, -0.22],
    [1.35, -0.05, 0.07],
    [1.43, -0.11, 0.2],
  ],
  [
    [0, 0, 0],
    [0.18, -0.12, -0.21],
    [0.49, -0.34, -0.48],
    [0.77, -0.52, -0.5],
    [0.97, -0.48, -0.36],
    [1.08, -0.28, -0.19],
    [1.04, -0.14, -0.1],
  ],
];

function dorsalArm(side, tier, material) {
  const curve = new T.CatmullRomCurve3(
    dorsalCurves[tier].map(
      ([x, y, z]) => new T.Vector3(side * x, y * (side < 0 ? 0.91 : 1), z),
    ),
  );
  const rings = 32,
    sides = 9,
    joints = 6;
  const geometry = new T.TubeGeometry(curve, rings, 1, sides, false);
  const positions = geometry.attributes.position;
  const indices = [],
    weights = [];
  const point = new T.Vector3(),
    normal = new T.Vector3();
  for (let ring = 0; ring <= rings; ring++) {
    const t = ring / rings;
    curve.getPointAt(t, point);
    const radius = 0.006 + (0.084 - tier * 0.008) * Math.pow(1 - t, 0.76);
    const bone = Math.min(joints - 1, Math.floor(t * joints)),
      mix = t * joints - bone;
    for (let j = 0; j <= sides; j++) {
      const v = ring * (sides + 1) + j;
      normal
        .fromBufferAttribute(geometry.attributes.normal, v)
        .multiplyScalar(radius);
      positions.setXYZ(
        v,
        point.x + normal.x,
        point.y + normal.y,
        point.z + normal.z,
      );
      indices.push(bone, bone + 1, 0, 0);
      weights.push(1 - mix, mix, 0, 0);
    }
  }
  geometry.setAttribute("skinIndex", new T.Uint16BufferAttribute(indices, 4));
  geometry.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
  const mesh = new T.SkinnedMesh(geometry, material),
    bones = [];
  let previous = new T.Vector3();
  for (let j = 0; j <= joints; j++) {
    const p = curve.getPointAt(j / joints),
      bone = new T.Bone();
    bone.position.copy(p).sub(previous);
    (j ? bones[j - 1] : mesh).add(bone);
    bones.push(bone);
    previous = p;
  }
  mesh.bind(new T.Skeleton(bones));
  mesh.position.set(side * 0.13, 1.99 - tier * 0.21, -0.1);
  // Keep the moving tips inside the culling volume.
  mesh.boundingSphere = new T.Sphere(new T.Vector3(), 2);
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

export function createSlender() {
  const g = new T.Group(),
    suit = new T.MeshPhongMaterial({
      color: 0x252629,
      specular: 0x262523,
      shininess: 18,
    }),
    face = new T.MeshBasicMaterial({ color: 0xb5b29c });
  function joint(parent, x, y, z) {
    const pivot = new T.Group();
    pivot.position.set(x, y, z);
    parent.add(pivot);
    return pivot;
  }
  const limb = (a, b, r1, r2, mat = suit, parent = g) => {
    const from = new T.Vector3(...a),
      to = new T.Vector3(...b),
      v = to.clone().sub(from);
    const o = new T.Mesh(new T.CylinderGeometry(r2, r1, v.length(), 8), mat);
    o.position.copy(from.add(to).multiplyScalar(0.5));
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize());
    parent.add(o);
  };
  const profile = [
    [0.23, 1.08],
    [0.235, 1.13],
    [0.173, 1.47],
    [0.188, 1.65],
    [0.26, 1.9],
    [0.295, 1.97],
    [0.235, 2.015],
    [0.091, 2.055],
  ];
  const jacket = new T.Mesh(
    new T.LatheGeometry(
      profile.map(([r, y]) => new T.Vector2(r, y)),
      32,
    ),
    suit,
  );
  jacket.scale.z = 0.64;
  g.add(jacket);
  const shirt = new T.BufferGeometry();
  shirt.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      [
        -0.1, 2.025, 0.162, -0.074, 1.97, 0.191, 0, 1.66, 0.139, 0.074, 1.97,
        0.191, 0.1, 2.025, 0.162,
      ],
      3,
    ),
  );
  shirt.setIndex([0, 1, 3, 0, 3, 4, 1, 2, 3]);
  g.add(
    new T.Mesh(
      shirt,
      new T.MeshBasicMaterial({ color: 0xb1afa3, side: T.DoubleSide }),
    ),
  );
  limb([0, 1.69, 0.147], [0, 1.975, 0.201], 0.02, 0.013);
  limb([0, 1.975, 0.201], [0, 2.022, 0.171], 0.013, 0.024);
  const lapel = new T.MeshPhongMaterial({
    color: 0x3a3b3c,
    side: T.DoubleSide,
    shininess: 32,
  });
  const tendrilMaterial = new T.MeshPhongMaterial({
    color: 0x222029,
    specular: 0x645c60,
    shininess: 48,
  });
  const tendrils = [];
  const limbs = [];
  for (const side of [-1, 1]) {
    const fold = new T.BufferGeometry();
    const corners = [
      [0.105, 2.037, 0.115],
      [0.23, 1.968, 0.094],
      [0.155, 1.89, 0.15],
      [0.186, 1.865, 0.134],
      [0.018, 1.635, 0.139],
      [0.091, 1.92, 0.165],
    ];
    fold.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        corners.flatMap(([x, y, z]) => [side * x, y, z]),
        3,
      ),
    );
    fold.setIndex([0, 1, 2, 0, 2, 5, 5, 2, 3, 5, 3, 4]);
    fold.computeVertexNormals();
    g.add(new T.Mesh(fold, lapel));
    for (let tier = 0; tier < dorsalCurves.length; tier++) {
      const arm = dorsalArm(side, tier, tendrilMaterial);
      tendrils.push(arm);
      g.add(arm.mesh);
    }
    const hip = joint(g, side * 0.13, 1.21, 0);
    const knee = joint(hip, side * 0.035, -0.6, 0.016);
    limb([0, 0, 0], [side * 0.035, -0.6, 0.016], 0.105, 0.068, suit, hip);
    limb([0, 0, 0], [side * 0.03, -0.55, -0.016], 0.068, 0.047, suit, knee);
    const foot = new T.Mesh(new T.SphereGeometry(1, 12, 8), suit);
    foot.scale.set(0.072, 0.055, 0.14);
    foot.position.set(side * 0.03, -0.55, 0.045);
    knee.add(foot);
    const shoulder = joint(g, side * 0.23, 1.99, 0);
    limb([0, 0, 0], [side * 0.085, -0.54, -0.12], 0.092, 0.061, suit, shoulder);
    limb(
      [side * 0.085, -0.54, -0.12],
      [-side * 0.15, -0.89, -0.21],
      0.06,
      0.04,
      suit,
      shoulder,
    );
    limb(
      [-side * 0.15, -0.89, -0.21],
      [-side * 0.26, -0.96, -0.22],
      0.043,
      0.022,
      face,
      shoulder,
    );
    limbs.push({ hip, knee, shoulder, side });
  }
  // Taper the jaw and shade the blank face so its shape reads in close-up.
  const skull = new T.SphereGeometry(1, 64, 48);
  const vertices = skull.attributes.position;
  const skin = [];
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      y = vertices.getY(i),
      z = vertices.getZ(i);
    const jaw = 1 - 0.43 * Math.max(0, -y);
    const bridge =
      Math.exp(-x * x * 34 - (y + 0.08) ** 2 * 10) * Math.max(0, z);
    vertices.setXYZ(i, x * jaw, y, z * jaw + bridge * 0.085);
    // Shallow hollows beneath a taut, featureless surface. Vertex colours
    // retain the hard edges of the original low-resolution tape.
    const hollow = Math.exp(-((Math.abs(x)-.42)**2*12 + (y-.035)**2*35)) * Math.max(0,z);
    const crease = Math.exp(-((Math.abs(x)-.46+.23*y)**2*95 + (y+.44)**2*13));
    const grain = .026*Math.sin(93*x+3*Math.sin(17*y))*Math.cos(62*y+11*z);
    vertices.setZ(i,vertices.getZ(i)-.066*hollow-.017*crease);
    const fold = Math.sin(47*x + 9*y + 4*Math.sin(7*y+2*x));
    const pleat = (1-fold*fold)*Math.max(0,-y)*.12;
    const shade = Math.max(.025,.21+.42*z+.39*y-.46*x-.32*hollow-.18*crease+grain-pleat);
    skin.push(shade * 0.86, shade * 0.81, shade * 0.69);
  }
  skull.setAttribute("color", new T.Float32BufferAttribute(skin, 3));
  const head = new T.Mesh(
    skull,
    new T.MeshBasicMaterial({ vertexColors: true }),
  );
  head.name = "head";
  head.position.y = 2.23;
  head.scale.set(0.14, 0.22, 0.14);
  g.add(head);
  limb([0, 1.98, 0], [0, 2.11, 0], .067, .063, new T.MeshBasicMaterial({ color: 0x454843 }));
  function pose(phase, weight, time = 0, proximity = 0) {
    for (const { hip, knee, shoulder, side } of limbs) {
      const swing = Math.sin(phase) * side;
      hip.rotation.x = -swing * 0.39 * weight;
      knee.rotation.x = Math.max(0, -Math.cos(phase) * side) * 0.55 * weight;
      shoulder.rotation.x = swing * 0.035 * weight;
    }
    for (const { bones, side, seed, rate } of tendrils) {
      const clock = time * rate;
      const activity = 0.72 + 0.51 * drift(seed + 11, clock * 0.57);
      for (let j = 0; j < bones.length - 1; j++) {
        // O impulso sai das costas e ganha amplitude até a ponta.
        const u = j / (bones.length - 2);
        const t = clock - u * 0.68;
        const curl = drift(seed + 31, t * 2.8);
        const flex = (0.055 + 0.16 * u * u) * (activity + 0.46 * proximity);
        bones[j].rotation.set(
          flex * drift(seed + 53, t * 1.41),
          side * flex * (drift(seed + 73, t * 1.16) + 0.35 * u * curl),
          side * (flex * (drift(seed, t * 1.63) + 0.5 * u * curl) + 0.023 * proximity),
        );
      }
    }
  }
  return { enemy: g, pose };
}
