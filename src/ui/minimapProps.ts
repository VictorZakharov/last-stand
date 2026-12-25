// The battlegrounds' props on the run's minimap, each drawn as it looks from above and lit from the top left
// (ui/minimapArena.ts paints them once into its canvas; from the owner: "props need to be fancy too"): a column's
// shaded flutes round its broken top, a sarcophagus's bevelled lid and carved cross, a fallen shaft rounded as a
// cylinder, headstones in their rows, a tree's crown in clumps, a rock's faces, a fire's flames in its ring. Each
// prop's builder marks one of its circles with its shape (`Obstacle.mark`, types.ts); a prop of several circles
// marks the others `part`. Its colour is its material's, the same on every battleground (`minimapPropKit.ts`).
import { mulberry } from '../util';
import { bareTree } from './minimapBareTree';
import { layPlaced } from './minimapStamps';
import type { Obstacle, PropMark } from '../types';
import {
  PROP_LOOK, barrel, bevel, box, carved, crown, disc, dome, faceted, flame, glow, light, lightFor, limb, line,
  polygon, raggedPoints, round, sheen, shine, solid, tone, type Point,
} from './minimapPropKit';

export { PROP_LOOK, crown, ragged, tone } from './minimapPropKit';

/** A painter of one shape, round the origin in metres, turned along its long side; `px` is a minimap pixel in metres. */
type Painter = (c: CanvasRenderingContext2D, mark: PropMark, o: Obstacle, px: number) => void;

/** A seed of its own for a prop, from where it stands. */
function seedAt(o: Obstacle): () => number {
  return mulberry(Math.floor(o.x * 131 + o.z * 977 + 4096));
}

/** The crypt's obelisks at the dais's corners: a pyramid's four faces seen from above, each lit as it turns, the
 *  spirit stone at its tip. */
const obelisk: Painter = (c, _m, _o, px) => {
  const h = 0.75;
  const corners: Point[] = [{ x: -h, z: -h }, { x: h, z: -h }, { x: h, z: h }, { x: -h, z: h }];
  solid(c, px, PROP_LOOK.stone, polygon(corners));
  corners.forEach((a, i) => {
    const b = corners[(i + 1) % 4];
    c.fillStyle = tone(PROP_LOOK.stone, 1 + facing2(a, b) * 0.4);
    c.fill(polygon([{ x: 0, z: 0 }, a, b]));
  });
  for (const p of corners) line(c, tone(PROP_LOOK.stone, 0.6, 0.6), px * 0.6, 0, 0, p.x, p.z);
  glow(c, 0.7, PROP_LOOK.spirit, 0.8);
  disc(c, 0, 0, 0.17, dome(c, PROP_LOOK.spirit, 0.17));
};

/** How much the face between two corners and the middle faces the light. */
function facing2(a: Point, b: Point): number {
  const x = (a.x + b.x) / 2;
  const z = (a.z + b.z) / 2;
  return (x * light.x + z * light.z) / (Math.hypot(x, z) || 1);
}

/** The Thornwood's standing stones: a split slab, ivy climbing it. */
const menhir: Painter = (c, _m, o, px) => {
  const rng = seedAt(o);
  faceted(c, px, PROP_LOOK.stone, raggedPoints(0.95, 9, rng, 0.68), rng);
  for (let i = 0; i < 7; i++) {
    const x = -0.5 + i * 0.16 + (rng() - 0.5) * 0.1;
    const z = 0.25 - i * 0.05 + (rng() - 0.5) * 0.15;
    ivyLeaf(c, x, z, 0.13 + rng() * 0.05, rng() * Math.PI * 2, rng() < 0.5 ? 1 : 1.25);
  }
};

/** An ivy leaf at (`x`, `z`), `r` m, turned `a`. */
function ivyLeaf(c: CanvasRenderingContext2D, x: number, z: number, r: number, a: number, k: number): void {
  c.save();
  c.translate(x, z);
  c.rotate(a);
  c.beginPath();
  c.moveTo(-r, 0);
  c.quadraticCurveTo(0, -r * 0.8, r, 0);
  c.quadraticCurveTo(0, r * 0.8, -r, 0);
  c.fillStyle = tone(PROP_LOOK.moss, k);
  c.fill();
  c.restore();
}

