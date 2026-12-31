// The guide's large pictures of a hero (`heroes.ts`): himself in his starting gear with a way's weapon in his hands
// (`heroWays.ts`), caught in the middle of what he does with it, drawn by the engine as the guide's other pictures
// are (`portraits.ts`) and cut out for the page to set in its painted scene (`heroScene.ts`).
import { CLASSES } from '../../data/classes/index';
import { RARITIES } from '../../data/items';
import { Dye } from '../../entities/models/dye';
import { headFor } from '../../entities/models/head';
import { rangerOutfit } from '../../entities/models/rangerOutfit';
import { grownFace } from '../../entities/models/person/growing';
import { basesFor, gearOf, makeItem } from '../../loot/items';
import { modelSteps } from '../../entities/models/index';
import { heroHead, type HeroHead } from '../../entities/models/person/heroHead';
import type { ActionState, AnimState, ClassDef, Model, Profile } from '../../types';
import { groundHeight } from '../../world/ground';
import { waysOf } from './heroWays';

/** a large picture's id: its class and its way */
export type HeroArt = `art:${string}:${string}`;
export const heroArt = (cls: string, way: string): HeroArt => `art:${cls}:${way}`;
export const isHeroArt = (id: string): id is HeroArt => id.startsWith('art:');

/** The people worker makes the ranger's face and outfit together. The Hall's look may have a different coat.
 *  Request the starter outfit ahead of his first weapon illustration. HeroHead shares this request. */
export function prepareStarterOutfit(id: string): void {
  const cls = CLASSES[id];
  if (cls.model !== 'ranger') return;
  const tier = (slot: 'chest' | 'hands'): number => {
    const item = cls.starterGear.find((piece) => piece.slot === slot);
    return item ? RARITIES.findIndex((r) => r.id === item.rarity) : -1;
  };
  const told = rangerOutfit(tier('chest'), tier('hands'), new Dye('green'));
  void grownFace(headFor(cls.model), 'far', told);
}

/** A pose held: the action he is in the middle of `t` (its share) and what else his model is told. */
export interface Held {
  action?: Omit<ActionState, 't'> & { t: number };
  /** what his body is told besides (`AnimState`) */
  also?: Partial<AnimState>;
  /** how far round his front the camera stands (rad: + to his left) */
  round: number;
  /** how far up it looks from (rad: under 0 from below, which makes him tall) */
  down: number;
  /** how much larger than fits his scene he's shown, his feet where they were: one whose blade stands over his head,
   *  fitted by its tip, was half the size of the others */
  grow?: number;
  /** minimum time (s) for a change of stance to settle before the picture */
  settle?: number;
}

/** what each hero does with each way's weapon; one with no pose of its own stands at rest */
export const POSES: Record<string, Record<string, Held>> = {
  warrior: {
    // (at rest, his sword at his side: raised in the block it stood through his name, and he was half the size)
    shield: { round: 0.5, down: -0.1, grow: 1.1 },
    // (at rest, the great sword on his shoulder: raised over his head, his arms hid his face)
    twoHanded: { round: 0.5, down: -0.1 },
    dual: { action: { name: 'flurry', t: 0.6 }, round: 0.4, down: -0.1 },
    oneHanded: { action: { name: 'chop', t: 0.5 }, also: { swordDraw: 1 }, round: 0.4, down: -0.1 },
    // After a one-handed strike, the shorter settle left the feet and shield offset from a fresh block.
    shieldBare: { action: { name: 'block', t: 1 }, round: -0.35, down: -0.1, settle: 1.6 },
    // (from the side his fists leave his face to: from the other one covered his mouth)
    bare: { also: { guard: true }, round: -1.05, down: -0.12 },
  },
  mage: {
    arcane: { action: { name: 'point', t: 0.6 }, round: 0.3, down: -0.1 },
    fire: { action: { name: 'cast', t: 0.55 }, round: 0.5, down: -0.1 },
    lightning: { action: { name: 'point', t: 0.4 }, also: { charge: 1 }, round: 0.35, down: -0.1 },
    healing: { action: { name: 'point', t: 0.5 }, round: 0.5, down: -0.1 },
    bare: { action: { name: 'channel', t: 1, time: 1, open: 1, hands: 'both' }, round: 0.7, down: -0.1 },
  },
  ranger: {
    bow: { action: { name: 'bow', t: 0.55, draw: 1, pitch: 0.12, yaw: 0, arrows: 1, fan: 0 }, round: 0.75, down: -0.08 },
    crossbow: { action: { name: 'bow', t: 0.55, draw: 1, pitch: 0, yaw: 0, arrows: 1, fan: 0 }, round: 0.6,
      down: -0.08 },
  },
};

/** how long he comes into his pose and in what steps (s): his arms ease into it and his cloth settles. Twice as long in
 *  steps of a 30th, it was half a picture's work and over 2 s of a slow PC's for them all, and looked the same
 *  (`lab guidewalk --heroes` compares each with the long one) */
export const SETTLE = { s: 0.8, step: 1 / 20 };
/** the moment of his idle he's caught at (s), however he came to it */
const CAUGHT_AT = 2;
/** how many of those steps run between two rests of the page's frame */
const STEPS_A_PIECE = 1;

