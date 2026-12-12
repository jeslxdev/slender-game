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
  };
  const material = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 uvTape;
      void main(){ uvTape=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: `
      uniform sampler2D recording;
      uniform float elapsed, reduced, captured, proximity, aspect, echo;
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
        float breakup=mix(.56*proximity,1.,captured*smoothstep(.80,1.16,elapsed));
        gl_FragColor=vec4(mix(tape,vec3(.08+grain*.60)*scan,breakup),1.);
      }`,
  });
  const screen = new T.Scene();
  screen.add(new T.Mesh(new T.PlaneGeometry(2, 2), material));
  const camera = new T.Camera();
  return function renderTape(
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
  };
}
