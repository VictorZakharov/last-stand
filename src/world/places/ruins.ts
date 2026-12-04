// The old ruins behind the hall of heroes (data/trials.ts `RUINS`, `CRACK`; its object data/places/ruins.ts): what's
// left of a building older than the village, near the hall's foundation: stubs of its walls in courses of worn
// ashlar broken off at ragged heights, a column's stump and its drums fallen in the grass, blocks lying where they
// fell; and between them an outcrop of the hill's rock, a boulder split by a dark crack, the way down into the chamber
// (game/trialsQuest.ts keeps it shut until Hollis's quest is begun). Always there, for every hero. In the village's own
// materials, so it's lit and thinned as what stands free round it is; its circles into the obstacles, never the wall
// (the wall bounds the village from its middle out). Built with the village's other places by world/places.ts.
import {
  AdditiveBlending, Color, floats, Mesh, Node, UnlitMaterial, type Geometry, type Material,
} from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { CHAMBER, CRACK, RUINS } from '../../data/trials';
import { nearGlow } from '../../core/materials';
import { G } from '../../state';
import { boulderGeo, boxWithUV } from '../props';
import { brokenShaft, FACE, outcropStone, splitHalf, splitOutline } from '../trials/crack';
import { mulberry, TAU } from '../../util';
import type { PlaceKit } from '../placeKit';

/** how far into the split its dark back stands (m from the mouth), and the split boulder's seed */
const SPLIT_BACK = FACE.back + 0.2, SPLIT_SEED = 47;
/** the outcrop's loose boulders: each across and out from the crack's mouth (m), how high its middle stands (m), how
 *  round it is (m) and a seed; the first two its shoulders, one wedged up behind, the rest lying at its foot */
const STONES: readonly (readonly [number, number, number, number, number])[] = [
  [-1.95, -0.85, 0.2, 0.95, 51], [1.85, -0.6, 0.15, 0.78, 52], [0.55, -1.55, 1.75, 0.62, 53],
  [-1.35, 0.35, 0.05, 0.36, 54], [1.3, 0.45, 0.04, 0.3, 55], [-2.7, 0.1, 0.03, 0.42, 56],
];
/** the columns framing the crack: each where it stands (across and out from the crack's mouth, m), its height, how
 *  far its break falls across it (m) and a seed for its chips */
const COLUMNS: readonly (readonly [number, number, number, number, number])[] = [[-2.85, 0.45, 2.6, 0.8, 3], [2.75, 0.3, 1.25, 0.45, 5]];

/** `points` as an outline to fill */
function outlineOf(points: [number, number][]): InstanceType<typeof shapes.Outline> {
  const o = new shapes.Outline();
  o.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) o.lineTo(x, y);
  o.lineTo(points[0][0], points[0][1]);
  return o;
}

/** a field stone's colours (its vertices': the campfire's stones are coloured the same way) */
const GREYS = [[0.62, 0.62, 0.64], [0.55, 0.56, 0.6], [0.68, 0.65, 0.6]] as const;

/** `g` coloured one grey of `GREYS`, a little darker toward its foot (as `fireStones` wants its vertices' colours) */
function greyed(g: Geometry, pick: number): Geometry {
  const p = g.attributes.position, colour = new Float32Array(p.count * 3), [r, gr, b] = GREYS[pick % GREYS.length];
  for (let i = 0; i < p.count; i++) {
    const k = 0.75 + 0.25 * Math.min(1, Math.max(0, p.getY(i) + 0.4));
    colour.set([r * k, gr * k, b * k], i * 3);
  }
  g.setAttribute('color', floats(colour, 3));
  return g;
}

