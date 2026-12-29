import test from "node:test";
import assert from "node:assert/strict";
import { footSurface, renderFoley } from "../src/foley.js";
import { exertion, heartBpm } from "../src/breathing.js";

test("o coração acelera junto com a respiração e desacelera na recuperação", () => {
  const rates = [1, .8, .5, .2, 0].map(r => heartBpm(exertion(r)));
  assert.equal(exertion(1), 0);
  assert.equal(rates[0], 68);
  assert.equal(rates.at(-1), 150);
  assert.deepEqual([...rates].sort((a,b) => a-b), rates);
  const rate = 44100, data = renderFoley("pulse", rate);
  const energy = (a, b) => data.slice(a * rate, b * rate).reduce((e,x) => e+x*x,0);
  assert.ok(energy(0,.1) > energy(.15,.27));
  assert.ok(energy(.15,.27) > energy(.1,.15) * 5);
  assert.ok(data.length / rate < 60 / rates.at(-1));
});

test("a Rodovia 47 distingue asfalto, pátio, loja, terra batida e mata", () => {
  for (const [x,z,kind] of [[15,5,"road"],[13,11,"lot"],[13,12,"vinyl"],
    [13,19,"vinyl"],[28,13,"trail"],[2,8,"forest"]]) {
    assert.equal(footSurface("market",x,z), kind);
    for (const other of ["office","snow","forest","garage"])
      assert.equal(footSurface(other,x,z), other);
  }
});

test("cada piso tem textura própria e variações de passada", () => {
  const floors = ["office","garage","road","lot","trail","forest","snow","vinyl"];
  const steps = floors.map(kind => renderFoley(kind, 44100));
  for (const [i, step] of steps.entries()) {
    for (const other of steps.slice(i+1)) assert.notDeepEqual(step, other);
    assert.notDeepEqual(step, renderFoley(floors[i], 44100, 1));
    assert.ok(step.some(x => Math.abs(x) > .3));
  }
});

test("os efeitos têm sinal limitado e terminam sem estalo", () => {
  for (const kind of ["paper", "cash", "door", "salt", "water", "breaker", "pump",
    "battery", "power", "outage", "rush", "slam", "scrape", "pulse", "vent", "branch", "gust", "rattle"]) {
    const data = renderFoley(kind, 48000);
    assert.ok(data.every(x => Math.abs(x) <= 1), kind);
    assert.ok(data.some(x => Math.abs(x) > .12), kind);
    assert.ok(Math.abs(data.at(-1)) < .005, kind);
  }
});

test("passos de caminhada e corrida mantêm volume estável, sem corte nem estalo",()=>{
  for(const floor of ["office","mat","vinyl","lot","garage","road","trail","forest","snow"]){
    for(const rate of [24000,48000]){
      let min=Infinity,max=0;
      for(let v=0;v<8;v++){
        const sound=renderFoley(floor,rate,v);
        assert.ok(sound.every(x=>Math.abs(x)<1),floor);
        assert.ok(Math.abs(sound.at(-1))<.001);
        const energy=sound.reduce((e,x)=>e+x*x,0)/rate;
        min=Math.min(min,energy);
        max=Math.max(max,energy);
      }
      assert.ok(min>.0005 && max/min<2,floor);
      assert.notDeepEqual(renderFoley(floor,rate,0),renderFoley(floor,rate,4));
    }
  }
});
