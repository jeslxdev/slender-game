import * as T from "three";

// Times are measured from contact. The sound envelope follows the same cut.
const snowAt = 1.16;
const cutAt = 1.68;
const endAt = 2.12;

const interference = `
  uniform sampler2D recording;
  uniform float elapsed;
  uniform float reduced;
  varying vec2 screenUV;

  float noise(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * .1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  void main() {
    vec2 uv = screenUV;
    float frame = floor(elapsed * mix(28., 6., reduced));
    float breakup = smoothstep(.8, ${snowAt.toFixed(2)}, elapsed);
    float row = floor(uv.y * 90.);
    float roll = 1. - smoothstep(.012, .085, abs(uv.y - fract(.84 - elapsed*.66)));
    float tracking = (noise(vec2(row, frame))-.5) * (.006 + .075*roll);
    uv.x += tracking * (1.-reduced);
    vec3 source = texture2D(recording, clamp(uv, 0., 1.)).rgb;
    gl_FragColor = vec4(source, 1.);
    #include <colorspace_fragment>
    float luma = dot(gl_FragColor.rgb, vec3(.299,.587,.114));
    vec3 tape = mix(gl_FragColor.rgb, vec3(luma), .82);
    float grain = noise(floor(gl_FragCoord.xy/1.6) + vec2(frame*43., frame*7.));
    float line = .94 + .06*sin(gl_FragCoord.y*2.1);
    float edge = 1.-.38*smoothstep(.15,.69,length(screenUV-.5));
    tape = (tape*line + (grain-.5)*.16 + roll*.055)*edge;
    vec3 snow = vec3(.08 + grain*.60) * line * edge;
    gl_FragColor = vec4(mix(tape, snow, breakup), 1.);
  }`;

export function playCapture(world, game, sound, done) {
  const { camera, enemy, renderer } = world;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const head = enemy.getObjectByName("head").getWorldPosition(new T.Vector3());
  const start = camera.position.clone();
  const startRotation = camera.quaternion.clone();
  const outward = start.clone().sub(head).setY(0);
  const distance = outward.length();
  if (distance < 0.01) camera.getWorldDirection(outward).setY(0).negate();
  outward.normalize();
  const end = head
    .clone()
    .addScaledVector(outward, Math.min(0.5, Math.max(0.3, distance)));
  end.y -= 0.07;

  const target = new T.WebGLRenderTarget(1, 1);
  const uniforms = {
    recording: { value: target.texture },
    elapsed: { value: 0 },
    reduced: { value: Number(reduced) },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 screenUV;
      void main(){ screenUV=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader: interference,
  });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  const screen = new T.Scene();
  screen.add(quad);
  const screenCamera = new T.Camera();
  const size = new T.Vector2();
  const began = performance.now();
  sound.capture(cutAt);

  function frame(now) {
    const t = Math.max(0, (now - began) / 1000);
    if (t >= cutAt) {
      game.classList.add("blackout");
      if (t >= endAt) {
        target.dispose();
        material.dispose();
        quad.geometry.dispose();
        done();
        return;
      }
    } else {
      const turn = reduced ? 1 : T.MathUtils.smoothstep(t, 0, 0.21);
      const approach = reduced ? 0.92 : T.MathUtils.smoothstep(t, 0.12, 0.72);
      camera.position.lerpVectors(start, end, approach);
      camera.lookAt(head);
      camera.quaternion.slerp(startRotation, 1 - turn);
      if (!reduced) camera.rotateZ(0.022 * Math.sin(t * 39) * turn);
      camera.fov = 68 - 18 * approach;
      camera.updateProjectionMatrix();
      renderer.getDrawingBufferSize(size);
      target.setSize(size.x, size.y);
      renderer.setRenderTarget(target);
      world.render();
      renderer.setRenderTarget(null);
      uniforms.elapsed.value = t;
      renderer.render(screen, screenCamera);
    }
    requestAnimationFrame(frame);
  }
  frame(began);
}
