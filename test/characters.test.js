import test from "node:test";
import assert from "node:assert/strict";
import { Box3, Scene, Vector3, Vector4 } from "three";
import { createSlender } from "../src/slender.js";
import { createPlayer } from "../src/player.js";
import { createPeers } from "../src/peers.js";

function checkStride(model, pose) {
  const feet = model.getObjectsByProperty("name","ankle");
  assert.equal(feet.length,2);
  const waist = model.getObjectByName("waist");
  for (let i=0;i<=64;i++) {
    pose(i*Math.PI/32);
    model.updateMatrixWorld(true);
    const soles = feet.map(foot=>new Box3().setFromObject(foot,true).min.y);
    assert.ok(Math.abs(Math.min(...soles))<.001,"um pé deve apoiar no chão");
    assert.ok(Math.max(...soles)<.19,"passo alto demais");
    for(const hip of model.getObjectsByProperty("name","hip")) {
      const thigh=hip.children.find(c=>c.isMesh);
      const legBounds = new Box3().setFromObject(thigh,true);
      assert.ok(legBounds.intersectsBox(new Box3().setFromObject(waist,true)));
    }
  }
}

/** Vértices da malha agrupados pelo osso de maior peso. */
function vertices(mesh, pattern) {
  const {skinIndex}=mesh.geometry.attributes, found=[];
  for(let i=0;i<skinIndex.count;i++)
    if(pattern.test(mesh.skeleton.bones[skinIndex.getX(i)].name)) found.push(i);
  assert.ok(found.length>20,"parte ausente: "+pattern);
  return found;
}
function bounds(mesh, list) {
  const box=new Box3(), p=new Vector3();
  mesh.updateWorldMatrix(true,true);
  for(const i of list) box.expandByPoint(mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld));
  return box;
}

test("Slender mantém as mãos de cada lado do paletó e os pés no piso",()=>{
  const {enemy,pose}=createSlender();
  const body=enemy.getObjectByName("body"), head=enemy.getObjectByName("head");
  const feet=["E","D"].map(s=>vertices(body,new RegExp("^(foot|toe)\\."+s)));
  const hands=["E","D"].map(s=>vertices(body,new RegExp("^(hand|ind|med|anu|min|pol)\\d?\\."+s)));
  for(const proximity of [0,.6,1]) for(let i=0;i<=32;i++) {
    const phase=i*Math.PI/16;
    pose(phase,1,phase,proximity);
    enemy.updateMatrixWorld(true);
    const soles=feet.map(list=>bounds(body,list).min.y);
    assert.ok(Math.abs(Math.min(...soles))<.001,"um pé deve apoiar no chão");
    assert.ok(Math.max(...soles)<.19,"passo alto demais");
    const [left,right]=hands.map(list=>bounds(body,list));
    assert.ok(left.min.x>.05 && right.max.x<-.05,"as mãos não se cruzam");
    if(!proximity) {
      assert.ok(left.min.x>.22 && right.max.x<-.22,"mãos fora do paletó");
      // Garras à altura dos joelhos, longe do chão.
      for(const hand of [left,right]) assert.ok(hand.min.y>.42 && hand.min.y<.8);
    }
    const skull=new Box3().setFromObject(head,true);
    assert.ok(skull.min.x<0 && skull.max.x>0 && skull.max.y>2.23 && skull.max.y<2.5);
  }
});

test("a captura apoia os pés, chega ao rosto e não depende do FPS",()=>{
  const {enemy,seize,head}=createSlender();
  const body=enemy.getObjectByName("body");
  const feet=vertices(body,/^(foot|toe)\./), tips=vertices(body,/^(ind|med|anu|min)2?\./);
  const reach=time=>{seize(time);enemy.updateMatrixWorld(true);return bounds(body,tips).max.z;};
  const start=reach(0), middle=reach(1.1);
  const again=head.getWorldPosition(new Vector3());
  let last;
  for(let i=0;i<=132;i++) {
    seize(i/60);
    enemy.updateMatrixWorld(true);
    if(i%12===0) assert.ok(Math.abs(bounds(body,feet).min.y)<.001);
    const now=head.getWorldPosition(new Vector3());
    if(last) assert.ok(now.distanceTo(last)<.09,"salto na animação");
    last=now;
  }
  assert.equal(reach(1.1),middle);
  assert.deepEqual(head.getWorldPosition(new Vector3()),again);
  assert.ok(reach(2.2)>start+.1);
});

