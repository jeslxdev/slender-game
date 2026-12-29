import * as T from "three";
import { noise } from "./relief.js";

// Linear half-float equirectangular panorama. The horizon meets exponential
// fog at the same colour. Keep the moon above display white before roll-off.
export function panorama(kind, fog) {
  const width = 512, height = 256;
  const pixels = new Uint16Array(width*height*4);
  const snow = kind === "snow";
  const moon = new T.Vector3(.68,.42,.60).normalize();
  const top = new T.Color(snow ? 0x536175 : kind === "forest" ? 0x0d1924 : 0x111a2e);
  const cloud = new T.Color(snow ? 0xabb7bc : 0x41576a);
  const color = new T.Color();
  for (let y=0; y<height; y++) {
    const v=(y+.5)/height, altitude=(v-.5)*Math.PI;
    const up=Math.sin(altitude), ring=Math.cos(altitude);
    const above=T.MathUtils.smoothstep(up,0,.24);
    for (let x=0; x<width; x++) {
      const u=(x+.5)/width, angle=(u-.5)*Math.PI*2;
      color.copy(fog);
      if (up>0) {
        const cosAngle=moon.y*up + ring*(moon.x*Math.cos(angle)+moon.z*Math.sin(angle));
        const d=Math.max(0,1-cosAngle);
        const cover=.53*noise(u,2*v,11)+.27*noise(u,2*v,26)+.14*noise(u,2*v,59)+.06*noise(u,2*v,113);
        const veil=T.MathUtils.smoothstep(cover,.26,.74);
        const halo=Math.exp(-d*15)*.15+Math.exp(-d*125)*.46;
        const craters=d<.001 ? noise(u,v,172) : 0;
        const disk=(1-T.MathUtils.smoothstep(d,.00056,.00085))*(snow ? .38 : 2.5)*(.45+.55*craters);
        color.lerp(top,above).lerp(cloud,above*veil*(.31+halo)*ring);
        const light=above*(disk+halo*(snow ? .12 : .31))*(1-.85*veil);
        color.r+=light*.75; color.g+=light*.87; color.b+=light;
      }
      const i=(y*width+x)*4;
      pixels[i]=T.DataUtils.toHalfFloat(color.r);
      pixels[i+1]=T.DataUtils.toHalfFloat(color.g);
      pixels[i+2]=T.DataUtils.toHalfFloat(color.b);
      pixels[i+3]=0x3c00;
    }
  }
  const sky=new T.DataTexture(pixels,width,height,T.RGBAFormat,T.HalfFloatType);
  sky.wrapS=T.RepeatWrapping;
  sky.magFilter=sky.minFilter=T.LinearFilter;
  sky.needsUpdate=true;
  return sky;
}

export function nightSky(scene, kind) {
  const exposure={value:1};
  const sky=new T.Mesh(new T.SphereGeometry(1,32,16),new T.ShaderMaterial({
    uniforms:{sky:{value:panorama(kind,scene.fog.color)},exposure},
    depthWrite:false,side:T.BackSide,
    vertexShader:`varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
      }`,
    fragmentShader:`varying vec3 ray;
      uniform float exposure;
      uniform sampler2D sky;
      void main(){
        vec3 dir=normalize(ray);
        vec2 coord=vec2(atan(dir.z,dir.x)*.15915494,asin(clamp(dir.y,-1.,1.))*.31830989)+.5;
        vec3 hdr=texture2D(sky,coord).rgb*exposure;
        gl_FragColor=vec4(hdr/(1.+max(vec3(0.),hdr-.45)),1.);
        #include <colorspace_fragment>
      }`,
  }));
  sky.frustumCulled=false;
  sky.layers.enable(1);
  sky.renderOrder=10;
  scene.add(sky);
  return on => { exposure.value=on ? 1 : .25; };
}

// Only the opaque shell, selected props and lamps appear in the reflection.
// Layer 1 never contains the floor that samples this target or the camera rig.
export function puddles(scene, camera, renderer, kind) {
  const target = new T.WebGLRenderTarget(256,144);
  target.texture.colorSpace=T.SRGBColorSpace;
  const below=new T.PerspectiveCamera();
  below.layers.set(1);
  const aim=new T.Vector3(), reflectedVP=new T.Matrix4();
  const reflectivity={value:0};
  let last=-Infinity, previousPower;
  function update(now, quality, power=true) {
    const {x,y,z}=camera.position;
    // The wet part of the highway ends at the back of the store.
    const outside=kind==="market" && (z>92 || (z>62 && (x>92 || x<5)));
    if (outside || quality<=.7 || camera.rotation.x>camera.fov*Math.PI/360 || y<=.05) {
      reflectivity.value=0;
      last=-Infinity;
      return;
    }
    // A breaker switch must invalidate the cached light immediately.
    if (power===previousPower && now-last < (quality<1 ? 125 : 65)) return;
    below.projectionMatrix.copy(camera.projectionMatrix);
    below.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    below.position.set(x,-y,z);
    camera.getWorldDirection(aim);
    aim.y*=-1;
    below.up.set(0,1,0).applyQuaternion(camera.quaternion);
    below.up.y*=-1;
    below.lookAt(aim.add(below.position));
    below.updateMatrixWorld();
    reflectedVP.multiplyMatrices(below.projectionMatrix,below.matrixWorldInverse);
    const previous=renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(target);
      renderer.render(scene,below);
      last=now;
      previousPower=power;
      reflectivity.value=1;
    } finally {
      renderer.setRenderTarget(previous);
    }
  }
  return {update, uniforms:{mirror:{value:target.texture}, reflectedVP:{value:reflectedVP}, reflectivity}};
}

// Thin foliage transmits a muted yellow-green backlight between the veins.
// Compose with the existing wind shader instead of replacing the animation.
export function leafScatter(material) {
  const sway = material.onBeforeCompile;
  material.onBeforeCompile=(shader,renderer)=>{
    sway.call(material,shader,renderer);
    shader.vertexShader="varying float transmission;\n"+shader.vertexShader.replace(
      "#include <project_vertex>",`
        #include <project_vertex>
        vec3 towardEye=normalize(cameraPosition-transformed);
        vec3 sun=normalize(vec3(.68,.42,.60));
        float wrap=clamp((.42+abs(dot(normal,sun)))/1.42,0.,1.);
        transmission=wrap*pow(max(0.,dot(-towardEye,sun)),3.);
      `);
    shader.fragmentShader="varying float transmission;\n"+shader.fragmentShader.replace(
      "#include <color_fragment>",`
        #include <color_fragment>
        float thin=1.-.65*diffuseColor.a;
        diffuseColor.rgb*=vec3(.82)+vec3(1.65,1.95,1.21)*transmission*thin;
      `);
  };
}
