// The old ruins behind the hall of heroes (data/trials.ts `RUINS`, `CRACK`; its object data/places/ruins.ts): what's
// left of a building older than the village, near the hall's foundation: stubs of its walls in courses of worn
// ashlar broken off at ragged heights, a column's stump and its drums fallen in the grass, blocks lying where they
// fell; and between them an outcrop of the hill's rock split by a dark crack, the way down into the stone chamber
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
import { mulberry, TAU } from '../../util';
import type { PlaceKit } from '../placeKit';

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
  // --- the outcrop: two shoulders of rock leant together over the crack, a capstone behind them ---
  for (const [side, seed, w, h] of [[-1.55, 41, 1.15, 1.7], [1.5, 42, 1.05, 1.5]] as const) {
    const [x, z] = fromCrack(side, -0.6);
    const rock = add(greyed(boulderGeo(seed, 1, 2), seed), M.fireStones, x, 0.35, z, CRACK.facing);
    rock.scale.set(w, h, 1.1);
    rock.rotation.z = -Math.sign(side) * 0.12;
    obstacles.push({ x, z, r: 1.25, h: 2.2 });
  }
  {
    const [x, z] = fromCrack(0, -1.5);
    const cap = add(greyed(boulderGeo(43, 1, 2), 2), M.fireStones, x, 1.5, z, CRACK.facing + 0.5);
    cap.scale.set(1.9, 1.3, 1.1);
    obstacles.push({ x, z, r: 1.3, h: 2.5 });
  }
  // (the crack itself: dark going in, narrowing as it rises)
  const dark = new UnlitMaterial({ color: 0x020203 });
  const { Outline } = shapes;
  const cleft = new Outline();
  cleft.moveTo(-0.42, 0); cleft.lineTo(0.38, 0); cleft.lineTo(0.22, 1.2); cleft.lineTo(0.06, 2.0); cleft.lineTo(-0.12, 1.5);
  cleft.lineTo(-0.3, 0.8); cleft.lineTo(-0.42, 0);
  {
    const [x, z] = fromCrack(0, -0.25);
    const mouth = new Mesh(shapes.flat(cleft), dark);
    mouth.position.set(x, 0.01, z);
    mouth.rotation.y = CRACK.facing;
    mouth.scale.set(1.5, 1.25, 1);
    mouth.name = 'crack';
    ruins.add(mouth);
    // (a sliver of the stone's light down in it, waking as Hollis's quest is begun: shut, the crack is dark)
    const seep = new Outline();
    seep.moveTo(-0.12, 0.05); seep.lineTo(0.1, 0.05); seep.lineTo(0.05, 1.0); seep.lineTo(0.0, 1.5);
    seep.lineTo(-0.06, 1.05); seep.lineTo(-0.12, 0.05);
    const glow = nearGlow(new UnlitMaterial({
      color: new Color(CHAMBER.vein), transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false,
    }));
    const sliver = new Mesh(shapes.flat(seep), glow);
    sliver.position.set(x + Math.sin(CRACK.facing) * 0.01, 0.02, z + Math.cos(CRACK.facing) * 0.01);
    sliver.rotation.y = CRACK.facing;
    sliver.scale.set(1.5, 1.25, 1);
    sliver.userData.noBake = true;
    ruins.add(sliver);
    let shown = 0;
    kit.updaters.push((dt, t) => {
      const open = (G.profile as { questTrials?: { started?: boolean } }).questTrials?.started ? 1 : 0;
      shown += (open - shown) * Math.min(1, dt * 2);
      // (breathing as the stone below does, at its slow pulse)
      glow.opacity = shown * (0.55 + 0.25 * Math.sin(t * Math.PI * 2 * CHAMBER.pulse));
      sliver.visible = shown > 0.01;
    });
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
