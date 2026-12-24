import {chromium} from "playwright-core";
const browser=await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]});
const page=await browser.newPage({viewport:{width:920,height:620}});
const errors=[];
page.on("pageerror",e=>errors.push(e.message));
const start=Date.now(), steps=[];
const step=name=>steps.push(name+" "+((Date.now()-start)/1000).toFixed(1)+"s");
const url=process.argv[2], tag=process.argv[3];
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