/** The crypt's spirit beacons: a bevelled stone bowl, its blue flame. */
const beacon: Painter = (c, _m, o, px) => {
  glow(c, 2, PROP_LOOK.spirit, 0.45);
  const bowl = round(0.6);
  solid(c, px, dome(c, PROP_LOOK.stone, 0.6, 0, 0, 1.3, 0.75), bowl);
  bevel(c, px, bowl, PROP_LOOK.stone);
  disc(c, 0, 0, 0.4, dome(c, PROP_LOOK.iron, 0.4, 0, 0, 0.6, 1.4));
  flame(c, 0.34, PROP_LOOK.spirit, seedAt(o));
  shine(c, 0.9, PROP_LOOK.spirit, 0.3);
};

/** The crypt's braziers: a stepped plinth bevelled at each step, an iron bowl on it, its coals and fire. */
const brazier: Painter = (c, _m, o, px) => {
  glow(c, 2.6, PROP_LOOK.fire, 0.35);
  const base = box(-1.35, -1.35, 2.7, 2.7);
  solid(c, px, sheen(c, PROP_LOOK.stone, 1.35), base);
  bevel(c, px, base, PROP_LOOK.stone);
  const step = box(-0.95, -0.95, 1.9, 1.9);
  c.fillStyle = sheen(c, PROP_LOOK.stone, 0.95, 0, 0, 1.4, 0.8);
  c.fill(step);
  c.lineWidth = px * 0.8;
  c.strokeStyle = tone(PROP_LOOK.stone, 0.4);
  c.stroke(step);
  bevel(c, px, step, PROP_LOOK.stone);
  const bowl = round(0.66);
  solid(c, px, dome(c, PROP_LOOK.iron, 0.66, 0, 0, 2.2, 0.8), bowl);
  disc(c, 0, 0, 0.5, '#1a0d06');
  flame(c, 0.46, PROP_LOOK.fire, seedAt(o));
  shine(c, 1.1, PROP_LOOK.fire, 0.35);
};

/** The Thornwood's bonfires: a ring of rounded stones round the ash, two logs crossed in it, the fire over them. */
const bonfire: Painter = (c, _m, o, px) => {
  const rng = seedAt(o);
  glow(c, 2.6, PROP_LOOK.fire, 0.4);
  disc(c, 0, 0, 0.72, dome(c, '#3a3028', 0.72, 0, 0, 0.6, 1.2));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rng() * 0.25;
    const x = Math.cos(a) * 0.8;
    const z = Math.sin(a) * 0.8;
    const r = 0.19 + rng() * 0.08;
    solid(c, px, dome(c, PROP_LOOK.stone, r, x, z), round(r, x, z));
  }
  for (const [x0, z0, x1, z1] of [[-0.5, -0.2, 0.5, 0.2], [-0.2, 0.5, 0.2, -0.5]]) {
    c.fillStyle = PROP_LOOK.ink;
    c.fill(limb(x0, z0, 0.24, x1, z1, 0.2));
    c.fillStyle = tone(PROP_LOOK.bark, 1.1);
    c.fill(limb(x0, z0, 0.17, x1, z1, 0.13));
  }
  flame(c, 0.36, PROP_LOOK.fire, rng);
  shine(c, 1, PROP_LOOK.fire, 0.3);
};

