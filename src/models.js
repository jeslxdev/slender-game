import * as T from "three";
import { createSlender } from "./slender.js";
import { createPeers } from "./peers.js";

// Isolate the viewer from live AI, audio, networking and the level's tape pass.
export function inspectModels(dialog, host) {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  dialog.classList.add("models");
  host.innerHTML = `
    <div class="model-options">
      <button data-actor="both">Dupla</button>
      <button data-actor="enemy">Slender</button>
      <button data-actor="player">Sobrevivente</button>
    </div>
    <div class="model-stage"></div>
    <div class="model-tools">
      <button data-move="left" aria-label="Girar à esquerda">↶</button>
      <button data-move="right" aria-label="Girar à direita">↷</button>
      <button data-move="out" aria-label="Afastar">−</button>
      <button data-move="in" aria-label="Aproximar">+</button>
      <button data-move="play"></button>
      <button data-move="reset">Restaurar</button>
    </div>`;
  const stage = host.querySelector(".model-stage");
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-label","Modelos em 3D. Arraste para girar ou use os botões abaixo.");
  stage.append(canvas);
  const scene = new T.Scene(), camera = new T.OrthographicCamera(-1,1,1,-1,.01,30);
  const key = new T.DirectionalLight(0xffecd0,2.5);
  key.position.set(-3,4,4);
  const rim = new T.DirectionalLight(0xabe4ff,4);
  rim.position.set(3,3,-3);
  scene.add(key,rim,new T.HemisphereLight(0xfffaff,0xe2d2c1,1.35));
  const { enemy,pose } = createSlender();
  scene.add(enemy);
  const peers = createPeers(scene);
  peers.update("local",0,"",{x:0,z:0,yaw:Math.PI,light:true,alive:true});
  peers.animate(1);
  const player = peers.list.get("local");

  player.root.traverse(o => { if (o.isSprite) o.visible = false; });
  const play = host.querySelector('[data-move="play"]');
  const toggles = host.querySelectorAll("[data-actor]");
  let actor = "both", zoom = 1, yaw = 0, pitch = .08, time = 0, drag;
  let running = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  let frame = 0, previous = performance.now();
  function render(dt=0) {
    const both = actor === "both", survivor = actor === "player";
    const aspect = stage.clientWidth / Math.max(stage.clientHeight,1);
    const half = Math.max(survivor ? 1 : 1.68, (both ? 2.64 : survivor ? .52 : 2.15)/aspect)/zoom;
    camera.left = -half*aspect;
    camera.right = half*aspect;
    camera.top = half;
    camera.bottom = -half;
    camera.updateProjectionMatrix();
    const focus = Math.min(1, (zoom-1)/1.4);
    const center = survivor ? .9 + focus*.57 : 1.46 + focus*.61;
    camera.position.set(0,center + 8*Math.sin(pitch),8*Math.cos(pitch));
    camera.lookAt(0,center,0);
    enemy.visible = !survivor;
    enemy.position.x = both ? -.51 : 0;
    player.root.position.x = both ? 2.01 : 0;
    enemy.rotation.y = yaw;
    player.root.rotation.y = yaw+Math.PI-.16;
    pose(time*3, .28, time,.35);
    const angle=player.root.rotation.y;
    player.pose({x:player.root.position.x,y:0,z:0,yaw:angle,pitch:0,phase:time*3,gait:.31,
      velocityX:-1.3*Math.sin(angle),velocityZ:-1.3*Math.cos(angle),lift:.004*Math.sin(time*2),
      aspect:1.6,light:true,dt});
    player.root.visible=actor!=="enemy";
    renderer.render(scene,camera);
  }
  function resize() {
    if (!stage.clientWidth || !stage.clientHeight) return;
    renderer.setSize(stage.clientWidth,stage.clientHeight,false);
    render();
  }
  function tick(now) {
    const dt=Math.min(.075,(now-previous)/1000);
    time += dt;
    previous = now;
    render(dt);
    frame = requestAnimationFrame(tick);
  }
  function playback() {
    cancelAnimationFrame(frame);
    play.textContent = running ? "Pausar" : "Animar";
    previous = performance.now();
    if (running) frame = requestAnimationFrame(tick);
  }
  function select(name) {
    actor = name;
    zoom = 1;
    yaw = 0;
    pitch = .08;
    toggles.forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.actor===actor)));
    render();
  }
  function magnify(factor) {
    if (actor==="both" && factor>1) select("enemy");
    zoom = T.MathUtils.clamp(zoom*factor,1,3.4);
    render();
  }
  host.onclick = e=>{
    const {actor:choice,move} = e.target.dataset;
    if (choice) return select(choice);
    if (move==="reset") return select(actor);
    if (move==="in" || move==="out") return magnify(move==="in"?1.27:1/1.27);
    if (move==="play") { running=!running; playback(); }
    if (move==="left" || move==="right") yaw += move==="left" ? -.39 : .39;
    render();
  };
  canvas.onwheel = e=>{ e.preventDefault(); magnify(Math.exp(-e.deltaY*.001)); };
  canvas.onpointerdown = e=>{
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,yaw,pitch,id:e.pointerId};
  };
  canvas.onpointermove = e=>{
    if (drag?.id!==e.pointerId) return;
    yaw = drag.yaw + (e.clientX-drag.x)*.012;
    pitch = T.MathUtils.clamp(drag.pitch+(e.clientY-drag.y)*.006,-.48,.7);
    render();
  };
  canvas.onlostpointercapture = ()=>{ drag=null; };
  const observer = new ResizeObserver(resize);
  observer.observe(stage);
  dialog.addEventListener("close",()=>{
    cancelAnimationFrame(frame);
    observer.disconnect();
    scene.traverse(o=>{
      if(o.isMesh) o.geometry.dispose();
      o.skeleton?.dispose();
      o.material?.map?.dispose();
      o.material?.dispose();
    });
    renderer.dispose();
    renderer.forceContextLoss();
    dialog.classList.remove("models");
    host.replaceChildren();
  },{once:true});
  resize();
  select(stage.clientWidth<500 ? "enemy" : "both");
  playback();
}