export const heldOf = (id: HeroArt): Held => {
  const [, cls, way] = id.split(':');
  return POSES[cls]?.[way] ?? { round: 0.45, down: -0.08 };
};

/** `model` brought into `held`, some steps a piece. */
export function* posed(model: Pick<Model, 'animate'>, held: Held): Generator<void, void, undefined> {
  const { step } = SETTLE;
  const s = Math.max(SETTLE.s, held.settle ?? 0);
  const steps = Math.round(s / step);
  for (let at = 0; at < steps; at++) {
    const done = Math.min(1, (at * step) / (s * 0.6));
    const { action } = held;
    // (a draw comes back as a hand draws it, and a held pose is come into; its share stands from then on)
    const now = action && { ...action, t: action.t * done, ...(action.draw === undefined ? {} : { draw: action.draw * done }) };
    model.animate({ t: CAUGHT_AT - (steps - 1 - at) * step, dt: step, phase: 0, move: 0, action: now ?? null, hit: 0, dead: -1, nocked: 1,
      ...held.also });
    if (at % STEPS_A_PIECE === STEPS_A_PIECE - 1) yield;
  }
}

/** What a new hero of `cls` starts in, each piece plain: a coat's finish follows its item's name (`finishOf` in
 *  `models/trailcoat.ts`), and with the affix a common one may roll the ranger's was green, blue or plum by chance. */
export function startingGear(cls: ClassDef): Profile['equipped'] {
  const equipped: Profile['equipped'] = {};
  for (const { slot, rarity, ilvl } of cls.starterGear) {
    const base = basesFor(slot, cls)[0];
    equipped[slot] = { ...makeItem({ slot, rarity, ilvl, cls, base }), name: base };
  }
  return equipped;
}

/** each hero built for his pictures, till none of his is left to make (`letGoBodies`): built again for each way
 *  clicked, he was gone from his page 50 to 70 frames a click (from play: "when I click it reloads everything") */
const bodies = new Map<string, Model>();
/** his grown head on each of them, null for one with no place for it */
const heads = new Map<string, HeroHead | null>();
/** each hero partway through his build: gone on with by the next of his pictures, if this one gives way to a click */
const building = new Map<string, Generator<void, Model, undefined>>();

/** The hero of class `clsId` in his starting gear, or with `wayId`'s weapon in his hands: built in his build's own
 *  pieces unless he stands already from another of his pictures, and only dressed then. */
export function* dressed(clsId: string, wayId: string | null): Generator<void, Model, undefined> {
  const cls = CLASSES[clsId];
  let model = bodies.get(clsId);
  if (!model) {
    const steps = building.get(clsId) ?? modelSteps(cls.model);
    building.set(clsId, steps);
    // (each piece asked for here: a `yield*` given up would end his build with it)
    try {
      let next = steps.next();
      for (; !next.done; next = steps.next()) yield;
      model = next.value;
      bodies.set(clsId, model);
      building.delete(clsId);
    } catch (err) {
      building.delete(clsId);
      throw err;
    }
    // (his gear made and put on in steps of their own, after his body's last piece: in that piece, a hero's picture
    // took 16 to 17 ms of one frame, `lab guide`)
    yield;
  }
  const equipped = startingGear(cls);
  if (wayId) {
    delete equipped.weapon;
    delete equipped.offhand;
    Object.assign(equipped, waysOf(cls).find((way) => way.id === wayId)?.equipped);
  }
  yield;
  model.setGear?.(gearOf(cls, equipped));
  // (his feet find the live world's floor, whose dais stands at the origin: rooted under it, he crouched)
  model.root.position.y = groundHeight(0, 0);
  model.reset?.();
  yield;
  return model;
}

/** The hero of class `clsId` that stands dressed, once he has his grown head on (or, unless it `waits`, whether or not it
 *  has come), the body and clothes that come with one following him as he's posed. */
export function* headed(clsId: string, waits: boolean): Generator<void, Pick<Model, 'root' | 'animate' | 'joints'>, undefined> {
  const model = bodies.get(clsId)!;
  if (!heads.has(clsId)) heads.set(clsId, heroHead(model));
  const head = heads.get(clsId);
  if (head) {
    // (one hero stands for all of his pictures: his face going on from one to the next, some would catch him in a blink)
    head.atRest = true;
    let come = !waits;
    void head.ready.then(() => { come = true; });
    while (!come) yield;
  }
  return {
    root: model.root, joints: model.joints,
    animate: (now) => {
      model.animate(now);
      head?.frame(now.dt);
      // (how far the game's own camera is says nothing of a picture)
      head?.seenFrom(Infinity);
    },
  };
}

/** The class of the hero `id`'s picture is of, large or small; none for another's. */
export function heroIn(id: string): string | null {
  const [kind, cls] = id.split(':');
  return kind === 'art' || kind === 'hero' ? cls : null;
}

/** Every hero built for his pictures let go but those of `wanted` classes. */
export function letGoBodies(wanted: (string | null)[]): void {
  for (const cls of building.keys()) if (!wanted.includes(cls)) building.delete(cls);
  for (const [cls, model] of bodies) {
    if (wanted.includes(cls)) continue;
    bodies.delete(cls);
    heads.get(cls)?.dispose();
    heads.delete(cls);
    model.dispose?.();
  }
}
