import * as T from "three";

// Texturas pequenas, geradas uma vez. A sujeira não muda entre partidas.
export function propTextures(canvasTexture, rng, garage) {
  const r = rng(47071);
  function paint(draw) {
    const tex = canvasTexture(128, 64, (g) => {
      draw(g);
      for (let i = 0; i < 2900; i++) {
        g.fillStyle = r() < .5 ? "#160f0c19" : "#fff4cc0e";
        g.fillRect(r()*128|0, r()*64|0, 1, 1);
      }
    });
    tex.magFilter = T.NearestFilter;
    return tex;
  }
  function gradient(g, colors) {
    const ramp = g.createLinearGradient(0,0,0,64);
    colors.forEach(([t,c]) => ramp.addColorStop(t,c));
    g.fillStyle = ramp;
    g.fillRect(0,0,128,64);
  }
  const steel = paint(g => {
    gradient(g, [[0,"#ffffff"],[.07,"#dedbd6"],[.55,"#f7f5ee"],[1,"#978d80"]]);
    for (let i=0;i<65;i++) {
      g.fillStyle = i%3 ? "#3c2b1825" : "#fbf7ea66";
      g.fillRect(r()*128, r()*64, 1+r()*11, .8);
    }
    for(let i=0;i<280;i++) {
      g.fillStyle = i%4 ? "#35261c66" : "#c7884f77";
      g.fillRect(r()*128,64-r()**3*18,1+r()*4,1+r()*2);
    }
  });
  const glass = paint(g => {
    gradient(g, [[0,"#1a212a"],[.36,"#485767"],[.57,"#2d3844"],[.58,"#15191e"],[1,"#090e14"]]);
    if (garage) {
      g.fillStyle = "#141517";
      g.fillRect(0,0,128,64);
      for (let x=0;x<128;x+=43) {
        g.fillStyle="#292b2b"; g.fillRect(x,18,11,46);
        g.fillStyle="#b7a581"; g.fillRect(x+16,14,20,2);
        g.fillStyle="#63583d"; g.fillRect(x+16,16,20,2);
      }
    } else for(let i=0;i<45;i++) {
      const x = r()*128;
      g.fillStyle="#0d111970";
      g.beginPath(); g.moveTo(x-6,42); g.lineTo(x,12+r()*25); g.lineTo(x+5,42); g.fill();
    }
    for(let i=0;i<64;i++) {
      g.fillStyle = "#bbd1dd24";
      g.fillRect(r()*128, r()*64, .7, r()*14);
    }
    g.strokeStyle = "#c5d5df80";
    for(let i=0;i<6;i++) {
      const a = i*1.05;
      g.beginPath(); g.moveTo(95,18); g.lineTo(95+6*Math.cos(a),18+6*Math.sin(a));
      g.lineTo(95+18*Math.cos(a+.2),18+15*Math.sin(a+.2)); g.stroke();
    }
  });
  const wood = paint(g => {
    g.fillStyle="#ece1d0"; g.fillRect(0,0,128,64);
    for(let i=0;i<185;i++) {
      g.fillStyle = i%2 ? "#35211560" : "#63472c38";
      g.fillRect(r()*128, r()*64, 1+r()*3, r()*43);
    }
  });
  const light = paint(g => {
    gradient(g, [[0,"#929289"],[.35,"#fffffd"],[.69,"#e2ded0"],[1,"#66645e"]]);
    g.fillStyle="#312f2d52";
    for(let i=0;i<128;i+=6) g.fillRect(i,0,2,64);
    for(let i=0;i<64;i+=12) g.fillRect(0,i,128,2);
  });
  const dial = paint(g => {
    g.fillStyle="#141c1c"; g.fillRect(0,0,128,64);
    g.fillStyle="#abc393"; g.font="bold 22px monospace";
    g.fillText("R$  47.00",4,26); g.fillText(" L   7.24",4,53);
  });
  return { steel, wood, glass, light, dial };
}

// Luz direcional por face e facho da lanterna sobre os lotes de objetos.
export function lightProps(material, flash, direction, lampOrigin) {
  const previous = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => "prop:" + key;
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    Object.assign(shader.uniforms, { flashPower:flash, flashDirection:direction, lampOrigin });
    shader.vertexShader = "varying vec3 propPos, propNormal;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\npropPos=position; propNormal=normal;"
    );
    shader.fragmentShader = "varying vec3 propPos, propNormal; uniform float flashPower; uniform vec3 flashDirection, lampOrigin;\n" +
      shader.fragmentShader.replace("#include <color_fragment>", `
        #include <color_fragment>
        vec3 delta = propPos - lampOrigin;
        vec3 n = normalize(propNormal);
        float facing = max(0., dot(n, normalize(vec3(-.5,1.,.35))));
        float alignment = dot(normalize(delta),flashDirection);
        float beam = .54*smoothstep(.82,.975,alignment)+.73*smoothstep(.965,.997,alignment);
        float incidence = .24 + .76*abs(dot(n,normalize(delta)));
        float ao = .60 + .40*smoothstep(.0,.45,propPos.y);
        diffuseColor.rgb *= ao*(.49 + .55*facing + vec3(1.,.97,.84)*flashPower*beam*incidence/(1.+dot(delta,delta)*.09));`);
  };
}
