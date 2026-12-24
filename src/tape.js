import * as T from "three";

// The recording covers the camera image. The HUD stays on top of the tape.
export function createTapePass(renderer, renderWorld) {
  const target = new T.WebGLRenderTarget(1, 1);
  target.texture.colorSpace = T.SRGBColorSpace;
  const size = new T.Vector2();
  const uniforms = {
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
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 uvTape;
      void main(){ uvTape=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `
      uniform sampler2D recording;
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
        vec2 cell=floor(uvTape/pixel);
        float grain=noise(cell+vec2(frame*43.,frame*7.));
        float scan=.97+.03*cos(3.14159*cell.y);
        float contact=1.-smoothstep(.002,.019,uvTape.y);
        float dropout=contact*step(.78,noise(vec2(floor(cell.x/23.),frame+cell.y)));
        vec3 tape=gl_FragColor.rgb*scan+(grain-.5)*mix(.082,.16,damage)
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
    renderer.setRenderTarget(target);
    renderWorld();
    renderer.setRenderTarget(null);
    renderer.render(screen, camera);
  }
}
