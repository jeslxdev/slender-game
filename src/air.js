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
export function motes(scene, flash, origin, direction, rng, forest) {
  const random = rng(874);
  const geo = new T.BufferGeometry();
  const pos = Float32Array.from({length:(forest?290:460)*3},()=>random()*8);
  geo.setAttribute("position",new T.BufferAttribute(pos,3));
  const time = {value:0};
  const mat = new T.ShaderMaterial({
    uniforms:{time,flash,origin,direction},
    vertexShader:`
      uniform float time,flash;
      uniform vec3 origin,direction;
      varying float opacity;
      void main(){
        vec3 p=position+vec3(.18*sin(time*.47+position.y),-.053*time,.1*cos(time+position.x));
        vec3 delta=mod(p-origin+4.,8.)-4.;
        float dist=length(delta);
        opacity=.35*flash*smoothstep(.84,.977,dot(normalize(delta),direction))*
          smoothstep(.17,.65,dist)*(1.-smoothstep(2.5,4.,dist));
        gl_Position=projectionMatrix*viewMatrix*vec4(origin+delta,1.);
        gl_PointSize=clamp(4./max(.3,dist),1.,4.);
      }`,
    fragmentShader:`
      varying float opacity;
      void main(){
        gl_FragColor=vec4(1.,.91,.69,opacity*(1.-smoothstep(.14,.5,length(gl_PointCoord-.5))));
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
