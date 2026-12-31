// The home page's three class cards, from the same heroes the Hall shows, in the lab's studio.
import { Color, PerspectiveCamera, PointLight, Vec3 } from './sceneApi';
import type { Lab, Pictured, Report } from './lab';
import { heroIn } from './heroLooks';
import { heroHeadsOn } from './heroHeads';
import { studio, studioPicture } from './studio';
import { canvasOf } from './pixels';
import { HERO_LOOKS } from '../../../src/data/heroLooks';
import { gearOf, makeItem } from '../../../src/loot/items';
import { grownOn } from '../../../src/entities/models/person/heroHead';
import { GROWING } from '../../../src/entities/models/person/growing';
import { matte } from '../../../src/ui/guide/portraitMatte';

const CARDS = {
  mage: { turn: -.38, light: 0x69bbff },
  warrior: { turn: 0, light: 0xff933d },
  ranger: { turn: .38, light: 0x98e675 },
};

/** Frame each face above its class name. The Guide's two backdrops leave the sky and lettering to the page. */
async function card(lab: Lab, id: keyof typeof CARDS): Promise<Pictured> {
  const { turn, light } = CARDS[id];
  const { id: preset, face } = HERO_LOOKS[id][0];
  const player = await heroIn(id, { preset, hair: null }, new Vec3());
  const { root, joints } = player.model;
  const home = root.parent;
  try {
    // Dress the party in the card colours, with the Mage's staff out of his face.
    const cls = player.cls;
    if (id === 'mage') {
      player.gear = gearOf(cls, {
        head: makeItem({ cls, slot: 'head', base: 'Hood' }),
        chest: makeItem({ cls, slot: 'chest', base: 'Robes' }),
      });
      player.setColour('blue');
    } else if (id === 'warrior') {
      player.gear = gearOf(cls, { chest: makeItem({ cls, slot: 'chest', base: 'Cuirass' }) });
      player.setColour('red');
    }
    player.model.setGear?.(player.gear);
    for (let i = 0; i < 10; i++) player.update(1 / 30);
    const head = grownOn(player.model);
    if (head?.who !== face) throw Error(`${id}: expected ${face}, got ${head?.who}`);
    head.seenFrom(.3);
    await heroHeadsOn();
    head.seenFrom(.3);
    player.heroAsOne.pause();
    const scene = studio();
    scene.add(root);
    root.updateMatrixWorld(true);
    const at = joints!.head.getWorldPosition(new Vec3());
    const rim = new PointLight(light, 7);
    rim.position.copy(at).add(new Vec3(turn > 0 ? -.6 : .6, .4, -.65));
    scene.add(rim);
    const camera = new PerspectiveCamera(24, 1, .05, 10);
    at.y += .065;
    camera.position.copy(at).add(new Vec3(turn, .14, 1.64));
    camera.lookAt(at);
    scene.background = new Color(0);
    const dark = await studioPicture(lab, scene, camera, 1);
    scene.background = new Color(0xffffff);
    const bright = await studioPicture(lab, scene, camera, 1);
    matte(dark.data, bright.data);
    const { width, height } = dark;
    const png = canvasOf(dark).toDataURL();
    return { label: id, tiles: [{ view: preset, png, width, height }], notes: [] };
  } finally {
    home?.add(root);
    player.dispose();
  }
}

/** The first look of every class, with the level of facial detail used at close range. */
export async function heroCards(lab: Lab): Promise<Report> {
  const { finest } = GROWING;
  GROWING.finest = true;
  try {
    const moments: Pictured[] = [];
    for (const id of ['mage', 'warrior', 'ranger'] as const) moments.push(await card(lab, id));
    return { text: moments.map(m => m.label + ': ' + m.tiles[0].view).join(', '), moments, problems: [] };
  } finally {
    GROWING.finest = finest;
  }
}
