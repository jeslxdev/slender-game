import * as T from "three";
import { createSlender } from "./slender.js";
import { createTapePass } from "./tape.js";

const cutAt = 1.68;
const endAt = 2.16;
const stages = new WeakMap();

// Keep this shot independent of level fog, walls and other players. The rig
// and render target are made once on first contact, then reused on retry.
function captureStage(renderer) {
  if (stages.has(renderer)) return stages.get(renderer);
  const scene = new T.Scene();
  scene.background = new T.Color(0x536361);
  const camera = new T.PerspectiveCamera(50,1,.025,10);
  const { enemy, seize, head } = createSlender();
  const face = new T.Vector3();
  const rim = new T.DirectionalLight(0xa6e8ea,3.1);
  rim.position.set(-2,2,-2);
  const side = new T.DirectionalLight(0xbc735d,.72);
  side.position.set(3,1,.3);
  scene.add(enemy,rim,side,new T.AmbientLight(0xb6cbcc,.28));
  const pass = createTapePass(renderer,()=>renderer.render(scene,camera));
  const still = document.createElement("canvas");
  still.className = "last-frame";
  still.setAttribute("aria-hidden","true");

  function shot(t, reduced, portrait=false) {
    const frozen = reduced || portrait;
    const clock = frozen ? .51 : t;
    const tilt = T.MathUtils.smoothstep(clock,.18,.53);
    const lunge = T.MathUtils.smoothstep(clock,.62,.79);
    const creep = T.MathUtils.smoothstep(clock,.8,1.51);
    // The tilt, the lunge and the closing hands come from the Blender clip.
    seize(clock);
    enemy.rotation.y = portrait ? -.09 : .09*(1-lunge);
    camera.aspect = portrait ? 1 : renderer.domElement.width/renderer.domElement.height;
    camera.fov = portrait ? 50 : 59-11*lunge-7*creep;
    const dist = portrait ? 1.03 : reduced ? .95 : 1.9-.44*tilt-.88*lunge-.19*creep;
    // Follow the leaning head so the lens never cuts into the face.
    enemy.updateMatrixWorld(true);
    head.getWorldPosition(face);
    const near = portrait || reduced ? 1 : lunge;
    camera.position.set(face.x*near*.6,portrait ? face.y-.02 : T.MathUtils.lerp(1.72,face.y-.05,lunge),face.z+dist);
    camera.lookAt(face.x*near,portrait ? face.y-.13 : T.MathUtils.lerp(1.94,face.y-.03,lunge),face.z);
    camera.rotateZ(frozen ? 0 : -.075+.14*lunge+.012*Math.sin(t*34));
    camera.updateProjectionMatrix();
    pass(clock,frozen,true);
    if (portrait) {
      // The final frame is square so the result can reflow on rotation.
      still.width = still.height = Math.min(1200, Math.max(renderer.domElement.width,renderer.domElement.height));
      still.getContext("2d").drawImage(renderer.domElement,0,0,still.width,still.height);
    }
  }
  const stage = { shot, still };
  stages.set(renderer,stage);
  return stage;
}

export function playCapture(world, game, sound, done) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const { shot, still } = captureStage(world.renderer);
  // Prime the capture shaders before starting the synchronised audio clock.
  shot(0,reduced);
  const began = performance.now();
  sound.capture(cutAt);
  let raf;
  function frame(now) {
    const t = Math.max(0,(now-began)/1000);
    if (t >= endAt) {
      shot(.51,true,true);
      done(still);
      return;
    }
    if (t >= cutAt) game.classList.add("blackout");
    else shot(t,reduced);
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
