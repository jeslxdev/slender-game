import * as T from "three";
import {unpackMesh} from "./figures.js";
import data from "./survivorData.js";

export const vector = (x,y,z) => new T.Vector3(x,y,z);
export function model(name) {
  const geo=unpackMesh(data[name],name==="sweater" ? .0001 : .00001);
  const metal=name==="case" || name==="lid";
  const mesh=new T.Mesh(geo,new T.MeshPhongMaterial({
    vertexColors:true,shininess:metal ? 42 : 8,specular:metal ? 0x665948 : 0x16100e,
  }));
  mesh.name=name;
  return mesh;
}

// Continuous cloth across the shoulder and elbow. Each pair of bones maps
// the bent rest sleeve to the current shoulder, elbow and wrist positions.
export function sweater(root, tint) {
  const cloth=new T.SkinnedMesh(unpackMesh(data.sweater),new T.MeshLambertMaterial({
    vertexColors:true,color:tint,
  }));
  cloth.name="sweater";
  root.add(cloth);
  const bones=["spine","upperL","lowerL","upperR","lowerR"].map(name=>{
    const bone=new T.Bone();
    bone.name=name;
    root.add(bone);
    return bone;
  });
  const down=vector(0,-1,0), delta=vector();
  function align(bone,a,b,length) {
    bone.position.copy(a);
    delta.subVectors(b,a);
    bone.scale.y=delta.length()/length;
    bone.quaternion.setFromUnitVectors(down,delta.normalize());
  }
  const arms=[-1,1].map((side,i)=>{
    const a=vector(.213*side,1.331,.065), b=vector((.272+.22*(1.331-1.04))*side,1.04,.065),
      c=vector((.29+.22*(1.331-.758))*side,.758,.065);
    const l1=a.distanceTo(b),l2=b.distanceTo(c);
    function move(shoulder,elbow,wrist) {
      align(bones[1+2*i],shoulder,elbow,l1);
      align(bones[2+2*i],elbow,wrist,l2);
    }
    move(a,b,c);
    return move;
  });
  root.updateMatrixWorld(true);
  cloth.bind(new T.Skeleton(bones));
  cloth.frustumCulled=false;
  return {arms,spine:bones[0]};
}

function fire(color, radius, height) {
  const mesh=new T.Mesh(new T.LatheGeometry([[0,0],[.72,.06],[1,.25],[.79,.49],
    [.41,.72],[.17,.91],[0,1]].map(([x,y])=>new T.Vector2(x*radius,y*height)),10),
    new T.MeshBasicMaterial({color,transparent:true,depthWrite:false,fog:false}));
  mesh.renderOrder=5;
  return mesh;
}

export function lighter(parent) {
  const grip=new T.Group(), wick=new T.Group(), lid=model("lid");
  grip.name="held-lighter";
  wick.name="wick";
  wick.position.set(-.007,.064,0);
  lid.position.set(-.020,.041,0);
  grip.add(model("hand"), model("case"), lid, wick);
  parent.add(grip);
  const flame=fire(0xff9b31,.0064,.037), core=fire(0xfff4b0,.004,.024);
  flame.material.opacity=.76;
  core.renderOrder=6;
  const base=fire(0x7398ff,.004,.008);
  base.renderOrder=7;
  wick.add(flame,core,base);
  // A small local halo, depth tested against the case and the world.
  const halo=new T.Mesh(new T.PlaneGeometry(.145,.145),new T.ShaderMaterial({
    uniforms:{gain:{value:1}},transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`varying vec2 p;
      void main(){p=uv-.5;vec4 v=modelViewMatrix*vec4(0.,.014,0.,1.);
        v.xy+=position.xy;gl_Position=projectionMatrix*v;}`,
    fragmentShader:`varying vec2 p; uniform float gain;
      void main(){float r=dot(p,p);gl_FragColor=vec4(1.,.39,.055,gain*.32*exp(-r*23.));}`,
  }));
  halo.renderOrder=8;
  wick.add(halo);
  let time=0;
  function update(open, power, dt, reduced) {
    lid.rotation.z=2.48*open;
    wick.visible=power>0 && open>.87;
    if(!wick.visible) return 0;
    if(!reduced) time+=dt;
    const flicker=reduced ? 0 : .066*Math.sin(13*time)+.042*Math.sin(21.3*time+.7)+.027*Math.sin(33*time);
    const level=power*(1+flicker);
    flame.scale.y=core.scale.y=.52+.48*level;
    flame.rotation.z=core.rotation.z=reduced ? 0 : .104*Math.sin(9*time)+flicker;
    halo.material.uniforms.gain.value=level;
    return level;
  }
  return {grip,wick,update};
}