/** The ruins and the crack. */
export function build(kit: PlaceKit): void {
  const { scene, M, obstacles } = kit, rng = mulberry(4403);
  const ruins = new Node();
  ruins.name = 'ruins';
  scene.add(ruins);
  const add = (geo: Geometry, m: Material, x: number, y: number, z: number, turn = 0): Mesh => {
    const mesh = new Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.rotation.y = turn;
    mesh.castShadow = mesh.receiveShadow = true;
    ruins.add(mesh);
    return mesh;
  };
  /** a point `side` m across and `out` m out from the crack's mouth, in the world */
  const fromCrack = (side: number, out: number): [number, number] => {
    const s = Math.sin(CRACK.facing), c = Math.cos(CRACK.facing);
    return [CRACK.x + c * side + s * out, CRACK.z - s * side + c * out];
  };
  // --- the outcrop: a boulder of the hill's rock split top to bottom, boulders stacked round it ---
  const face = new Node();
  face.name = 'crack face';
  face.position.set(CRACK.x, 0, CRACK.z);
  face.rotation.y = CRACK.facing;
  ruins.add(face);
  for (const side of [-1, 1] as const) {
    const half = new Mesh(splitHalf(side, SPLIT_SEED), M.fireStones);
    // (each half leaning a little off the split, as a split stone settles)
    half.rotation.z = -side * 0.035;
    half.castShadow = half.receiveShadow = true;
    face.add(half);
    const [x, z] = fromCrack(side * 0.85, -FACE.back);
    obstacles.push({ x, z, r: 1.0, h: FACE.tall });
  }
  for (const [across, out, up, round, seed] of STONES) {
    const stone = new Mesh(outcropStone(seed, round, seed), M.fireStones);
    stone.position.set(across, up, out);
    stone.rotation.set((seed % 3) * 0.2, seed * 1.7, (seed % 2) * 0.15);
    stone.castShadow = stone.receiveShadow = true;
    face.add(stone);
    if (up > 1) continue;
    const [x, z] = fromCrack(across, out);
    obstacles.push({ x, z, r: round * 0.9, h: round * 1.3 });
  }
  // (the split dark going in: its back, and its floor running in under the rock)
  const dark = new UnlitMaterial({ color: 0x020203 });
  const back = new Mesh(shapes.flat(outlineOf(splitOutline(FACE.tall * 0.9, -0.03))), dark);
  back.position.z = -SPLIT_BACK;
  back.name = 'crack';
  face.add(back);
  const floor = new Mesh(shapes.plane(FACE.footGap * 3, SPLIT_BACK).rotateX(-Math.PI / 2), dark);
  floor.position.set(0, 0.012, -SPLIT_BACK / 2 + 0.3);
  face.add(floor);
  {
    // (a faint cold glow deep in it, waking as Hollis's quest is begun: shut, the crack is dark)
    const glow = nearGlow(new UnlitMaterial({
      color: new Color(CHAMBER.vein), transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false,
    }));
    const sliver = new Mesh(shapes.flat(outlineOf(splitOutline(FACE.tall * 0.55, 0.03))), glow);
    sliver.position.set(0, 0.05, -SPLIT_BACK + 0.02);
    sliver.userData.noBake = true;
    face.add(sliver);
    let shown = 0;
    kit.updaters.push((dt, t) => {
      const open = (G.profile as { questTrials?: { started?: boolean } }).questTrials?.started ? 1 : 0;
      shown += (open - shown) * Math.min(1, dt * 2);
      // (breathing as the stone below does, at its slow pulse)
      glow.opacity = shown * (0.4 + 0.2 * Math.sin(t * Math.PI * 2 * CHAMBER.pulse));
      sliver.visible = shown > 0.01;
    });
  }
  // --- broken columns framing it, a fallen drum and a lintel lying before it ---
  for (const [side, out, tall, fall, seed] of COLUMNS) {
    const [x, z] = fromCrack(side, out);
    add(boxWithUV(0.95, 0.24, 0.95, 0.5), M.freeAshlar, x, 0.12, z, CRACK.facing + 0.1);
    const shaft = add(brokenShaft(0.34, tall, fall, seed), M.freeCoping, x, 0.24, z, CRACK.facing + seed);
    shaft.rotation.z = side * 0.03;
    obstacles.push({ x, z, r: 0.55, h: tall + 0.24 });
  }
  {
    const [x, z] = fromCrack(-1.9, 1.9);
    const drum = add(shapes.cylinder(0.34, 0.34, 0.7, 14), M.freeCoping, x, 0.34, z, CRACK.facing + 0.9);
    drum.rotation.z = Math.PI / 2;
    obstacles.push({ x, z, r: 0.42, h: 0.7 });
    const [lx, lz] = fromCrack(1.7, 1.5);
    const lintel = add(boxWithUV(1.7, 0.42, 0.55, 0.5), M.freeAshlar, lx, 0.2, lz, CRACK.facing - 0.35);
    lintel.rotation.x = 0.08;
    obstacles.push({ x: lx, z: lz, r: 0.6, h: 0.42 });
  }
  // (rubble fallen before it, kept off its middle)
  for (let k = 0; k < 6; k++) {
    const side = (k % 2 ? 1 : -1) * (0.6 + rng() * 0.6), [x, z] = fromCrack(side, 0.2 + rng() * 0.6), r = 0.12 + rng() * 0.12;
    add(greyed(boulderGeo(60 + k, r, 1), k), M.fireStones, x, r * 0.25, z, rng() * TAU);
  }
  // --- the walls' stubs: courses of ashlar, each block a little off its neighbours, broken off at ragged heights ---
  const COURSE = 0.42, BLOCK = 0.78, THICK = 0.6;
  const stub = (x: number, z: number, turn: number, blocks: number, tallest: number): void => {
    const s = Math.sin(turn), c = Math.cos(turn);
    for (let b = 0; b < blocks; b++) {
      // (taller toward one end, as a wall falls)
      const courses = Math.max(1, Math.round(tallest * (1 - b / blocks) + rng() * 1.2 - 0.4));
      for (let k = 0; k < courses; k++) {
        const along = (b - (blocks - 1) / 2) * BLOCK + (k % 2 ? BLOCK / 2 : 0) * (b < blocks - 1 ? 1 : 0);
        const w = BLOCK - 0.03 - rng() * 0.05, h = COURSE - 0.02, d = THICK - rng() * 0.06;
        add(boxWithUV(w, h, d, 0.5), M.freeAshlar, x + c * along, k * COURSE + h / 2, z - s * along, turn + (rng() - 0.5) * 0.06);
      }
    }
    for (let b = 0; b < blocks; b += 1.5) {
      const along = (b - (blocks - 1) / 2) * BLOCK;
      obstacles.push({ x: x + c * along, z: z - s * along, r: 0.55, h: tallest * COURSE });
    }
  };
  stub(RUINS.x + 3.2, RUINS.z + 0.6, 0, 4, 5);
  stub(RUINS.x - 4.5, RUINS.z - 0.1, 0.35, 3, 3);
  stub(RUINS.x - 8.0, RUINS.z + 0.8, -0.2, 2, 2);
  // --- a column's stump, two of its drums fallen beside it, a block or two lying in the grass ---
  {
    const x = RUINS.x + 5.5, z = RUINS.z - 0.5;
    add(boxWithUV(1.0, 0.25, 1.0, 0.5), M.freeAshlar, x, 0.125, z, 0.3);
    add(shapes.cylinder(0.36, 0.38, 1.3, 14), M.freeCoping, x, 0.25 + 0.65, z);
    obstacles.push({ x, z, r: 0.6, h: 1.55 });
    for (const [dx, dz, turn] of [[1.3, 0.6, 0.4], [1.0, -0.7, 1.3]] as const) {
      const drum = add(shapes.cylinder(0.36, 0.36, 0.7, 14), M.freeCoping, x + dx, 0.36, z + dz, turn);
      drum.rotation.z = Math.PI / 2;
      obstacles.push({ x: x + dx, z: z + dz, r: 0.45, h: 0.72 });
    }
  }
  for (const [dx, dz] of [[-6.5, 1.0], [-2.2, -1.6], [2.6, -1.3]] as const) {
    const w = 0.6 + rng() * 0.3;
    add(boxWithUV(w, COURSE, THICK, 0.5), M.freeAshlar, RUINS.x + dx, COURSE / 2 - 0.05, RUINS.z + dz, rng() * TAU).rotation.x = (rng() - 0.5) * 0.15;
    obstacles.push({ x: RUINS.x + dx, z: RUINS.z + dz, r: 0.45, h: COURSE });
  }
}
