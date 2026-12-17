// Local +Z points out from the wall, +X to the right of someone facing it.
// The same coordinates work for all four orientations of a mount point.
export function wallSpace(add, { x, z, yaw }) {
  const s = Math.sin(yaw), c = Math.cos(yaw);
  const point = (u, y, v) => [x + c*u + s*v, y, z - s*u + c*v];
  const box = (w, h, d, u, y, v, mat, roll = 0) =>
    add.tilt(w, h, d, ...point(u, y, v), mat, 0, yaw, roll);
  const rod = (a, b, radius, mat) => add.limb(point(...a), point(...b), radius, radius, mat);
  return { point, box, rod, yaw };
}

// The envelope occupies the existing solid bay, including its rear wall.
// Only the eaves and the thin threshold project into the walking area.
function shelter(add, wall, m, tile, snow) {
  const { box, point, rod } = wall;
  const half = tile / 2, back = -tile, mid = -half;
  const frame = snow ? m.carRed : m.stump;
  const siding = snow ? m.pearl : m.fence;
  const eave = 3.02, rise = snow ? 1.14 : .83;
  const slope = Math.atan2(rise, half);
  const span = half + .26;
  const depth = tile + 1.04, offset = mid + .27;
  box(tile, .23, tile, 0, .115, mid, m.pole);
  box(tile-.1, eave-.22, tile-.1, 0, (eave+.22)/2, mid, m.roof);
  // Vertical boards with a recessed joint. Leave a reveal for the steel frame.
  const pitch = tile / 18;
  for (let i=0; i<18; i++) {
    const u = (i-8.5)*pitch;
    const board = !snow && i%4 === 1 ? m.crate : siding;
    const bottom = Math.abs(u)<.6 ? 2.39 : .22;
    box(pitch-.009, eave-bottom, .065, u, (eave+bottom)/2, -.0325, board);
    box(pitch-.009, eave-.22, .065, u, (eave+.22)/2, back+.0325, board);
    for (const side of [-1,1])
      box(.065, eave-.22, pitch-.009, side*(half-.0325), (eave+.22)/2, mid+u, board);
  }
  for (const end of [0, back]) {
    const dir = end === 0 ? 1 : -1;
    add.triangle(point(-dir*half,eave,end), point(dir*half,eave,end),
      point(0,eave+rise,end), frame);
    box(tile+.08,.13,.105,0,eave-.045,end,frame);
    for (const side of [-1,1])
      box(.14,eave,.14,side*(half-.05),eave/2,end-dir*.05,frame);
    // Slatted attic vent.
    box(.49,.31,.04,0,eave+.29,end,m.tire);
    for (let j=0; j<4; j++) box(.51,.035,.07,0,eave+.18+j*.076,end, m.pole);
  }
  for (const side of [-1,1]) {
    const roll = -side*slope;
    const y = eave+rise - span*.5*Math.tan(slope);
    const width = span/Math.cos(slope);
    box(width+.05,.14,depth,side*span/2,y,offset,m.roof,roll);
    for (const end of [-1,1])
      box(width+.05,.17,.075,side*span/2,y,offset+end*depth/2,frame,roll);
    if (snow) box(width+.08,.145,depth+.1,side*span/2,y+.16,offset,m.canopy,roll);
    else for (let i=0; i<6; i++) {
      const u = .16+i*.35;
      box(.034,.05,depth,side*u,eave+rise-u*Math.tan(slope)+.084,offset,m.pole,roll);
    }
    box(.14,.15,depth,side*span,eave-.13,offset,m.pole);
    rod([side*1.55,2.48,0],[side*1.55,3.07,.65],.066,frame);
    box(.13,.12,.85,side*1.55,3.04,.36,frame);
    // Framed side windows with muntins and sill.
    const edge = side*half;
    box(.065,1.13,1.72,edge,1.62,mid,frame);
    box(.04,.94,1.54,edge+side*.025,1.62,mid,m.glass);
    box(.06,.94,.06,edge+side*.034,1.62,mid,frame);
    box(.06,.048,1.54,edge+side*.034,1.66,mid,frame);
    box(.18,.075,1.83,edge,1.05,mid,snow ? m.canopy : frame);
    if (snow) {
      box(.04,.24,tile-.2,edge,.68,mid,m.stripe);
      box(1.09,.24,.04,side*1.17,.68,0,m.stripe);
      for(let j=0;j<6;j++) {
        const h = .09+.19*Math.abs(Math.sin(7*j+side));
        rod([side*span,eave-.18,.6-j*.79],[side*span,eave-.18-h,.6-j*.79],.021,m.canopy);
      }
    }
  }
  box(.16,.17,depth+.13,0,eave+rise+(snow ? .19 : .042),offset,snow ? m.canopy : m.pole);
  box(.86,.91,.08,1.16,1.67,0,frame);
  box(.71,.77,.04,1.16,1.67,.034,m.glass);
  box(.046,.77,.055,1.16,1.67,.046,frame);
  box(.71,.046,.055,1.16,1.67,.046,frame);
  box(.95,.06,.18,1.16,1.2,.04,snow ? m.canopy : frame);
  if (snow) {
    // Roof-mounted aerial and its feed line.
    rod([-.95,3.35,mid],[-.95,5.91,mid],.041,m.pole);
    for (const y of [5.07,5.38,5.69]) rod([-1.53,y,mid],[-.37,y,mid],.024,m.metal);
    rod([-.95,4.16,mid],[-.95,3.8,.08],.014,m.tire);
    rod([-.95,3.8,.08],[-.95,2.65,.035],.014,m.tire);
  } else {
    // Flue, flashing and rain cap.
    box(.52,.12,.55,1.04,3.48,mid-.85,m.pole,-slope);
    box(.31,1.34,.31,1.04,3.86,mid-.85,m.rust);
    box(.38,.09,.38,1.04,4.5,mid-.85,m.pole);
    box(.26,.15,.26,1.04,4.61,mid-.85,m.tire);
    box(.47,.055,.47,1.04,4.71,mid-.85,m.pole);
  }
  add.card(tile+1.3,tile+1.7,...point(0,.009,mid+.19),m.shade,-Math.PI/2,0,wall.yaw);
}