test("a manga cobre o pulso ao olhar para cima, para baixo e guardar a lanterna",()=>{
  const player=createPlayer();
  const params={x:0,y:0,z:0,yaw:0,velocityX:0,velocityZ:-4,lift:0,
    gait:1,aspect:1.6,dt:1/60,physics:{lampClearance:()=>1}};
  const cuff=player.root.getObjectByName("wrist-cuff");
  const fore=player.root.getObjectByName("forearm");
  for(const pitch of [-1.42,0,1.2]) {
    checkStride(player.root,phase=>{
      player.pose({...params,phase,pitch,light:phase<1 || phase>4});
      player.root.updateMatrixWorld(true);
      const wrist=new Box3().setFromObject(cuff,true);
      const target=player.lens.parent.visible ? player.lens.parent :
        player.root.getObjectByName("relaxed-hand");
      const skin=target.children.find(m=>m.material?.vertexColors);
      assert.ok(wrist.intersectsBox(new Box3().setFromObject(skin,true)));
      assert.ok(wrist.intersectsBox(new Box3().setFromObject(fore,true)));
    });
  }
});

test("o feixe do parceiro acompanha a lente ao virar e some ao apagar",t=>{
  const previous=globalThis.document;
  t.after(()=>{if(previous) globalThis.document=previous; else delete globalThis.document;});
  globalThis.document={createElement:()=>({getContext:()=>({fillRect(){},fillText(){}})})};
  const scene=new Scene(),peers=createPeers(scene);
  for(const yaw of [0,1,-2,Math.PI]) {
    peers.update("a",0,"A",{x:1,z:3,yaw,light:true});
    peers.animate(.75);
    const {lens,beam,root}=peers.list.get("a");
    assert.ok(beam.visible);
    const start=beam.localToWorld(new Vector3(0,2.5,0));
    assert.ok(start.distanceTo(lens.getWorldPosition(new Vector3()))<1e-6);
    assert.ok(lens.getWorldDirection(new Vector3()).dot(root.getWorldDirection(new Vector3()))<-.999);
  }
  peers.update("a",0,"A",{x:1,z:3,yaw:0,light:false});
  peers.animate(.5);
  assert.equal(peers.list.get("a").beam.visible,false);
  peers.clear();
  assert.equal(scene.children.length,0);
});

test("a bateria do visor da lanterna acompanha a carga, inclusive ao esgotar",()=>{
  const player=createPlayer();
  const gauge=player.root.getObjectByName("charge");
  const torch=player.root.getObjectByName("torch");
  assert.equal(torch.parent,player.lens.parent);
  const params={x:0,y:0,z:0,yaw:0,pitch:0,velocityX:0,velocityZ:0,lift:0,
    phase:0,gait:0,aspect:1.6,light:true,physics:{lampClearance:()=>1}};
  for(const [battery,count] of [[1,5],[.6,3],[.21,2],[.1,1],[0,0]]){
    player.pose({...params,battery});
    assert.equal(gauge.children.filter(o=>o.visible).length,count);
  }
});

test("cada filamento está preso aos ossos e a barra do casaco se move",()=>{
  const {enemy,pose}=createSlender();
  const skinned=[];
  enemy.traverse(o=>o.isSkinnedMesh && skinned.push(o));
  assert.equal(skinned.length,7);
  const index=new Vector4(), weight=new Vector4();
  for(const mesh of skinned){
    const {skinIndex,skinWeight}=mesh.geometry.attributes;
    for(let i=0;i<skinIndex.count;i++){
      index.fromBufferAttribute(skinIndex,i);
      weight.fromBufferAttribute(skinWeight,i);
      assert.ok(Math.max(...index.toArray())<mesh.skeleton.bones.length);
      assert.ok(Math.abs(weight.x+weight.y+weight.z+weight.w-1)<1e-5);
    }
  }
  const hem=["E","C","D"].map(s=>enemy.getObjectByName("tail2."+s));
  const hips=enemy.getObjectByName("hips");
  const place=()=>{enemy.updateMatrixWorld(true);return hem.map(b=>hips.worldToLocal(b.getWorldPosition(new Vector3())));};
  pose(0,1,0);
  const before=place();
  pose(Math.PI,1,0);
  place().forEach((p,i)=>assert.ok(p.distanceTo(before[i])>.005,"a barra não se move"));
});

test("ao baixar o olhar o pulso segue um arco contínuo sem encobrir as botas",()=>{
  const player=createPlayer(), grip=player.lens.parent;
  for (const aspect of [.56,1,1.78]) {
    let last;
    for(let i=0;i<=142;i++){
      player.pose({x:0,y:0,z:0,yaw:0,phase:0,gait:0,pitch:-i*.01,
        velocityX:0,velocityZ:0,lift:0,light:true,aspect,
        physics:{lampClearance:()=>1}});
      const lens=player.lens.getWorldPosition(new Vector3());
      if(last) assert.ok(lens.distanceTo(last)<.016);
      last=lens;
    }
    assert.ok(grip.position.x>Math.min(.18,aspect*.18));
    assert.ok(grip.position.y<1.08 && grip.position.y>.95);
    const aim=player.lens.getWorldDirection(new Vector3()).negate();
    assert.ok(aim.y<-.85 && aim.x<-.2 && aim.z<-.22);
  }
});
