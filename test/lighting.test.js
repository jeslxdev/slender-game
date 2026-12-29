import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { bakeContacts, noise, relief } from "../src/relief.js";
import { panorama, puddles } from "../src/night.js";
import { createTapePass, turnBlur } from "../src/tape.js";
import { clean } from "../src/settings.js";

test("ruído periódico e mapas de relevo lineares, estáveis entre partidas", () => {
  for (const u of [-.125, 0, .25, .5, .875])
    assert.equal(noise(u,.25,9),noise(u+1,1.25,9));
  const pixels=new Uint8Array(32*32*4).fill(110);
  const map=relief(pixels,32);
  const bytes=map.image.data;
  assert.deepEqual(bytes,relief(pixels,32).image.data);
  assert.equal(map.colorSpace,T.NoColorSpace);
  assert.equal(map.wrapT,T.RepeatWrapping);
  for (const channel of [0,1,2,3]) {
    const samples=bytes.filter((_,i)=>i%4===channel);
    assert.ok(Math.max(...samples)>Math.min(...samples));
  }
});

test("sombras de contato ficam junto ao objeto e ignoram marcas no chão", () => {
  const pillar=new T.BoxGeometry(.6,2,.6).translate(2,1,2);
  const stripe=new T.BoxGeometry(1,.01,1).translate(5,.005,2);
  const tex=bakeContacts(new Map([[{},[pillar,stripe]]]),6,4);
  const at=x=>tex.image.data[10*30+x];
  assert.ok(at(10)<at(12) && at(12)<at(17));
  assert.equal(at(25),255);
});

test("céu noturno em HDR com horizonte na cor da névoa", () => {
  const fog=new T.Color(0x121620);
  const {image,type}=panorama("market",fog);
  assert.equal(type,T.HalfFloatType);
  const horizon=(image.height/2)*image.width*4;
  assert.ok(Math.abs(T.DataUtils.fromHalfFloat(image.data[horizon])-fog.r)<.0001);
  assert.ok(image.data.some(v=>T.DataUtils.fromHalfFloat(v)>1));
});

test("reflexo espelha a câmera, restaura o alvo da fita e desliga sob carga", () => {
  const camera=new T.PerspectiveCamera(65,16/9,.05,40);
  camera.position.set(2,1.6,8);
  camera.lookAt(2,0,3);
  const tape={}, scene=new T.Scene();
  let target=tape, draws=0;
  const renderer={
    getRenderTarget:()=>target,
    setRenderTarget:t=>{target=t;},
    render(s,c){
      assert.equal(s,scene);
      assert.equal(c.position.y,-1.6);
      assert.equal(c.layers.mask,2);
      assert.notEqual(target,tape);
      draws++;
    }
  };
  const mirror=puddles(scene,camera,renderer,"garage");
  mirror.update(0,1);
  mirror.update(10,1);
  assert.equal(draws,1);
  assert.equal(target,tape);
  const point=new T.Vector3(2,0,3).applyMatrix4(mirror.uniforms.reflectedVP.value);
  assert.ok(Math.hypot(point.x,point.y)<1e-6);
  mirror.update(11,1,false);
  assert.equal(draws,2);
  mirror.update(125,.7,false);
  assert.equal(mirror.uniforms.reflectivity.value,0);
  assert.equal(draws,2);
});

test("desfoque só em giros rápidos e sem saltos ao cruzar ±π", () => {
  const blur=(yaw,dt=.016,k=1)=>turnBlur(new T.Vector2(),yaw,0,dt,k).length();
  assert.equal(blur(.005),0);
  assert.equal(blur(2*Math.PI-.001),0);
  assert.equal(blur(.28,.4),0);
  assert.equal(blur(.1,.016,0),0);
  assert.ok(blur(.1)>0 && blur(.1)<=9);
  assert.equal(clean({blur:0}).blur,0);
  assert.equal(clean({blur:400}).blur,100);
});

test("a fita restaura o destino anterior se falhar a renderização do mapa", () => {
  const screen={};
  let current=screen;
  const renderer={
    getDrawingBufferSize:size=>size.set(640,360),
    getRenderTarget:()=>current,
    setRenderTarget:value=>{current=value;}
  };
  const pass=createTapePass(renderer,()=>{
    assert.notEqual(current,screen);
    throw new Error("interrupção");
  });
  assert.throws(()=>pass(1,false),/interrupção/);
  assert.equal(current,screen);
});

test("o desfoque acompanha um giro a 144 Hz e respeita movimento reduzido", () => {
  const view=new T.PerspectiveCamera(), lamp={lampOrigin:{value:new T.Vector3()}};
  let blur;
  const renderer={
    getDrawingBufferSize:size=>size.set(640,360),
    getRenderTarget:()=>null,
    setRenderTarget:()=>{},
    render:scene=>{blur=scene.children[0].material.uniforms.blurPixels.value.length();}
  };
  const pass=createTapePass(renderer,()=>{},view,lamp,"garage");
  pass(0,false);
  assert.equal(blur,0);
  view.rotation.y=.03;
  pass(1/144,false);
  assert.ok(blur>0);
  view.rotation.y=.06;
  pass(2/144,true);
  assert.equal(blur,0);
});
