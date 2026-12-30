// The AI heroes' bodies: where a hero stands and where his casts leave him, and nothing drawn. The game's own models
// are 0.4 MB of clothes, hands and heads. What a skill reads of one is the place its shot leaves (`tip`) and the free
// hand's (`palm`), so each is put where the game's model has it as that action strikes, measured on the game's own
// with a middling weapon (heroes.test.mjs holds them to it). Metres from the hero's feet, +z ahead of him.
import { createKit } from '../../src/core/materials';
import { Node } from '../../src/engine/api/index.ts';
import type { AnimState, Model } from '../../src/types';

type Place = readonly [x: number, y: number, z: number];

interface HeroBody {
  height: number;
  scale: number;
  palm: Place;
  palmByWeapon?: Record<string, Place>;
  /** where a cast leaves him, by the action that poses it, and at any other time */
  restByWeapon?: Record<string, Place>;
  tips: Record<string, Place> & { rest: Place };
}

export const HERO_BODIES: Record<string, HeroBody> = {
  mage: {
    height: 2,
    scale: 1.08,
    palm: [0.37, 0.92, 0.05],
    tips: { rest: [-0.16, 1.91, 0.63], point: [-0.24, 1.19, 1.3], channel: [-0.42, 2.2, 0.5] },
  },
  ranger: {
    height: 2,
    scale: 1.08,
    palm: [-0.37, 0.98, 0.06],
    palmByWeapon: { Crossbow: [-0.02, 1.39, 0.32] },
    restByWeapon: { Crossbow: [0.12, 1.51, 0.58] },
    tips: { rest: [0.43, 0.72, 0.26], bow: [-0.13, 1.71, 0.51] },
  },
  warrior: {
    height: 2.05,
    scale: 1.1,
    palm: [0.38, 1.42, 0.55],
    tips: { rest: [-0.3, 2.08, 1.03] },
  },
};

function build({ height, scale, palm, palmByWeapon, tips, restByWeapon }: HeroBody): Model {
  const root = new Node(), tip = new Node(), hand = new Node();
  const put = (node: Node, [x, y, z]: Place): void => { node.position.set(x / scale, y / scale, z / scale); };
  root.scale.setScalar(scale);
  root.add(tip, hand);
  put(tip, tips.rest);
  put(hand, palm);
  return {
    root, tip, palm: hand, height,
    kit: createKit(),
    setGear(gear) {
      root.userData.weapon = gear.weapon;
      put(hand, palmByWeapon?.[gear.weapon ?? ''] ?? palm);
    },
    animate: ({ action }: AnimState) => {
      const rest = restByWeapon?.[root.userData.weapon as string] ?? tips.rest;
      put(tip, action ? tips[action.name] ?? rest : rest);
    },
    dispose: () => undefined,
  };
}

export const heroBodies: Record<string, () => Model> = Object.fromEntries(
  Object.entries(HERO_BODIES).map(([id, body]) => [id, () => build(body)]),
);