/** The crypt's broken columns: the flutes round the drum each lit as it turns, the broken top rough and paler. */
const column: Painter = (c, _m, o, px) => {
  const rng = seedAt(o);
  const flutes = 10;
  const rim: Point[] = [];
  for (let i = 0; i < flutes * 2; i++) {
    const a = (i / (flutes * 2)) * Math.PI * 2;
    const d = i % 2 ? 0.74 : 0.86;
    rim.push({ x: Math.cos(a) * d, z: Math.sin(a) * d });
  }
  solid(c, px, PROP_LOOK.stone, polygon(rim));
  rim.forEach((a, i) => {
    const b = rim[(i + 1) % rim.length];
    const turn = facing2(a, b) * 0.5 + (i % 2 ? 0.2 : -0.2);
    c.fillStyle = tone(PROP_LOOK.stone, 1 + turn);
    c.fill(polygon([{ x: 0, z: 0 }, a, b]));
  });
  disc(c, 0, 0, 0.6, tone(PROP_LOOK.stone, 0.45));
  const top = polygon(raggedPoints(0.52, 11, rng));
  c.fillStyle = sheen(c, PROP_LOOK.stone, 0.52, 0, 0, 1.6, 1.05);
  c.fill(top);
  bevel(c, px, top, PROP_LOOK.stone, 1);
  carved(c, PROP_LOOK.stone, px, -0.25, -0.05, 0.15, 0.22);
};

/** A column's shaft fallen on the floor: a long drum rounded as a cylinder, its flutes along it, its drums' seams
 *  across, its broken end jagged. */
const shaft: Painter = (c, _m, o, px) => {
  const rng = seedAt(o);
  const half = 1.65, side = 0.5;
  const body: Point[] = [{ x: -half, z: -side }];
  for (let i = 0; i <= 5; i++) body.push({ x: half - rng() * 0.25, z: -side + (i / 5) * side * 2 });
  body.push({ x: -half, z: side });
  const shape = polygon(body);
  solid(c, px, barrel(c, PROP_LOOK.stone, side), shape);
  c.save();
  c.clip(shape);
  for (const z of [-0.3, -0.1, 0.1, 0.3]) line(c, tone(PROP_LOOK.stone, 0.72, 0.7), px * 0.6, -half, z, half, z);
  for (const x of [-0.55, 0.55]) carved(c, PROP_LOOK.stone, px, x, -side, x, side);
  c.restore();
  c.beginPath();
  c.ellipse(-half, 0, 0.14, side, 0, 0, Math.PI * 2);
  c.fillStyle = sheen(c, PROP_LOOK.stone, side, -half, 0, 1.25, 0.85);
  c.fill();
};

/** A drum broken off a fallen shaft, rounded as one. */
const drum: Painter = (c, _m, _o, px) => {
  const shape = box(-0.45, -0.55, 0.9, 1.1);
  solid(c, px, barrel(c, PROP_LOOK.stone, 0.55), shape);
  for (const z of [-0.25, 0, 0.25]) line(c, tone(PROP_LOOK.stone, 0.72, 0.7), px * 0.6, -0.45, z, 0.45, z);
};

/** A sarcophagus: its plinth, a bevelled lid set in from its edge with a carved border and cross; the open one's lid
 *  pushed aside, its hollow dark. */
const tomb: Painter = (c, mark, _o, px) => {
  const half = 1.35, side = 0.62;
  const body = box(-half, -side, half * 2, side * 2);
  solid(c, px, sheen(c, PROP_LOOK.stone, half, 0, 0, 1.1, 0.7), body);
  if (mark.open) {
    const hollow = c.createLinearGradient(light.x * side, light.z * side, -light.x * side, -light.z * side);
    hollow.addColorStop(0, '#050404');
    hollow.addColorStop(1, '#2a2622');
    c.fillStyle = hollow;
    c.fillRect(-half + 0.2, -side + 0.18, half * 2 - 0.4, side * 2 - 0.36);
    c.save();
    c.translate(0.35, 0.3);
    c.rotate(0.45);
    lightFor(lightTurn + 0.45);
    lid(c, px, half * 0.9, side * 0.85, true);
    c.restore();
    lightFor(lightTurn);
    return;
  }
  lid(c, px, half - 0.16, side - 0.14, false);
};

/** A sarcophagus's lid, `half` by `side` m: bevelled, a border carved round it and a cross on it, cast a shadow if
 *  it lies over the floor (`lifted`). */
