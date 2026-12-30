// What moves in the attic, found by name in its built room (which a worker may have built: a table of its parts would
// not come back with it): the round window's shutters, with the light they let in, and the light found there. The quest
// turns them (game/atticQuest.ts).
import { Color, Vec3, type Mesh, type Node, type PointLight } from '../engine/api/index.ts';
import { BOUNCES, DEN } from '../data/houses/attic';
import type { Obstacle } from '../types';
import { lerp } from '../util';
import { drapeCloth } from './atticDen';
import { atticShaft, type AtticShaft } from './atticShaft';

/** the window's light, and the found lamp's, at their full */
export const ATTIC_LIGHT = { window: 2.8, found: 2.6 };
/** the window's light by day and by night: its colour, what the room gives back of it, and how strong both are */
const SUN = { sky: new Color(0xffe2b4), back: new Color(0xf0d2a4), strong: 1.5 };
const MOON = { sky: new Color(0xbcd2ff), back: new Color(0xaeb6c8), strong: 0.85 };
/** how far a leaf turns, thrown right back (rad) */
const OPEN = 2.72;

export interface AtticMoves {
  /** the shutters, 0 shut to 1 folded back, and the daylight or moonlight let in with them */
  shutters(k: number): void;
  /** the village's hour outside: 0 by day to 1 by night */
  night(n: number): void;
  /** the wardrobe across the den, 0 where it stood to 1 turned out of the way */
  wardrobe(k: number): void;
  /** the cloth over the horn, 0 lying to 1 in the hand at `at` (the attic's frame) */
  cloth(k: number, at?: Vec3): void;
  /** the horn on the chest, or gone from it (carried, and then over the gate), and the cloth with it */
  hornThere(on: boolean): void;
  /** the horn's own glow as the light first finds it, 0 to 1 */
  found(k: number): void;
  update(t: number): void;
}

const named = (g: Node, name: string): Node => {
  const it = g.getObjectByName(name);
  if (!it) throw new Error(`the attic has no "${name}"`);
  return it;
};

let moves: AtticMoves | null = null;
/** The attic's, once its room is made. */
export const atticMoves = (): AtticMoves | null => moves;

export function adoptAttic(g: Node, obstacles: Obstacle[]): AtticMoves {
  const leaves = [-1, 1].map((side) => ({ side, leaf: named(g, `shutter ${side}`) }));
  const sky = named(g, 'window light') as PointLight, found = named(g, 'found light') as PointLight;
  const bounces = BOUNCES.map((_at, k) => named(g, `bounce ${k}`) as PointLight);
  const wardrobe = named(g, 'den wardrobe'), cloth = named(g, 'den cloth') as Mesh, horn = named(g, 'den horn');
  const hand = new Vec3();
  // (what stands in a hero's way: along its length, wherever it stands)
  const blocks: Obstacle[] = Array.from({ length: 4 }, () => ({ x: 0, z: 0, r: 0.27, h: DEN.wardrobe.h }));
  obstacles.push(...blocks);
  let lies = -1;
  const shaft: AtticShaft = atticShaft();
  g.add(shaft.group);
  let open = 0, dark = 0;
  const light = (): void => {
    const strong = open * lerp(SUN.strong, MOON.strong, dark);
    sky.color.copy(SUN.sky).lerp(MOON.sky, dark);
    sky.intensity = ATTIC_LIGHT.window * strong;
    bounces.forEach((l, n) => {
      l.color.copy(SUN.back).lerp(MOON.back, dark);
      l.intensity = BOUNCES[n][3] * strong;
    });
    shaft.open(open, dark);
  };
  moves = {
    shutters(k) {
      for (const { leaf, side } of leaves) leaf.rotation.y = side * k * OPEN;
      open = k;
      light();
    },
    night(n) {
      if (Math.abs(n - dark) < 0.004) return;
      dark = n;
      light();
    },
    wardrobe(k) {
      const turn = DEN.turns * k;
      wardrobe.rotation.y = turn;
      blocks.forEach((o, n) => {
        const along = (n + 0.5) * (DEN.wardrobe.w / blocks.length);
        o.x = wardrobe.position.x + Math.cos(turn) * along;
        o.z = wardrobe.position.z - Math.sin(turn) * along;
      });
    },
    cloth(k, at) {
      if (k === lies && k === 0) return;
      lies = k;
      if (at) hand.copy(at).sub(cloth.position);
      drapeCloth(cloth.geometry, k, hand);
    },
    hornThere(on) { horn.visible = cloth.visible = on; },
    found(k) { found.intensity = ATTIC_LIGHT.found * k; },
    update: shaft.update,
  };
  moves.shutters(0);
  moves.wardrobe(0);
  return moves;
}
