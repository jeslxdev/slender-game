import * as T from "three";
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

export function oval(x, y, z, sides=12) {
  return new T.SphereGeometry(1, sides, 8).scale(x,y,z);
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

// Shared between the first-person body, remote players and the pursuer.
// The last faces of each section overlap inside the next joint.
export function legsFor(root, pursuer=false) {
  const dir = pursuer ? 1 : -1;
  const pants = pursuer ? 0x24252c : 0x3c4144;
  const trim = pursuer ? 0x181920 : 0x2c3032;
  const leather = pursuer ? 0x202125 : 0x3c3028;
  const length = pursuer ? .57 : .39;
  const ankle = .08, hipY = length * 2 + ankle - .01;
  const waist = new T.Mesh(form([
    [-.126,.118,.076],[-.093,.173,.104],[-.019,.188,.119],[.094,.165,.114]
  ],16,.82),new T.MeshLambertMaterial({color:pants}));
  waist.name = "waist";
  waist.position.set(0,hipY,pursuer ? 0 : .065);
  root.add(waist);
  const legs = [-1,1].map(side => {
    const hip = joint(root, 'hip', side * (pursuer ? .114 : .1), hipY, pursuer ? 0 : .065);
    const knee = joint(hip, 'knee', 0,-length);
    const foot = joint(knee, 'ankle', 0,-length);
    const thigh = assembly(), calf = assembly(), shoe = assembly();
    thigh.piece(form([
      [-length-.042,.041,.052],[-length,.068,.072],
      [-length+.038,.072,.077],[-length+.061,.068,.074],
      [-length*.55,.081,.092],[-.09,.095,.106],[.012,.092,.102],[.062,.068,.073],[.077,.034,.044]
    ],12,.87),pants,0,0,0);
    if (!pursuer) {
      thigh.piece(form([[-.289,.024,.062],[-.28,.034,.076],[-.152,.031,.076]],
        12,.55),pants,.081*side,0,0);
      thigh.piece(form([[-.333,.083,.091],[-.297,.089,.097]],12),trim,0,0,0);
      calf.piece(form([[-.305,.066,.073],[-.191,.073,.085]],12),0x25292a,0,0,0);
      calf.piece(form([[-.23,.072,.084],[-.205,.074,.086]],12),0xcdbd8f,0,0,0);
      calf.piece(oval(.067,.085,.031),0x24292a,0,-.022,-.066);
      thigh.box(.052,.035,.161,trim,.091*side,-.165,0);
    }
    calf.piece(form([
      [-length+.005,.058,.067],[-length+.034,.066,.071],
      [-length+.06,.053,.059],[-length+.09,.06,.067],
      [-length+.115,.054,.061],[-length*.42,.066,.08,0,-dir*.009],
      [-.08,.064,.068],[-.04,.072,.079],[-.016,.066,.072],
      [.012,.068,.071],[.047,.043,.046]
    ],12,.87),pants,0,0,0);
    shoe.piece(form([[-.08,.074,.144,0,dir*.061],[-.069,.076,.148,0,dir*.061],
      [-.05,.074,.146,0,dir*.061]],16,.68),0x18191a,0,0,0);
    shoe.piece(form([[-.052,.073,.143,0,dir*.061],[-.023,.072,.139,0,dir*.06],
      [-.006,.069,.125,0,dir*.052],[.016,.065,.093,0,dir*.025],
      [.052,.062,.072],[.086,.059,.068]],16,.78),leather,0,0,0);
    if (!pursuer) for (let i=0;i<3;i++)
      shoe.box(.088,.008,.012,0x756451,0,.02-.008*i,dir*(.086+.016*i));
    if (!pursuer) {
      // A relaxed stance with the toes slightly turned out.
      const boot = shoe.finish();
      boot.rotation.y = -side*.13;
      foot.add(boot);
    } else foot.add(shoe.finish());
    hip.add(thigh.finish());
    knee.add(calf.finish());
    return {hip,knee,foot,side};
  });
  return (phase, gait, forward=gait, lateral=0) => {
    const speed = Math.max(1,Math.hypot(forward,lateral));
    forward /= speed;
    lateral /= speed;
    for (const {hip,knee,foot,side} of legs) {
      // Swing travels from back to front. Lower the hip on the stance
      // side to keep the sole planted even at the ends of the stride.
      const stride = side * Math.sin(phase);
      const air = Math.max(0,side * Math.cos(phase)) ** 2 * gait;
      const sweep = stride * forward * (pursuer ? .47 : .52);
      const roll = stride * lateral * .35 + (pursuer ? 0 : side*.059*(1-.65*gait));
      const bend = .11 + .46 * air;
      hip.position.y = ankle + 2*length*Math.cos(sweep)*Math.cos(.11)*Math.cos(roll);
      hip.rotation.set(-dir*(sweep + bend),0,roll,"ZXY");
      knee.rotation.x = dir * 2*bend;
      foot.quaternion.copy(hip.quaternion).multiply(knee.quaternion).invert();
    }
  };
}

// Local forward is -Z. Only remote players wear a head and pack, keeping
// the first-person camera free to look straight down.
export function fieldJacket(color, remote=false) {
  const jacket = assembly(), seam = 0x303530, tab = 0xb5a57b;
  jacket.piece(form([
    [0,.181,.124],[.014,.202,.138],[.043,.204,.141],
    [.056,.194,.135],[.071,.207,.143],[.094,.2,.14],
    [.181,.18,.129],[.238,.186,.138],[.258,.179,.132],
    [.317,.203,.144],[.393,.223,.155],[.453,.222,.146],
    [.49,.19,.126],[.523,.127,.107],[.54,.094,.094]
  ],20,.89),color,0,0,0);
  jacket.piece(form([[.488,.148,.119],[.538,.13,.118],[.568,.115,.109]]),
    seam,0,0,0);
  jacket.piece(form([[.03,.006,.005,0,-.142],[.204,.006,.005,0,-.133],
    [.397,.006,.005,0,-.156],[.51,.006,.005,0,-.114]],8),seam,0,0,0);
  jacket.box(.012,.029,.009,tab,0,.434,-.155);
  for (const side of [-1,1]) {
    const pocket = form([[.277,.043,.012],[.29,.053,.021],
      [.365,.054,.022],[.38,.05,.016]],12,.45);
    const flap = form([[.35,.051,.024],[.355,.056,.026],[.382,.056,.022]],12,.4);
    jacket.piece(pocket.rotateY(-side*.24),color,.087*side,0,-.134);
    jacket.piece(flap.rotateY(-side*.24),seam,.087*side,0,-.135);
    jacket.piece(oval(.006,.006,.005,8),tab,.083*side,.364,-.16);
  }
  // The right hip pouch is the target used by the stow animation.
  jacket.piece(form([[.027,.043,.032],[.047,.06,.045],
    [.18,.058,.043],[.202,.055,.038]],16,.58),color,.145,0,-.118);
  jacket.piece(form([[.181,.06,.047],[.211,.061,.047],[.218,.053,.039]],16,.58),
    seam,.145,0,-.118);
  jacket.box(.023,.048,.01,tab,.145,.183,-.165);
  jacket.piece(form([[.207,.186,.139],[.235,.19,.142]],20,.89),0xf2e2ba,0,0,0);
  jacket.piece(form([[.068,.21,.146],[.105,.204,.145]],20,.89),0x272c2f,0,0,0);
  jacket.box(.074,.044,.02,0x878c81,0,.085,-.147);
  jacket.box(.05,.025,.022,0x232626,0,.085,-.15);
  if (remote) {
    const pack=0x424748;
    jacket.piece(new T.CylinderGeometry(.074,.074,.405,18),0x676850,0,.445,.216,0,Math.PI/2);
    for(const s of [-1,1]){
      jacket.piece(new T.CylinderGeometry(.078,.078,.035,16),0x242529,s*.113,.445,.216,0,Math.PI/2);
      jacket.piece(new T.CylinderGeometry(.047,.047,.25,14),0x636e71,s*.19,.217,.193);
      jacket.piece(new T.CylinderGeometry(.048,.048,.034,14),0xcd8c32,s*.19,.306,.193);
      jacket.piece(new T.CylinderGeometry(.029,.04,.03,14),0x202322,s*.19,.35,.193);
    }
    jacket.box(.104,.089,.015,0x983d28,0,.155,.32);
    jacket.box(.022,.064,.016,0xf7eed1,0,.155,.323);
    jacket.box(.068,.021,.017,0xf7eed1,0,.155,.323);
    jacket.piece(form([[.048,.129,.061],[.078,.162,.093],[.372,.167,.093],
      [.448,.14,.084],[.47,.094,.07]],16,.58),pack,0,0,.187);
    jacket.piece(form([[.079,.12,.031],[.102,.139,.045],[.218,.135,.042],
      [.236,.112,.035]],16,.58),seam,0,0,.274);
    jacket.box(.22,.017,.012,tab,0,.306,.283);
    jacket.box(.111,.044,.015,seam,0,.388,.283);
    for (const side of [-1,1]) {
      jacket.piece(form([[.134,.023,.021,0,-.076],[.27,.022,.021,0,-.12],
        [.44,.024,.023,0,-.12],[.493,.023,.023,0,-.087],
        [.53,.022,.026,0,-.026]],10,.64),seam,side*.138,0,0);
      jacket.piece(form([[.124,.021,.024,0,.277],[.235,.021,.022,0,.282],
        [.392,.021,.02,0,.256],[.488,.021,.023,0,.133],[.53,.022,.026,0,.012]],
        10,.64),seam,side*.095,0,0);
      jacket.box(.047,.053,.016,0x232625,side*.095,.222,.309);
      jacket.box(.03,.011,.016,tab,side*.095,.219,.315);
    }
  }
  const mesh=jacket.finish();
  mesh.name='field-jacket';
  return mesh;
}

export function sleeve(upper) {
  // Normalized along Y for the two segments of the arm solver.
  return form(upper ? [
    [-.64,.028,.028],[-.55,.06,.061],[-.455,.067,.072],[-.36,.064,.066],
    [-.31,.076,.074],[-.24,.07,.072],[.04,.079,.081],[.27,.09,.093],
    [.419,.089,.09],[.57,.069,.072],[.671,.029,.031]
  ] : [
    [-.48,.039,.04],[-.399,.043,.043],[-.37,.056,.054],
    [-.314,.058,.054],[-.273,.05,.05],[-.213,.056,.057],
    [-.151,.053,.057],[.152,.067,.07],[.272,.066,.069],
    [.354,.061,.064],[.406,.069,.072],[.496,.065,.067],[.59,.044,.046]
  ],14);
}