export function exitDetails(add, door, m, kind, tile, height) {
  const wall = wallSpace(add,door);
  const { box, rod } = wall;
  const outside = kind === "snow" || kind === "forest";
  if (outside) shelter(add,wall,m,tile,kind === "snow");
  const garage = kind === "garage";
  // Conduit and keyed release, connected to the header.
  box(1.28,.35,.085,0,2.65,0,m.pole);
  box(1.34,.045,.21,0,2.83,.057,m.roof);
  box(.88,.04,.076,0,2.8,.099,m.sodium);
  box(1.27,.04,.26,0,.02,.075,m.metal);
  rod([-.96,1.4,.035],[-.96,2.65,.035],.021,m.metal);
  rod([-.96,2.65,.035],[-.6,2.65,.035],.021,m.metal);
  for(const y of [1.6,2.24,2.63]) box(.093,.04,.075,-.96,y,.018,m.pole);
  box(.25,.39,.115,-.96,1.25,.042,m.pole);
  box(.2,.32,.025,-.96,1.25,.106,m.metal);
  box(.16,.095,.025,-.96,1.32,.122,m.tire);
  for(let i=-1;i<=1;i++) box(.125,.014,.016,-.96,1.18+i*.029,.122,m.pole);
  if (garage) {
    // A pedestrian crossing follows the clear aisle between the parked cars.
    for (const side of [-1,1]) {
      box(.11,.012,6.92,side*1.08,.014,3.52,m.bollard);
      box(.16,2.5,.08,side*1.52,1.25,0,m.pole);
      for(let j=0; j<7; j++) box(.16,.16,.02,side*1.52,.3+j*.32,.05,m.bollard);
    }
    for (let j=0; j<10; j++) box(1.82,.011,.31,0,.014,.61+j*.65,m.lineWhite);
  } else {
    box(1.5,.023,.85,0,.019,.6,m.tire);
    for(let i=-6; i<=6; i++) box(.052,.008,.76,i*.105,.034,.6,m.pole);
  }
  if (!outside) {
    box(.08,height-2.8,.07,0,(height+2.8)/2,0,m.pole);
    box(.53,.15,.14,0,2.41,.06,m.metal);
    box(.32,.044,.15,.22,2.35,.11,m.pole);
  }
}
