// The game's own heroes, armed as an AI hero may be and posed through each cast, for heroes.test.mjs: where the shot
// and the free hand stand, in metres from his feet. Loaded with none of the native fight's swaps, so the models are
// the player's.
import './pageStandIns.ts';
import { CLASSES, CLASS_IDS } from '../../src/data/classes';
import { Vec3, type Node } from '../../src/engine/api/index.ts';
import { MODELS } from '../../src/entities/models/index';
import { basesFor, gearOf, isTwoHanded, makeItem } from '../../src/loot/items';
import type { AnimState, ClassDef, Item, Model } from '../../src/types';
import { HERO_BODIES, heroBodies } from './heroBodies.ts';

type Place = number[];
type Action = NonNullable<AnimState['action']>;

export interface HeroPlaces {
  height: number;
  scale: number;
  palms: Record<string, Place>;
  /** by weapon, then by action, as it strikes */
  tips: Record<string, Record<string, Place>>;
}

const STEP = 1 / 30, SETTLED = 40;
/** the moment of an action its shot leaves at, and the steps up to it */
const STRIKE = 0.5, STEPS = 10;

/** Each kind of weapon an AI hero of `cls` may carry (`aiHeroSpecs`: one-handed, where the class wears an offhand). */
function weapons(cls: ClassDef): Item[] {
  const offhand = cls.starterGear.some((gear) => gear.slot === 'offhand');
  return basesFor('weapon', cls)
    .map(base => makeItem({ slot: 'weapon', base, rarity: 'rare', ilvl: 5, cls, school: cls.schools?.roll[0] }))
    .filter(item => !offhand || !isTwoHanded(item, cls));
}

function measure(id: string, model: Model, arms: Item[]): HeroPlaces {
  let clock = 0;
  const pose = (action: Partial<Action> | null) => {
    clock += STEP;
    model.animate({ t: clock, dt: STEP, phase: 0, move: 0, facing: 0, action, hit: 0, dead: -1 } as unknown as AnimState);
  };
  const placeOf = (node: Node): Place => {
    model.root.updateMatrixWorld(true);
    return node.getWorldPosition(new Vec3()).toArray();
  };
  const settle = () => { for (let i = 0; i < SETTLED; i++) pose(null); };
  const struck = (name: string): Place => {
    for (let i = 1; i <= STEPS; i++) {
      const t = STRIKE * i / STEPS;
      pose({ name, t, hit: STRIKE, power: 1, draw: i / STEPS, pitch: 0, yaw: 0, arrows: 1, fan: 0, time: 0.6 } as Partial<Action>);
    }
    const place = placeOf(model.tip!);
    settle();
    return place;
  };
  const cls = CLASSES[id], tips: HeroPlaces['tips'] = {}, palms: HeroPlaces['palms'] = {};
  const offhand = cls.starterGear.some((gear) => gear.slot === 'offhand') && makeItem({ slot: 'offhand', rarity: 'rare', ilvl: 5, cls });
  for (const weapon of arms) {
    model.setGear?.(gearOf(cls, { weapon, ...(offhand && { offhand }) }));
    settle();
    palms[weapon.base] = placeOf(model.palm!);
    tips[weapon.base] = { rest: placeOf(model.tip!) };
    for (const name of Object.keys(HERO_BODIES[id].tips)) if (name !== 'rest') tips[weapon.base][name] = struck(name);
  }
  return { height: model.height, scale: model.root.scale.x, palms, tips };
}

export const heroes = CLASS_IDS;
// Fit both bodies with the same weapons in the same order, including switches to and from the crossbow.
const arms = Object.fromEntries(CLASS_IDS.map(id => [id, weapons(CLASSES[id])]));
export const inGame = Object.fromEntries(CLASS_IDS.map(id => [id, measure(id, MODELS[id](), arms[id])]));
export const onServer = Object.fromEntries(Object.entries(heroBodies).map(([id, build]) => [id, measure(id, build(), arms[id])]));
