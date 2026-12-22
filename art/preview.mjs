import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import { MAPS } from "../src/maps.js";

const vite = await createServer({ server:{host:"127.0.0.1",port:5198,strictPort:true},open:false });
await vite.listen();
const browser = await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]});
const errors = [];
try {
  for (const {id} of MAPS) {
    const page = await browser.newPage({viewport:{width:800,height:480},reducedMotion:"reduce"});
    page.on("pageerror",e=>errors.push(e.message));
    page.on("console",m=>{ if (m.type()==="error" && /shader|THREE|WebGL/i.test(m.text())) errors.push(m.text()); });
    await page.route("**/view.html*", r=>r.fulfill({contentType:"text/html",body:'<body style="margin:0"></body>'}));
    await page.goto("http://127.0.0.1:5198/view.html?mapa="+id);
    const info = await page.evaluate(async () => {
      const {createWorld} = await import("/src/world.js");
      const {sceneryPlan} = await import("/src/sceneryPlan.js");
      const {items} = sceneryPlan();
      const world = createWorld(document.body);
      world.enemy.visible = false;
      const {x,y,z,yaw,model} = items[0];
      const [distance,aim] = {estacao:[5.1,3.3],tronco:[3.5,1.45],letreiro:[13,2.5],
        coletor:[2.9,1.6],exaustor:[2.9,1.55]}[model];
      const cam = world.camera;
      cam.position.set(x+distance*Math.sin(yaw),1.64,z+distance*Math.cos(yaw));
      cam.lookAt(x,y+aim,z);
      world.flash.value = 1;
      world.setPower(false);
      world.renderTape(1,true);
      world.setPower(true);
      world.renderTape(2,true);
      return [items.length,world.notes.length,world.renderer.getContext().getError()];
    });
    console.log("STAGE",id,info);
    assert.equal(info[1],8);
    assert.equal(info[2],0);
    const jpg = await page.screenshot({path:id+".jpg",type:"jpeg",quality:86});
    if (process.env.PREVIEW_LOG) {
      const encoded = jpg.toString("base64");
      for (let k=0;k<encoded.length;k+=4096) console.log("VIEW",id,k,encoded.slice(k,k+4096));
    }
    await page.close();
  }
  const game = await browser.newPage();
  game.on("pageerror",e=>errors.push(e.message));
  await game.goto(pathToFileURL("dist/Slender-Game.html").href);
  await game.click("#sound");
  await game.click("#start");
  await game.waitForSelector("#viewport canvas");
  await game.waitForTimeout(1300);
  await game.screenshot({path:"inicio.jpg"});
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
  await vite.close();
}
