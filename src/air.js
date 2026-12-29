import * as T from "three";
import {roadLights} from "./roadside.js";

// The cable ends match the insulators on the six Blender transformers.
export function powerLines(add, material) {
  for(let i=1; i<roadLights.length;i++){
    const left=roadLights[i-1], right=roadLights[i];
    for(const side of [-1,1]){
      const at = t => [left.x+(right.x-left.x)*t,
        5.91-(side>0?.73:.96)*4*t*(1-t),left.z+side*.93];
      for(let j=0;j<10;j++)add.limb(at(j/10),at((j+1)/10),.019,.019,material);
    }
  }
}

// World-anchored particles wrap around the eye and only catch the flashlight.
// Depth testing keeps them behind doors, walls and other scenery.
export function motes(scene, flash, origin, direction, rng, kind) {
  const random = rng(874);
  const forest = kind === "forest";
  const outside = forest || kind === "market";
  const geo = new T.BufferGeometry();
  const pos = Float32Array.from({length:(forest?290:460)*3},()=>random()*8);
  geo.setAttribute("position",new T.BufferAttribute(pos,3));
  const time = {value:0};
  const mat = new T.ShaderMaterial({
    uniforms:{time,flash,origin,direction,
      drift:{value:outside ? .32 : .073},
      tint:{value:new T.Color(forest ? 0xbfc9a2 : outside ? 0xc5d4db : 0xffdfac)}},
    vertexShader:`
      uniform float time,flash,drift;
      uniform vec3 origin,direction;
      varying float opacity;
      void main(){
        float seed=fract(position.x*3.419+position.y);
        float phase=time*(.32+.27*seed)+position.z;
        vec3 p=position+vec3(drift*(sin(phase)+time*.43),-.042*time*(.45+seed),.16*cos(phase));
        vec3 delta=mod(p-origin+4.,8.)-4.;
        float dist=length(delta);
        opacity=(.09+.16*seed)*flash*smoothstep(.84,.977,dot(normalize(delta),direction))*
          smoothstep(.17,.65,dist)*(1.-smoothstep(2.5,4.,dist));
        gl_Position=projectionMatrix*viewMatrix*vec4(origin+delta,1.);
        gl_PointSize=clamp((1.8+seed*3.)/max(.3,dist),1.,3.5);
      }`,
    fragmentShader:`
      uniform vec3 tint;
      varying float opacity;
      void main(){
        gl_FragColor=vec4(tint,opacity*(1.-smoothstep(.14,.5,length(gl_PointCoord-.5))));
      }`,
    transparent:true,depthWrite:false,blending:T.AdditiveBlending
  });
  const cloud = new T.Points(geo,mat);
  cloud.frustumCulled=false;
  scene.add(cloud);
  return (dt,reduce)=>{
    cloud.visible=flash.value>.015 && !reduce;
    if(cloud.visible)time.value+=dt;
  };
}
