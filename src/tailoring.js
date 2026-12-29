import * as T from "three";
import {unpackMesh} from "./figures.js";
import data from "./survivorData.js";
import { assembly } from "./details.js";

// Rings [height, half width, half depth, center X, center Z] in metres,
// bottom to top. A separate rim keeps the caps from rounding the silhouette.
export function form(rows, sides = 16, power = 1) {
  const vertices = [], indices = [], uv = [];
  const contour = v => Math.sign(v) * Math.pow(Math.abs(v), power);
  function ring(i) {
    const [y, w, d, x = 0, z = 0] = rows[i];
    for (let j = 0; j < sides; j++) {
      const a = j * 2 * Math.PI / sides;
      vertices.push(x + w * contour(Math.sin(a)), y, z + d * contour(Math.cos(a)));
      uv.push(j / sides, i / (rows.length - 1));
    }
  }
  rows.forEach((_, i) => {
    ring(i);
    if (!i) return;
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j, b = i * sides + (j + 1) % sides;
      indices.push(a-sides, b-sides, a, a, b-sides, b);
    }
  });
  for (const top of [false, true]) {
    const start = vertices.length / 3;
    ring(top ? rows.length-1 : 0);
    for (let j = 1; j < sides - 1; j++) {
      const a = start + j;
      if (top) indices.push(start, a, a+1);
      else indices.push(start, a+1, a);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function joint(parent, name, x=0, y=0, z=0) {
  const pivot = new T.Group();
  pivot.name = name;
  pivot.position.set(x,y,z);
  parent.add(pivot);
  return pivot;
}

// Small contact shadow for the level's flat floors, without shadow maps.
export function footing(root) {
  const geometry = new T.PlaneGeometry(1.15,.78).rotateX(-Math.PI/2);
  const data = new Uint8Array(64*64*4);
  for(let i=0;i<64*64;i++) {
    const x=((i%64)-31.5)/32, z=(Math.floor(i/64)-31.5)/32;
    data[4*i+3]=Math.round(184*Math.max(0,1-x*x-z*z)**3);
  }
  const map = new T.DataTexture(data,64,64);
  map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  const shadow = new T.Mesh(geometry,new T.MeshBasicMaterial({
    map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,
  }));
  shadow.name="contact";
  shadow.position.y=.012;
  root.add(shadow);
}

// Shared between the first-person body and remote players, who face -Z.
export function legsFor(root) {
  const dir = -1, length = .39, ankle = .08, hipY = length*2 + ankle;
  const leather = 0x493732;
  const denim=new T.SkinnedMesh(unpackMesh(data.jeans),new T.MeshLambertMaterial({vertexColors:true}));
  denim.name="jeans";
  denim.frustumCulled=false;
  root.add(denim);
  const bones=[];
  function jointBone(parent,name,x,y,z) {
    const bone=new T.Bone();
    bone.name=name;
    bone.position.set(x,y,z);
    bones.push(bone);
    parent.add(bone);
    return bone;
  }
  jointBone(root,"waist",0,hipY,.065);
  const legs = [-1,1].map(side => {
    const hip = jointBone(root, 'hip', side * .1, hipY, .065);
    const knee = jointBone(hip, 'knee', 0,-length,0);
    const foot = joint(knee, 'ankle', 0,-length);
    const shoe = assembly();
    shoe.piece(form([[-.08,.074,.144,0,dir*.061],[-.069,.076,.148,0,dir*.061],
      [-.05,.074,.146,0,dir*.061]],16,.68),0x18191a,0,0,0);
    shoe.piece(form([[-.052,.073,.143,0,dir*.061],[-.023,.072,.139,0,dir*.06],
      [-.006,.069,.125,0,dir*.052],[.016,.065,.093,0,dir*.025],
      [.052,.062,.072],[.086,.059,.068]],16,.78),leather,0,0,0);
    for (let i=0;i<3;i++)
      shoe.box(.088,.008,.012,0x756451,0,.02-.008*i,dir*(.086+.016*i));
    // A relaxed stance with the toes slightly turned out.
    const boot = shoe.finish();
    boot.rotation.y = -side*.13;
    foot.add(boot);
    return {hip,knee,foot,side};
  });
  root.updateMatrixWorld(true);
  denim.bind(new T.Skeleton(bones));
  return (phase, gait, forward=gait, lateral=0) => {
    const speed = Math.max(1,Math.hypot(forward,lateral));
    forward /= speed;
    lateral /= speed;
    for (const {hip,knee,foot,side} of legs) {
      // Swing travels from back to front. Lower the hip on the stance
      // side to keep the sole planted even at the ends of the stride.
      const stride = side * Math.sin(phase);
      const air = Math.max(0,side * Math.cos(phase)) ** 2 * gait;
      const sweep = stride * forward * .52;
      const roll = stride * lateral * .35 + side*.059*(1-.65*gait);
      const bend = .11 + .46 * air;
      hip.position.y = ankle + 2*length*Math.cos(sweep)*Math.cos(.11)*Math.cos(roll);
      hip.rotation.set(-dir*(sweep + bend),0,roll,"ZXY");
      knee.rotation.x = dir * 2*bend;
      foot.quaternion.copy(hip.quaternion).multiply(knee.quaternion).invert();
    }
  };
}