function lid(c: CanvasRenderingContext2D, px: number, half: number, side: number, lifted: boolean): void {
  const shape = box(-half, -side, half * 2, side * 2);
  const fill = sheen(c, PROP_LOOK.stone, half, 0, 0, 1.4, 0.9);
  if (lifted) solid(c, px, fill, shape);
  else {
    c.fillStyle = fill;
    c.fill(shape);
  }
  bevel(c, px, shape, PROP_LOOK.stone, 1.5);
  const inset = 0.2;
  const border: [number, number][] = [[-half + inset, -side + inset], [half - inset, -side + inset],
    [half - inset, side - inset], [-half + inset, side - inset]];
  border.forEach(([x0, z0], i) => {
    const [x1, z1] = border[(i + 1) % 4];
    carved(c, PROP_LOOK.stone, px, x0, z0, x1, z1);
  });
  carved(c, PROP_LOOK.stone, px, -half * 0.5, 0, half * 0.5, 0);
  carved(c, PROP_LOOK.stone, px, -half * 0.22, -side * 0.5, -half * 0.22, side * 0.5);
}

/** A headstone: a slab across its row, rounded at its top edge, bevelled, lichen on it. */
const grave: Painter = (c, mark, o, px) => {
  const rng = seedAt(o);
  const size = mark.size ?? 1;
  const half = 0.42 * size, thick = 0.16 * size;
  const shape = new Path2D();
  shape.moveTo(-half, thick);
  shape.lineTo(-half, -thick * 0.2);
  shape.quadraticCurveTo(0, -thick * 2.2, half, -thick * 0.2);
  shape.lineTo(half, thick);
  shape.closePath();
  solid(c, px, sheen(c, PROP_LOOK.stone, half, 0, 0, 1.4, 0.8), shape);
  bevel(c, px, shape, PROP_LOOK.stone, 0.9);
  disc(c, (rng() - 0.5) * half, (rng() - 0.5) * thick, 0.07 * size, tone(PROP_LOOK.moss, 0.9, 0.8));
};

/** A stone cross: its arm across the row, its foot's block under it, bevelled as one. */
const cross: Painter = (c, mark, _o, px) => {
  const size = mark.size ?? 1;
  const shape = new Path2D();
  shape.rect(-0.45 * size, -0.09 * size, 0.9 * size, 0.18 * size);
  shape.rect(-0.12 * size, -0.3 * size, 0.24 * size, 0.6 * size);
  solid(c, px, sheen(c, PROP_LOOK.stone, 0.45 * size, 0, 0, 1.4, 0.8), shape);
  bevel(c, px, shape, PROP_LOOK.stone, 0.9);
};

/** A dead tree: its bare limbs forking into twigs, its shadow on the ground (`minimapBareTree.ts`). */
const deadTree: Painter = (c, mark, o, px) => bareTree(c, mark.size ?? 2, px, seedAt(o));

/** The Thornwood's young oaks: their crowns. */
const tree: Painter = (c, mark, o, px) => crown(c, mark.size ?? 2, px, seedAt(o));

/** A stump: its ridged bark round its cut, the cut's rings and a crack, lit across. */
const stump: Painter = (c, _m, o, px) => {
  const rng = seedAt(o);
  const bark = polygon(raggedPoints(0.86, 16, rng).map((p) => ({ x: p.x * 0.95, z: p.z * 0.95 })));
  solid(c, px, dome(c, PROP_LOOK.bark, 0.86), bark);
  const cut = round(0.6);
  c.fillStyle = dome(c, PROP_LOOK.wood, 0.6, 0, 0, 1.45, 0.85);
  c.fill(cut);
  bevel(c, px, cut, PROP_LOOK.wood, 1);
  c.lineWidth = px * 0.6;
  c.strokeStyle = tone(PROP_LOOK.wood, 0.68, 0.8);
  for (const r of [0.16, 0.3, 0.44]) {
    c.beginPath();
    c.arc(0.03, 0.02, r, 0, Math.PI * 2);
    c.stroke();
  }
  const a = rng() * Math.PI * 2;
  line(c, tone(PROP_LOOK.bark, 0.6), px * 0.9, 0, 0, Math.cos(a) * 0.58, Math.sin(a) * 0.58);
};

