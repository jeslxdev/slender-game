import { sinews, tails, porcelain } from "./apparition.js";
import { assembly } from "./details.js";
import { form, footing, joint, legsFor, oval } from "./tailoring.js";
import * as T from "three";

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

function dorsalArm(side,tier,material) {
  const curve = new T.CatmullRomCurve3(dorsalCurves[tier].map(([x,y,z],i) => {
    const skew = side < 0 ? i/8 : 0;
    return new T.Vector3(side*x*(1-.11*skew), y+skew*[-.46,.36,.43][tier], z+.17*skew);
  }));
  const joints=6;
  const geometry=sinews(curve,tier,side,joints);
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

export function createSlender() {
  const g = new T.Group();
  footing(g);
  const wool = 0x1c1c24, satin = 0x383843, ivory = 0xcecabb;
  const coat = assembly();
  const jacket = [
    [1.073,.213,.134],[1.088,.224,.14],[1.185,.223,.145],
    [1.35,.194,.129],[1.5,.169,.12],[1.61,.174,.124],
    [1.72,.198,.135],[1.84,.239,.151],[1.93,.267,.156],
    [1.978,.262,.147],[2.008,.206,.121],[2.042,.095,.089],
  ];
  coat.piece(form(jacket,32),wool,0,0,0);
  // Cut the shirt, collar and lapels on the jacket instead of laying a
  // flat triangle over the chest. Each pair describes the edges of a strip.
  function panel(rows, color, offset, side=1) {
    const points=[], indices=[];
    for (const [y,a,b] of rows) {
      const i=jacket.findIndex(r=>r[0]>=y);
      const [y0,w0,d0]=jacket[i-1], [y1,w1,d1]=jacket[i];
      const t=(y-y0)/(y1-y0);
      const w=w0+t*(w1-w0), d=d0+t*(d1-d0);
      const k=points.length/3;
      for(let j=0;j<=6;j++){
        const x=a+(b-a)*j/6;
        points.push(side*x,y,d*Math.sqrt(Math.max(0,1-(x/w)**2))+offset);
        if (j && k) {
          const v=k+j;
          if(side>0) indices.push(v-8,v-7,v-1,v-1,v-7,v);
          else indices.push(v-8,v-1,v-7,v-1,v,v-7);
        }
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(points,3));
    geo.setAttribute("uv",new T.Float32BufferAttribute(new Float32Array(points.length/3*2),2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    coat.piece(geo,color,0,0,0);
  }
  panel([[1.63,-.006,.006],[1.72,-.037,.037],[1.84,-.065,.065],
    [1.93,-.085,.085],[1.978,-.097,.097],[2.008,-.087,.087],[2.04,-.074,.074]],ivory,.004);
  panel([[1.636,-.004,.004],[1.72,-.028,.028],[1.84,-.023,.023],
    [1.93,-.016,.016],[1.978,-.014,.014],[1.985,-.016,.016]],0x8c181d,.009);
  panel([[1.979,-.016,.016],[2.008,-.028,.028],[2.021,-.022,.022]],0x731317,.013);
  coat.piece(form([[1.997,.097,.095],[2.05,.087,.085],[2.067,.078,.077]]),ivory,0,0,0);
  coat.piece(form([[2.03,.07,.068],[2.128,.061,.062,0,.014],[2.16,.068,.07,0,.02]]),0x978f81,0,0,0);
  for(const y of [1.55,1.436,1.322])
    coat.piece(oval(.012,.012,.006),0x121216,.006,y,.128+Math.abs(1.5-y)*.03);
  const tendrilMaterial = new T.MeshPhongMaterial({
    vertexColors: true, specular: 0x565365, shininess: 28,
  });
  const tendrils = [], limbs = [];
  const walk = legsFor(g,true);
  for (const side of [-1,1]) {
    panel([[1.55,.001,.009],[1.61,.002,.041],[1.72,.03,.093],[1.84,.058,.156],
      [1.902,.072,.187],[1.93,.079,.132],[1.948,.084,.165],
      [1.978,.09,.145],[2.008,.086,.116],[2.04,.07,.08]],satin,.009,side);
    panel([[1.934,.053,.056],[1.978,.035,.076],[2.008,.022,.086],[2.04,.043,.072]],0xece7d7,.016,side);
    panel([[1.298,.074,.174],[1.336,.073,.17]],0x34353b,.006,side);
    for (let tier = 0; tier < dorsalCurves.length; tier++) {
      const arm = dorsalArm(side, tier, tendrilMaterial);
      tendrils.push(arm);
      g.add(arm.mesh);
    }
    const shoulder = joint(g,"shoulder",side*.235,1.929,0);
    const elbow = joint(shoulder,"elbow",side*.084,-.507,-.055);
    const sleeve=assembly(), lower=assembly();
    sleeve.piece(form([
      [-.552,.032,.034,side*.084,-.055],[-.511,.062,.066,side*.084,-.055],
      [-.469,.068,.071,side*.081,-.05],[-.435,.062,.063,side*.08,-.044],
      [-.25,.074,.08,side*.053,-.021],[-.09,.084,.092,side*.031],
      [.01,.089,.101,side*.018],[.058,.07,.077],[.074,.039,.048,-side*.024]
    ]),wool,0,0,0);
    lower.piece(form([[-.459,.048,.054],[-.446,.049,.054],
      [-.195,.056,.066],[-.099,.066,.07],[-.071,.06,.065],
      [-.046,.067,.071],[.004,.061,.064],[.042,.036,.04]]),wool,0,0,0);
    lower.piece(form([[-.479,.041,.044],[-.451,.042,.046]]),ivory,0,0,0);
    lower.piece(form([[-.607,.013,.043],[-.584,.024,.057],[-.543,.028,.056],
      [-.49,.03,.038],[-.462,.033,.036]],12),0xb6af9f,0,0,0);
    for (const [z,len] of [[-.041,.124],[-.014,.155],[.014,.168],[.042,.143]]) {
      lower.piece(form([
        [-.59-len,.003,.004,-side*.039,z*1.7-.013],
        [-.582-len,.007,.008,-side*.034,z*1.7-.013],
        [-.59-len*.72,.009,.009,-side*.014,z*1.55-.006],
        [-.59-len*.44,.011,.01,-side*.005,z*1.33],
        [-.59,.012,.013,0,z],[-.571,.012,.013,0,z]
      ],8),0xbcb6a8,0,0,0);
    }
    lower.piece(form([[-.659,.004,.005,-side*.042,.086],[-.633,.011,.012,-side*.026,.089],
      [-.582,.014,.018,-side*.019,.065],[-.541,.017,.021,-side*.008,.036]],9),0xbcb6a8,0,0,0);
    shoulder.add(sleeve.finish());
    const forearm=lower.finish();
    forearm.scale.y=1.19;
    elbow.add(forearm);
    limbs.push({shoulder,elbow,side});
  }
  const body=coat.finish();
  body.name="jacket";
  const hem = tails();
  g.add(body,hem);

  // Taper the jaw and shade the blank face so its shape reads in close-up.
  const skull = new T.SphereGeometry(1, 64, 48);
  const vertices = skull.attributes.position;
  const skin = [];
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      y = vertices.getY(i),
      z = vertices.getZ(i);
    const jaw = 1 - .38 * Math.max(0, .1-y);
    const bridge =
      Math.exp(-x * x * 34 - (y + 0.08) ** 2 * 10) * Math.max(0, z);
    vertices.setXYZ(i, x * jaw, y, z * (z > 0 ? .98 : jaw) + bridge * .089 + .14 * Math.max(0,-y));
    // Shallow hollows beneath a taut, featureless surface. Vertex colours
    // retain the hard edges of the original low-resolution tape.
    const hollow = Math.exp(-((Math.abs(x)-.42)**2*12 + (y-.035)**2*35)) * Math.max(0,z);
    const crease = Math.exp(-((Math.abs(x)-.46+.23*y)**2*95 + (y+.44)**2*13));
    const grain = .026*Math.sin(93*x+3*Math.sin(17*y))*Math.cos(62*y+11*z);
    vertices.setZ(i,vertices.getZ(i)-.135*hollow-.036*crease+.011*Math.sin(69*x+6*y)*Math.max(0,-y)*z);
    const fold = Math.sin(47*x + 9*y + 4*Math.sin(7*y+2*x));
    const pleat = (1-fold*fold)*Math.max(0,-y)*.12;
    const shade = Math.max(.028,.3+.46*z+.33*y-.37*x-.54*hollow-.32*crease+grain-pleat);
    skin.push(shade * 0.86, shade * 0.81, shade * 0.69);
  }
  skull.setAttribute("color", new T.Float32BufferAttribute(skin, 3));
  skull.computeVertexNormals();
  const head = new T.Mesh(
    skull,
    new T.MeshBasicMaterial({ vertexColors: true, map:porcelain() }),
  );
  head.name = "head";
  head.position.set(0,2.246,.032);
  head.scale.set(.122,.202,.151);
  g.add(head);
  function pose(phase, weight, time = 0, proximity = 0) {
    walk(phase,weight);
    hem.morphTargetInfluences[0] = .36 + .27*Math.sin(time*1.9) + .32*weight;
    const tilt = .095 + Math.sin(time*.83)*(.06+.12*proximity);
    head.rotation.set(.066+.13*proximity, .04*Math.sin(time*.49), tilt);
    head.position.x = -.15*Math.sin(tilt);
    for (const {shoulder,elbow,side} of limbs) {
      const swing = Math.sin(phase)*side*weight;
      shoulder.rotation.x = .32 + swing*.2 + .085*side;
      shoulder.rotation.z = side*(.19+.06*proximity+.045*Math.sin(time+side));
      elbow.rotation.x = -.59-.11*proximity-.065*Math.cos(phase)*weight*side;
      elbow.rotation.z = -side*.245;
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
