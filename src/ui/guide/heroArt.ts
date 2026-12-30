// The guide's large pictures of a hero (`heroes.ts`): himself in his starting gear with a way's weapon in his hands
// (`heroWays.ts`), caught in the middle of what he does with it, drawn by the engine as the guide's other pictures
// are (`portraits.ts`) and cut out for the page to set in its painted scene (`heroScene.ts`).
import { CLASSES } from '../../data/classes/index';
import { basesFor, gearOf, makeItem } from '../../loot/items';
import { modelSteps } from '../../entities/models/index';
import type { ActionState, AnimState, ClassDef, Model, Profile } from '../../types';
import { groundHeight } from '../../world/ground';
import { waysOf } from './heroWays';

/** a large picture's id: its class and its way */
export type HeroArt = `art:${string}:${string}`;
export const heroArt = (cls: string, way: string): HeroArt => `art:${cls}:${way}`;
export const isHeroArt = (id: string): id is HeroArt => id.startsWith('art:');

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
    shieldBare: { action: { name: 'block', t: 1 }, round: -0.35, down: -0.1 },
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

/** how long he comes into his pose (s), and in what steps: his arms ease into it and his cloth settles */
const SETTLES = 1.6;
const STEP = 1 / 30;
/** how many of those steps run between two rests of the page's frame */
const STEPS_A_PIECE = 2;

export const heldOf = (id: HeroArt): Held => {
  const [, cls, way] = id.split(':');
  return POSES[cls]?.[way] ?? { round: 0.45, down: -0.08 };
};

/** `model` brought into `held`, some steps a piece. */
export function* posed(model: Pick<Model, 'animate'>, held: Held): Generator<void, void, undefined> {
  const steps = Math.round(SETTLES / STEP);
  for (let at = 0; at < steps; at++) {
    const done = Math.min(1, (at * STEP) / (SETTLES * 0.6));
    const { action } = held;
    // (a draw comes back as a hand draws it, and a held pose is come into; its share stands from then on)
    const now = action && { ...action, t: action.t * done, ...(action.draw === undefined ? {} : { draw: action.draw * done }) };
    model.animate({ t: 0.4 + at * STEP, dt: STEP, phase: 0, move: 0, action: now ?? null, hit: 0, dead: -1, nocked: 1,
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

/** The hero of `id` built in his build's own pieces, in his starting gear with the way's weapon in his hands. */
export function* heroOf(id: HeroArt): Generator<void, Model, undefined> {
  const [, clsId, wayId] = id.split(':');
  const cls = CLASSES[clsId];
  const model = yield* modelSteps(cls.model);
  yield;
  const equipped = startingGear(cls);
  delete equipped.weapon;
  delete equipped.offhand;
  const way = waysOf(cls).find((one) => one.id === wayId);
  Object.assign(equipped, way?.equipped);
  yield;
  model.setGear?.(gearOf(cls, equipped));
  // (his feet find the live world's floor, whose dais stands at the origin: rooted under it, he crouched)
  model.root.position.y = groundHeight(0, 0);
  model.reset?.();
  yield;
  return model;
}