/** A fallen log: its bark rounded as a cylinder and furrowed along it, its cut ends' rings, moss on its top. */
const log: Painter = (c, _m, o, px) => {
  const rng = seedAt(o);
  const half = 2.15, side = 0.5;
  const shape = box(-half, -side, half * 2, side * 2);
  solid(c, px, barrel(c, PROP_LOOK.bark, side), shape);
  c.save();
  c.clip(shape);
  for (let i = 0; i < 6; i++) {
    const z = -side + (i + 0.5) * (side * 2 / 6) + (rng() - 0.5) * 0.06;
    line(c, tone(PROP_LOOK.bark, 0.6, 0.8), px * 0.6, -half, z, half, z + (rng() - 0.5) * 0.1);
  }
  const moss = polygon(raggedPoints(0.7, 10, rng, 0.35).map((p) => ({ x: p.x - 0.2, z: p.z + light.z * 0.28 })));
  c.fillStyle = dome(c, PROP_LOOK.moss, 0.7, -0.2, light.z * 0.28, 1.35, 0.8);
  c.fill(moss);
  c.restore();
  for (const x of [-half, half]) {
    c.beginPath();
    c.ellipse(x, 0, 0.17, side, 0, 0, Math.PI * 2);
    c.fillStyle = sheen(c, PROP_LOOK.wood, side, x, 0, 1.4, 0.85);
    c.fill();
    c.lineWidth = px * 0.5;
    c.strokeStyle = tone(PROP_LOOK.wood, 0.65, 0.8);
    c.beginPath();
    c.ellipse(x, 0, 0.08, side * 0.5, 0, 0, Math.PI * 2);
    c.stroke();
  }
};

/** A boulder: split faces, each lit as it turns. */
const rock: Painter = (c, mark, o, px) => {
  const rng = seedAt(o);
  faceted(c, px, PROP_LOOK.stone, raggedPoints((mark.size ?? 1) * 0.95, 8, rng), rng);
};

/** The Thornwood's glowcaps: a cluster of glowing domed caps, pale spots on them. */
const shroom: Painter = (c, _m, o, px) => {
  const rng = seedAt(o);
  glow(c, 1.9, PROP_LOOK.glow, 0.75);
  const caps: { x: number; z: number; r: number }[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + rng();
    const d = i ? 0.4 : 0;
    caps.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, r: 0.26 + rng() * 0.14 });
  }
  caps.sort((a, b) => a.r - b.r);
  for (const cap of caps) {
    solid(c, px, dome(c, PROP_LOOK.glow, cap.r, cap.x, cap.z, 1.5, 0.7), round(cap.r, cap.x, cap.z));
    for (let i = 0; i < 3; i++) {
      const a = rng() * Math.PI * 2;
      const d = cap.r * 0.55 * rng();
      disc(c, cap.x + Math.cos(a) * d, cap.z + Math.sin(a) * d, cap.r * 0.13, 'rgba(240,255,250,.85)');
    }
  }
};

/** A prop with no mark: a rounded stone the size of its circle. */
const plain: Painter = (c, _m, o, px) => {
  const r = Math.max(o.r, px);
  solid(c, px, dome(c, PROP_LOOK.stone, r), round(r));
};

const PAINTERS: Record<Exclude<PropMark['shape'], 'part'>, Painter> = {
  beacon, bonfire, brazier, column, cross, deadTree, drum, grave, log, menhir, obelisk, rock, shaft, shroom, stump,
  tomb, tree,
};

/** how much larger than they stand a prop is drawn: at the minimap's 3 px a metre a column's flutes and a
 *  headstone's slab were a pixel or two, pale dots */
const DRAWN_LARGER = 1.45;

