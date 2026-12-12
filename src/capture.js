import * as T from "three";

// Times are measured from contact. The sound envelope follows the same cut.

const cutAt = 1.68;
const endAt = 2.12;

export function playCapture(world, game, sound, interference, gameTime, done) {
  const { camera, enemy } = world;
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

  const began = performance.now();
  sound.capture(cutAt);

  function frame(now) {
    const t = Math.max(0, (now - began) / 1000);
    if (t >= cutAt) {
      game.classList.add("blackout");
      if (t >= endAt) {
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
      world.pose(0, 0, gameTime + t, 1);
      world.renderTape(t, reduced, true, interference);
    }
    requestAnimationFrame(frame);
  }
  frame(began);
}
