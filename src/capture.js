import * as T from "three";

// Times are measured from contact. The sound envelope follows the same cut.

const cutAt = 1.68;
const endAt = 2.12;

// Sangue na lente: respingos que escorrem, vinheta vermelha e um rabisco.
function gore(game, reduced) {
  const c = document.createElement("canvas");
  c.width = innerWidth; c.height = innerHeight;
  c.style.cssText = "position:fixed;inset:0;z-index:9999;pointer-events:none";
  document.body.append(c);
  const g = c.getContext("2d"), W = c.width, H = c.height;
  const drips = [];
  function splat(x, y, size) {
    g.fillStyle = "rgba(" + (90 + Math.random() * 50) + ",0,0,0.9)";
    g.beginPath(); g.arc(x, y, size, 0, 7); g.fill();
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * 7, d = size * (1 + Math.random() * 2.6), r = Math.random() * size * 0.28 + 1;
      g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r, 0, 7); g.fill();
    }
    for (let i = 0; i < 5; i++)
      drips.push({ x: x + (Math.random() - 0.5) * size * 1.6, y: y + size * 0.5, w: 2 + Math.random() * size * 0.18, v: 40 + Math.random() * 120 });
  }
  let last = performance.now(), splats = 0;
  return {
    update(t) {
      const now = performance.now(), dt = (now - last) / 1000; last = now;
      if (t > 0.55 && splats < (reduced ? 2 : 7) && Math.random() < 0.35) {
        splats++;
        splat(Math.random() * W, Math.random() * H * 0.7, 30 + Math.random() * 90);
      }
      g.fillStyle = "rgba(80,0,0,0.95)";
      for (const d of drips) {
        const ny = d.y + d.v * dt;
        g.fillRect(d.x - d.w / 2, d.y, d.w, ny - d.y + 1);
        d.y = ny; d.v *= 0.995; d.w *= 0.999;
      }
      const v = Math.min(1, t / 1.6);
      game.style.boxShadow = "inset 0 0 " + (120 + 180 * v) + "px rgba(120,0,0," + (0.5 + 0.4 * v) + ")";
    },
    scrawl() {
      g.globalCompositeOperation = "source-over";
      g.fillStyle = "rgba(10,0,0,0.85)"; g.fillRect(0, 0, W, H);
      g.font = "bold " + Math.round(H / 7) + "px serif"; g.textAlign = "center";
      g.fillStyle = "#6e0000";
      g.save(); g.translate(W / 2, H / 2); g.rotate(-0.06);
      g.fillText("ELE TE VIU", 0, 0); g.restore();
      for (let i = 0; i < 40; i++) g.fillRect(W / 2 - H / 2.4 + Math.random() * H / 1.2, H / 2 + 4, 2 + Math.random() * 4, Math.random() * H / 4);
    },
    remove() { c.remove(); game.style.boxShadow = ""; },
  };
}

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

  const blood = gore(game, reduced);
  const began = performance.now();
  sound.capture(cutAt);

  function frame(now) {
    const t = Math.max(0, (now - began) / 1000);
    if (t >= cutAt) {
      game.classList.add("blackout");
      if (!blood.done) { blood.done = true; blood.scrawl(); }
      if (t >= endAt + 0.9) {
        blood.remove();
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
      blood.update(t);
    }
    requestAnimationFrame(frame);
  }
  frame(began);
}