/** the order props are painted in: what lies flat first, what stands over it after, trees' crowns last */
const LAYER: Partial<Record<PropMark['shape'], number>> = { tree: 2, deadTree: 2, beacon: 1, bonfire: 1, brazier: 1 };

/** how far each prop reaches from its middle (m; the sized ones' of their size), its fallen shadow with it */
const REACH: Record<PropMark['shape'], number> = {
  beacon: 2, bonfire: 2.6, brazier: 2.6, column: 1, cross: 0.6, deadTree: 2, drum: 0.9, grave: 0.6, log: 2.5,
  menhir: 1.3, obelisk: 1.25, part: 1.1, rock: 1.2, shaft: 1.9, shroom: 1.9, stump: 1.1, tomb: 1.65, tree: 1.25,
};
/** how far a prop's soft shadow and its outline spill past it (px) */
export const SPILL = 8;
/** the props whose light is added over what's under them (`shine`): a picture of their own can't hold it, so they're
 *  painted each time */
const LIT_OVER: ReadonlySet<PropMark['shape']> = new Set(['beacon', 'bonfire', 'brazier']);

/** The size a prop's reach is measured by (m): its mark's, or its circle's where it's a plain stone. */
function sizeOf(mark: PropMark, o: Obstacle, px: number): number {
  if (mark.shape === 'part') return Math.max(o.r, px);
  if (mark.shape === 'deadTree' || mark.shape === 'tree') return mark.size ?? 2;
  return Math.max(1, mark.size ?? 1);
}

/** an unmarked prop's mark: a plain stone */
const UNMARKED: PropMark = { shape: 'part' };

/** the turn of the prop being painted, so a painter that turns a part of it can turn the light with it and back */
let lightTurn = 0;

/** Where a prop is drawn: its middle and how far it reaches from it (px of the minimap's 200, but for `SPILL`), and
 *  all else its picture is drawn from. */
export interface PropPlace {
  x: number;
  z: number;
  reach: number;
  look: string;
}

/** Where each prop of `list` is drawn, `s` px a metre. */
export function propPlaces(list: readonly Obstacle[], s: number): Map<Obstacle, PropPlace> {
  const metre = s * DRAWN_LARGER;
  const places = new Map<Obstacle, PropPlace>();
  for (const o of list) {
    if (o.mark?.shape === 'part') continue;
    const mark = o.mark ?? UNMARKED;
    const reach = REACH[mark.shape] * sizeOf(mark, o, 1 / metre) * metre;
    const look = `${mark.shape}|${mark.size}|${mark.along ?? 0}|${mark.open}|${o.r}`;
    places.set(o, { x: o.x * s, z: o.z * s, reach, look });
  }
  return places;
}

/** Every prop of `places` on `c` (its origin the arena's middle), `s` px a metre: each as it looks from above, turned
 *  along its long side, lit from the arena's top left. Each is painted once and its picture kept while it stands
 *  (`minimapStamps.ts`). */
export function drawProps(c: CanvasRenderingContext2D, places: ReadonlyMap<Obstacle, PropPlace>, s: number): void {
  const layer = (o: Obstacle): number => LAYER[o.mark?.shape ?? 'part'] ?? 0;
  const drawn = [...places].sort(([a], [b]) => layer(a) - layer(b));
  for (const [o, { x, z, reach, look }] of drawn) {
    const mark = o.mark ?? UNMARKED;
    const paint = mark.shape === 'part' ? plain : PAINTERS[mark.shape];
    const turn = mark.along ?? 0;
    const metre = s * DRAWN_LARGER;
    const painted = (on: CanvasRenderingContext2D): void => {
      lightTurn = turn;
      lightFor(turn);
      on.save();
      on.translate(o.x * s, o.z * s);
      on.scale(metre, metre);
      on.rotate(turn);
      on.lineJoin = 'round';
      paint(on, mark, o, 1 / metre);
      on.restore();
    };
    if (LIT_OVER.has(mark.shape)) {
      painted(c);
      continue;
    }
    layPlaced(c, o, look, x, z, reach, SPILL, painted);
  }
  lightFor(0);
}
