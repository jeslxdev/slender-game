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
  const { enemy, pose } = createSlender();
  const head = enemy.getObjectByName("head");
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
    pose(0,0,clock*1.75,1);
    head.rotation.set(.035+.14*tilt-.28*lunge,.16-.25*tilt,-.04+.36*tilt-.5*lunge);
    // The tilt starts at the base of the neck.
    head.position.x = -.125*Math.sin(head.rotation.z);
    head.position.z = .032+.114*Math.sin(head.rotation.x);
    enemy.rotation.y = portrait ? -.09 : .09*(1-lunge);
    camera.aspect = portrait ? 1 : renderer.domElement.width/renderer.domElement.height;
    camera.fov = portrait ? 50 : 59-11*lunge-7*creep;
    const dist = portrait ? 1.03 : reduced ? .95 : 1.9-.44*tilt-.88*lunge-.19*creep;
    camera.position.set(0,portrait ? 2.22 : 1.72+.49*lunge,dist);
    camera.lookAt(0,portrait ? 2.1 : 1.94+.26*lunge+.03*creep,0);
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
