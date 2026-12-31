// Keep the still portraits and their hover films in the same gear, light and framing.
import { Color, PerspectiveCamera, PointLight, Vec3, type World } from './sceneApi';
import type { Lab } from './lab';
import { studioPicture } from './studio';
import { CLASSES } from '../../../src/data/classes/index';
import { gearOf, makeItem } from '../../../src/loot/items';
import { startingGear } from '../../../src/ui/guide/heroArt';
import { matte } from '../../../src/ui/guide/portraitMatte';

/** Camera offset, rim light, dye and the sky's hue rotation on each card. */
export const CARDS = {
  mage: { turn: -.38, light: 0x69bbff, colour: 'blue', hue: 187 },
  warrior: { turn: 0, light: 0xff933d, colour: 'red', hue: -8 },
  ranger: { turn: .38, light: 0x98e675, colour: 'green', hue: 87 },
} as const;

/** Dress the party in the card colours, with the Mage's staff out of his face. */
export function cardGear(id: keyof typeof CARDS) {
  const cls = CLASSES[id];
  if (id === 'ranger') return gearOf(cls, startingGear(cls));
  return gearOf(cls, {
    head: id === 'mage' ? makeItem({ cls, slot: 'head', base: 'Hood' }) : undefined,
    chest: makeItem({ cls, slot: 'chest', base: id === 'mage' ? 'Robes' : 'Cuirass' }),
  });
}

/** Frame the face above the class name with the rim light behind the outer shoulder. */
export function cardCamera(scene: World, at: Vec3, turn: number, light: number): PerspectiveCamera {
  const rim = new PointLight(light, 7);
  rim.position.copy(at).add(new Vec3(turn > 0 ? -.6 : .6, .4, -.65));
  scene.add(rim);
  const camera = new PerspectiveCamera(24, 1, .05, 10);
  const centre = at.clone();
  centre.y += .065;
  camera.position.copy(centre).add(new Vec3(turn, .14, 1.64));
  camera.lookAt(centre);
  return camera;
}

/** Draw on black and white to isolate the hero, including stray hairs. */
export async function cardPicture(lab: Lab, scene: World, camera: PerspectiveCamera): Promise<ImageData> {
  scene.background = new Color(0);
  const dark = await studioPicture(lab, scene, camera, 1);
  scene.background = new Color(0xffffff);
  const bright = await studioPicture(lab, scene, camera, 1);
  matte(dark.data, bright.data);
  return dark;
}
