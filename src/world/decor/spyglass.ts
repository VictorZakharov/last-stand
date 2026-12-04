// The Brass Spyglass (data/decor.ts): a three-draw spyglass as an instrument maker turns one, lying in a shaped walnut
// cradle. Its barrel carries the object glass behind a sunshade, its middle bound in leather wound round it in a spiral
// strap, a moulded collar at each end; two brass draws pulled out of it toward the eye, each a beaded ring where it leaves
// the one before; the eyepiece a turned cup with a dark glass in it. The object glass's brass cap hangs from the barrel's
// collar on a chain of links and lies on the board before it, knurled round its rim. The cradle: a moulded walnut board,
// two saddles each cut to the tube it holds, their sides shaped in at the waist, fixed by brass screws.
// (a plain tube with a stitched sleeve on two blocks on a plank, its eyepiece at the wide end, read as "a plain tube on
// a plank", from Kenneth's review of #1076: "drawn-out tube sections with rings, a leather-wrapped grip, lens caps,
// on a shaped wooden cradle")
import { Node, Vec2 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { fbm, painted, ramp, shaped } from '../decorCarve';
import { fineMats, part, turned } from '../decorKit';
import { satinMetals } from '../jewelKit';
import type { Mats } from '../rooms';

type P = [number, number];

/** the board's half sizes and height; the tube's axis over the shelf; how long the tube is, object glass to eye (m) */
const BOARD = { a: 0.14, b: 0.046, high: 0.012 };
const AXIS = 0.056;
const LONG = 0.25;
/** where along the tube (from its object glass) each part runs, and its radius (m) */
const SHADE = { to: 0.025, r: 0.0194 };
const BARREL = { to: 0.106, r: 0.0172 };
const GRIP = { from: 0.036, to: 0.098, r: 0.0179, ridge: 0.0008, pitch: 0.0072 };
const DRAWS = [{ to: 0.182, r: 0.0144 }, { to: 0.226, r: 0.0116 }] as const;
/** the saddles: where along the tube each stands, and the radius its cup holds */
const SADDLES = [{ t: 0.068, r: GRIP.r + GRIP.ridge + 0.0004 }, { t: 0.15, r: DRAWS[0].r + 0.0004 }] as const;

/** The tube's brass, one turned profile from the sunshade's inside lip to the eyepiece's glass: [radius, along]. */
function brassProfile(): P[] {
  const p: P[] = [[SHADE.r - 0.0022, 0.008], [SHADE.r - 0.0022, 0.0006], [SHADE.r, 0], [SHADE.r + 0.0005, 0.0012],
    [SHADE.r + 0.0005, 0.0032], [SHADE.r, 0.0042], [SHADE.r, SHADE.to - 0.004], [SHADE.r + 0.0006, SHADE.to - 0.0028],
    [SHADE.r + 0.0006, SHADE.to - 0.0004], [SHADE.r - 0.0006, SHADE.to]];
  // (the barrel: a collar, the bare tube under the grip, a collar at its back, the mouth the first draw leaves)
  p.push([BARREL.r + 0.0012, SHADE.to + 0.002], [BARREL.r + 0.0012, GRIP.from - 0.004], [BARREL.r + 0.0004, GRIP.from - 0.003],
    [BARREL.r, GRIP.from - 0.002], [BARREL.r, GRIP.to + 0.002], [BARREL.r + 0.0004, GRIP.to + 0.003],
    [BARREL.r + 0.0014, GRIP.to + 0.004], [BARREL.r + 0.0014, BARREL.to - 0.0015], [BARREL.r + 0.0006, BARREL.to]);
  // (each draw: a beaded ring where it leaves the tube before it, its plain run, a ring at its end)
  let from = BARREL.to, r = BARREL.r;
  for (const draw of DRAWS) {
    p.push([draw.r + 0.0004, from], [draw.r + 0.0011, from + 0.0012], [draw.r + 0.0011, from + 0.0034],
      [draw.r + 0.0004, from + 0.0046], [draw.r, from + 0.005], [draw.r, draw.to - 0.002]);
    from = draw.to;
    r = draw.r;
  }
  // (the eyepiece: a ring, a waist, a flared cup, its glass sunk in it)
  p.push([r + 0.0008, from], [r + 0.0008, from + 0.004], [r * 0.72, from + 0.007], [r * 0.78, from + 0.013],
    [r * 0.95, LONG - 0.006], [r * 0.95, LONG - 0.001], [r * 0.8, LONG], [r * 0.55, LONG], [r * 0.55, LONG - 0.003],
    [0, LONG - 0.003]);
  return p;
}

/** The grip: leather wound in a spiral strap round the barrel, each turn standing a little proud, darker where one turn
 *  laps the next and at its edges' stitching. */
function grip(): ReturnType<typeof painted> {
  const rows: P[] = [];
  const n = 70;
  for (let k = 0; k <= n; k++) rows.push([GRIP.r, GRIP.from + ((GRIP.to - GRIP.from) * k) / n]);
  const ends: P[] = [[BARREL.r + 0.0003, GRIP.from], ...rows, [BARREL.r + 0.0003, GRIP.to]];
  const wound = (t: number, a: number): number => ((t / GRIP.pitch + a / (Math.PI * 2)) % 1 + 1) % 1;
  const geo = shaped(shapes.lathe(ends.map(([r, y]) => new Vec2(r, y)), 40), (at) => {
    const r = Math.hypot(at.x, at.z);
    if (r < GRIP.r - 0.0001) return;
    const turn = wound(at.y, Math.atan2(at.x, at.z));
    const k = (GRIP.r + GRIP.ridge * Math.sin(turn * Math.PI) ** 0.6) / r;
    at.x *= k;
    at.z *= k;
  });
  return painted(geo, (at) => {
    const turn = wound(at.y, Math.atan2(at.x, at.z));
    const lap = 1 - ramp(0.0, 0.14, Math.min(turn, 1 - turn));
    const grain = fbm(at.x * 800, at.y * 800, at.z * 800);
    const k = (0.75 + 0.5 * grain) * (1 - 0.6 * lap);
    return [0.09 * k, 0.04 * k, 0.022 * k];
  });
}

/** A saddle of the cradle: a walnut cheek, flared at its foot, waisted, its top cut to hold a tube of radius `r` at the
 *  axis, its edges bevelled; in its own frame, its faces along x. */
function saddle(r: number): ReturnType<typeof shapes.extrude> {
  const foot = BOARD.high, cup = AXIS - foot;
  const top = cup - r * Math.sin(Math.PI * 0.2);
  const pts: Vec2[] = [new Vec2(-0.021, 0), new Vec2(0.021, 0), new Vec2(0.021, 0.004), new Vec2(0.015, 0.008),
    new Vec2(0.0115, 0.016), new Vec2(0.012, top - 0.008), new Vec2(r * Math.cos(Math.PI * 0.2) + 0.004, top)];
  for (let k = 0; k <= 16; k++) {
    const a = -Math.PI * 0.2 - (Math.PI * 0.6 * k) / 16;
    pts.push(new Vec2(Math.cos(a) * r, cup + Math.sin(a) * r));
  }
  pts.push(new Vec2(-r * Math.cos(Math.PI * 0.2) - 0.004, top), new Vec2(-0.012, top - 0.008), new Vec2(-0.0115, 0.016),
    new Vec2(-0.015, 0.008), new Vec2(-0.021, 0.004));
  return shapes.extrude(new shapes.Outline(pts), { depth: 0.011, bevelEnabled: true, bevelThickness: 0.0016,
    bevelSize: 0.0014, bevelSegments: 2 }).translate(0, 0, -0.0055).rotateY(Math.PI / 2);
}

/** The object glass's cap on the board before the tube, open side down, knurled round its rim, and the chain from the
 *  barrel's collar to it. */
function cap(g: Node, x0: number): void {
  const brass = satinMetals().brass;
  const R = SHADE.r + 0.0012;
  const at: [number, number, number] = [x0 + 0.004, BOARD.high, 0.03];
  const knurled = shaped(turned([[R - 0.0012, 0], [R, 0], [R, 0.005], [R - 0.0006, 0.0072], [R * 0.4, 0.0082], [0, 0.0084]],
    72), (p) => {
    if (p.y > 0.0052 || Math.hypot(p.x, p.z) < R - 0.0002) return;
    const k = 1 + 0.025 * Math.max(0, Math.sin(Math.atan2(p.x, p.z) * 36));
    p.x *= k;
    p.z *= k;
  });
  part(g, knurled, brass, at);
  part(g, shapes.torus(0.0016, 0.0005, 4, 10).rotateY(Math.PI / 2), brass, [at[0], at[1] + 0.009, at[2]]);
  // (the chain: links one way and the next across, sagging from the collar's eye down to the cap's ring)
  const from = [x0 + SHADE.to + 0.005, AXIS - BARREL.r - 0.0024, 0.006];
  const to = [at[0], at[1] + 0.0105, at[2] - 0.001];
  part(g, shapes.torus(0.0016, 0.0005, 4, 10).rotateY(Math.PI / 2), brass, [from[0], from[1] + 0.0004, from[2] - 0.001]);
  const links = 9;
  for (let k = 1; k < links; k++) {
    const t = k / links;
    const sag = Math.sin(t * Math.PI) * 0.006;
    const p: [number, number, number] = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - sag,
      from[2] + (to[2] - from[2]) * t];
    part(g, shapes.torus(0.0017, 0.00045, 4, 10).scale(1, 1.4, 1), brass, p, [k % 2 ? Math.PI / 2 : 0, 0.5, 0]);
  }
}

