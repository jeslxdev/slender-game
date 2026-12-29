import * as T from "three";

// Tint shadows independently from lamp highlights, in display space.
const grades = {
  office: [0xc9dfc7,0xfff4c8,.007],
  garage: [0x97bdd0,0xffd299,.009],
  market: [0x90b7e2,0xffdbb2,.008],
  forest: [0x8dcace,0xece6be,.007],
  snow:   [0x91afd9,0xe6edf8,.004],
};

// Radians per second, with a dead zone for breathing and footfalls.
export function turnBlur(out, yaw, pitch, dt, strength) {
  const dx=Math.atan2(Math.sin(yaw),Math.cos(yaw));
  const angle=Math.hypot(dx,pitch);
  if (!(dt>0) || dt>.12 || angle>.65 || angle<.0001 || !strength) return out.set(0,0);
  const speed=T.MathUtils.smoothstep(angle/dt, .78, 4.2);
  return out.set(dx,-pitch).multiplyScalar(9*strength*speed/angle);
}

// The recording covers the camera image. The HUD stays on top of the tape.
export function createTapePass(renderer, renderWorld, view, lamp, kind) {
  const [shadows,highlights,haze] = grades[kind] ?? grades.office;
  let strength=.45, last=NaN, yaw=0, pitch=0;
  const target = new T.WebGLRenderTarget(1, 1);
  target.texture.colorSpace = T.SRGBColorSpace;
  if (view) target.depthTexture = new T.DepthTexture(1,1);
  const size = new T.Vector2();
  const uniforms = {
    ...(lamp && {flashPower: lamp.flashPower, flashDirection: lamp.flashDirection}),
    depthMap: {value:target.depthTexture},
    shadows: {value:new T.Color(shadows).convertLinearToSRGB()},
    highlights: {value:new T.Color(highlights).convertLinearToSRGB()},
    density: {value:haze},
    blurPixels: {value:new T.Vector2()},
    offsetEye: {value:new T.Vector3()},
    viewRotation: {value:new T.Matrix3()},
    frustum: {value:new T.Vector4()},
    recording: { value: target.texture },
    elapsed: { value: 0 },
    reduced: { value: 0 },
    captured: { value: 0 },
    echo: { value: 0 },
    proximity: { value: 0 },
    aspect: { value: 1 },
    light: { value: 1 },
  };
  const material = new T.ShaderMaterial({
    defines: view ? { FIELD_CAMERA: 1 } : {},
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 uvTape;
      void main(){ uvTape=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `
      uniform sampler2D recording;
      #ifdef FIELD_CAMERA
        uniform sampler2D depthMap;
        uniform vec3 offsetEye, flashDirection, shadows, highlights;
        uniform float flashPower, density;
        uniform mat3 viewRotation;
        uniform vec4 frustum;
        uniform vec2 blurPixels;
        // Integrate along the eye ray, stopping at the first opaque surface.
        // The lamp is offset from the camera, so the cone moves with the hand.
        float shaft(vec2 uv) {
          float depth=texture2D(depthMap,uv).r;
          float z=frustum.z/(1.-depth*frustum.w);
          vec3 ray=viewRotation*vec3((uv*2.-1.)*frustum.xy,-1.);
          float stepLength=min(z,11.)*.2;
          vec3 stride=ray*stepLength;
          vec3 point=offsetEye+.5*stride;
          float sum=0.;
          for (int i=0;i<5;i++){
            float d2=dot(point,point);
            float cone=dot(point,flashDirection)*inversesqrt(max(.0001,d2));
            sum+=smoothstep(.88,.996,cone)*smoothstep(.04,.38,d2)/(1.+.095*d2);
            point+=stride;
          }
          return sum*stepLength*density*flashPower;
        }
      #endif
      uniform float elapsed, reduced, captured, proximity, aspect, echo, light;
      varying vec2 uvTape;
      float noise(vec2 p) {
        vec3 q=fract(vec3(p.xyx)*.1031);
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      void main() {
        vec2 uv=uvTape;
        float damage=max(captured,proximity);
        float time=elapsed*(1.-reduced);
        float frame=floor(time*24.);
        vec2 pixel=vec2(1./(480.*aspect),1./480.);
        float roll=1.-smoothstep(.0,.026,abs(uv.y-fract(.84-time*mix(.18,.66,damage))));
        float row=floor(uv.y*140.);
        float pull=(noise(vec2(row,frame))-.5)*roll*(1.-reduced);
        uv.x+=pull*mix(.014,.075,damage);
        uv.x+=(noise(vec2(row,frame))-.5)*.009*proximity*(1.-reduced);
        vec3 base=texture2D(recording,uv).rgb;
        #ifdef FIELD_CAMERA
          if (dot(blurPixels,blurPixels)>.01 && reduced<.5 && captured<.5) {
            vec2 drag=blurPixels*pixel*(.28+1.35*length(uv-.5));
            base=.54*base+.29*texture2D(recording,uv+drag*.45).rgb
                         +.17*texture2D(recording,uv+drag).rgb;
          }
          if (flashPower>.01 && captured<.5)
            base+=vec3(1.,.90,.71)*shaft(uv)*(.31+base*.45);
        #endif
        if (echo > 0. && reduced < .5) {
          vec2 offset = vec2(.026 * sin(time * 3.1), .008) * echo;
          base = mix(base, texture2D(recording, uv + offset).rgb, echo * .33);
        }
        // The chroma signal trails horizontally behind the sharper luminance.
        vec3 trail=texture2D(recording,uv-vec2(3.*pixel.x,0.)).rgb;
        vec3 weights=vec3(.299,.587,.114);
        float luminance=dot(base,weights);
        vec3 chroma=mix(base-luminance,trail-dot(trail,weights),.45);
        gl_FragColor=vec4(max(vec3(0.),luminance+chroma*mix(.86,.18,damage)),1.);
        #include <colorspace_fragment>
        #ifdef FIELD_CAMERA
          if (captured<.5) {
            vec3 rgb=gl_FragColor.rgb;
            float luma=dot(rgb,weights);
            float toe=1.-smoothstep(.045,.42,luma);
            vec3 tint=mix(shadows,highlights,smoothstep(.10,.52,luma));
            rgb=mix(vec3(luma),rgb,.88+.12*smoothstep(.2,.6,luma));
            rgb*=mix(vec3(1.),tint,.46+.21*toe);
            rgb+=shadows*toe*.026;
            gl_FragColor.rgb=rgb*(.91+.16*smoothstep(.18,.77,luma));
          }
        #endif
        vec2 cell=floor(uvTape/pixel);
        float grain=noise(cell+vec2(frame*43.,frame*7.));
        float scan=.97+.03*cos(3.14159*cell.y);
        float contact=1.-smoothstep(.002,.019,uvTape.y);
        float dropout=contact*step(.78,noise(vec2(floor(cell.x/23.),frame+cell.y)));
        vec3 tape=gl_FragColor.rgb*scan+(grain-.5)*mix(.057,.16,damage)
                  +roll*.026+dropout*.15;
        if (captured > .5) {
          // Damaged oxide, tracking slip and a cool silver image with red bleed.
          float surge = smoothstep(.59,.72,elapsed)*(1.-smoothstep(.76,1.02,elapsed))*(1.-reduced);
          float lines = noise(vec2(floor(uv.y*67.),frame));
          float seam = step(.95,lines)*(1.-reduced);
          float split = .004 + .014*surge + .047*seam;
          float ghost = dot(weights,texture2D(recording,uv+vec2(split/aspect,0.)).rgb);
          float density = dot(tape,weights);
          vec3 silver = mix(vec3(.003,.008,.011),vec3(.43,.56,.56),smoothstep(.035,.51,density));
          silver = mix(silver,vec3(.95,.94,.82),smoothstep(.54,.93,density));
          silver.r += (sqrt(ghost)-density)*.52 + seam*.065;
          vec2 gate = (uvTape-.5)*vec2(min(aspect,1.36),1.);
          float vignette = 1.-.92*smoothstep(.19,.69,length(gate));
          float scratch = step(.997,noise(vec2(cell.x,floor(frame/6.))))*step(.38,noise(floor(cell/9.)));
          tape = silver*vignette + (grain-.5)*.092 + scratch*.12;
          tape *= .93 + .07*cos(cell.y*3.14159);
          float tear = smoothstep(1.37,1.62,elapsed)*(1.-reduced);
          tape = mix(tape,vec3(.04+grain*.35)*scan,tear);
          gl_FragColor=vec4(tape,1.);
          return;
        }
        // Keep the centre readable. The edges close in as the signal breaks up.
        vec2 edge = (uvTape - .5) * vec2(1.06, 1.);
        float falloff = smoothstep(.19, .68, length(edge));
        tape *= 1. - falloff * (.33 + .32 * proximity);
        tape = pow(max(tape, vec3(0.)), vec3(1./light));
        float breakup=.56*proximity;
        gl_FragColor=vec4(mix(tape,vec3(.08+grain*.60)*scan,breakup),1.);
      }`,
  });
  const screen = new T.Scene();
  screen.add(new T.Mesh(new T.PlaneGeometry(2, 2), material));
  const camera = new T.Camera();
  // Brilho escolhido nas opções: clareia as sombras sem estourar as luzes.
  renderTape.brightness = value => (uniforms.light.value = value);
  renderTape.blur = value => { strength = value; };
  return renderTape;
  function renderTape(
    elapsed,
    reduced,
    captured = false,
    proximity = 0,
    echo = 0,
  ) {
    renderer.getDrawingBufferSize(size);
    target.setSize(size.x, size.y);
    uniforms.elapsed.value = elapsed;
    uniforms.reduced.value = Number(reduced);
    uniforms.captured.value = Number(captured);
    uniforms.echo.value = echo;
    uniforms.proximity.value = proximity;
    uniforms.aspect.value = size.x / size.y;
    const previous=renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(target);
      renderWorld();
    } finally {
      renderer.setRenderTarget(previous);
    }
    if (view) {
      const rotation = view.rotation;
      turnBlur(uniforms.blurPixels.value,rotation.y-yaw,rotation.x-pitch,elapsed-last,
        reduced || captured || !Number.isFinite(last) ? 0 : strength);
      yaw=rotation.y;
      pitch=rotation.x;
      last=elapsed;
      uniforms.offsetEye.value.subVectors(view.position,lamp.lampOrigin.value);
      uniforms.viewRotation.value.setFromMatrix4(view.matrixWorld);
      const p=view.projectionMatrix.elements;
      uniforms.frustum.value.set(1/p[0],1/p[5],view.near,1-view.near/view.far);
    }
    renderer.render(screen, camera);
  }
}
