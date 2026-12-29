import {chromium} from "playwright-core";
const browser=await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]});
const page=await browser.newPage({viewport:{width:920,height:620}});
const errors=[];
page.on("pageerror",e=>errors.push(e.message));
page.on("console",m=>{
 if(m.type()==="error" && /WebGL|GLSL|shader error/i.test(m.text()))
   errors.push(m.text().slice(0,600));
});
const start=Date.now(), steps=[];
const step=name=>steps.push(name+" "+((Date.now()-start)/1000).toFixed(1)+"s");
const url=process.argv[2], tag=process.argv[3];
async function validate(){
try {
 for(let i=0;i<16;i++){
   try {
     const res=await page.goto(url+"?release="+process.env.GITHUB_SHA,{waitUntil:"domcontentloaded",timeout:15000});
     const version=await page.locator("meta[name=game-art]").evaluateAll(items=>items[0]?.content);
     console.log("STAGE live",res.status(),version,await page.title());
     if(version===tag){step("no ar");break}
   } catch(e){console.log(e.message.slice(0,230))}
   if(i===15)throw Error("Versão ainda não encontrada");
   await page.waitForTimeout(6000);
 }
 if(tag.startsWith("limiar")){
   // Exercise each set of shaders in a real WebGL context, including reduced motion.
   for(const map of ["nivel0","mercado","floresta","nevasca","garagem"]){
     const route=new URL(url);
     route.searchParams.set("mapa",map);
     await page.emulateMedia({reducedMotion:map==="nevasca"?"reduce":"no-preference"});
     await page.goto(route.href,{waitUntil:"domcontentloaded"});
     if(await page.locator("#feed").getAttribute("data-map")!==map) throw Error("Mapa incorreto: "+map);
     if(await page.locator('#sound').getAttribute("aria-pressed")==="true")
       await page.click("#sound");
     await page.click("#start");
     await page.waitForSelector("#game #viewport canvas");
     await page.waitForFunction(()=>document.querySelector("#lamp-state").textContent.includes("ISQUEIRO ACESO"));
     await page.keyboard.press("f");
     await page.waitForFunction(()=>document.querySelector("#lamp-state").textContent.includes("ISQUEIRO APAGADO"));
     await page.keyboard.press("f");
     await page.waitForFunction(()=>document.querySelector("#lamp-state").textContent.includes("ISQUEIRO ACESO"));
     const ok=await page.locator("#game #viewport canvas").evaluate(canvas=>{
       const gl=canvas.getContext("webgl2");
       return canvas.width>0 && canvas.height>0 && gl && !gl.isContextLost() && gl.getError()===gl.NO_ERROR;
     });
     if(!ok || errors.length)throw Error(map+" WebGL "+errors.join(","));
     step(map);
     console.log("STAGE",steps.at(-1));
   }
   return;
 }
 await page.click("#sound",{timeout:12000});
 step("som");
 if(tag.startsWith("legion")){
   await page.click("#play");
   await page.waitForFunction(()=>document.getElementById("panel").hidden);
 }else{
   await page.click("#start");
   step("iniciar");
   await page.waitForSelector("#viewport canvas");
 }
 await page.waitForTimeout(1400);
 console.log("STAGE jogo iniciado",url,await page.locator("canvas").count(),errors);
 if(errors.length)throw Error(errors.join(","));
} catch(e){
 // A anotação mostra o motivo sem precisar abrir o registro.
 console.log("::error::"+[...steps,e.message,...errors].join(" | ").replace(/\u001b\[\d+m/g,"").replace(/\s+/g," ").slice(0,1500));
 throw e;
} finally{await browser.close()}
}
await validate();