export function model(g: Node, M: Mats): void {
  const F = fineMats();
  const brass = satinMetals().brass;
  // (the board: the room's walnut, a moulded step on a wider plinth; boxes, so its grain runs along it: turned as an
  // oblong, the grain fanned out from its middle)
  part(g, shapes.roundedBox(BOARD.a * 2, 0.0075, BOARD.b * 2, 2, 0.0028), M.panel, [0, 0.00375, 0]);
  part(g, shapes.roundedBox(BOARD.a * 2 - 0.012, BOARD.high - 0.0075, BOARD.b * 2 - 0.012, 2, 0.0016), M.panel,
    [0, 0.0075 + (BOARD.high - 0.0075) / 2, 0]);
  const x0 = -LONG / 2;
  for (const s of SADDLES) {
    part(g, saddle(s.r), M.panel, [x0 + s.t, BOARD.high, 0]);
    for (const side of [-1, 1]) {
      part(g, shapes.sphere(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.0018, 0.0009, 0.0018).rotateZ(-side * Math.PI / 2),
        brass, [x0 + s.t + side * 0.0071, BOARD.high + 0.022, 0]);
    }
  }
  // (the tube along x, its object glass toward -x)
  const tube = new Node();
  tube.position.set(x0, AXIS, 0);
  tube.rotation.z = -Math.PI / 2;
  g.add(tube);
  part(tube, turned(brassProfile(), 40), brass);
  part(tube, grip(), F.paintedMatte);
  part(tube, shapes.cylinder(SHADE.r - 0.0022, SHADE.r - 0.0022, 0.002, 32), F.glass, [0, 0.009, 0]);
  // (the tube's dark inside behind the object glass, and the eye's glass: thin discs, closed)
  part(tube, shapes.cylinder(SHADE.r - 0.0024, SHADE.r - 0.0024, 0.001, 24), F.ebony, [0, 0.0135, 0]);
  part(tube, shapes.cylinder(DRAWS[1].r * 0.54, DRAWS[1].r * 0.54, 0.0008, 16), F.glass, [0, LONG - 0.0026, 0]);
  cap(g, x0);
}
