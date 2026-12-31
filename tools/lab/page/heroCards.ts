// The home page's three class cards, from the same heroes the Hall shows, in the lab's studio.
import { Vec3 } from './sceneApi';
import type { Lab, Pictured, Report } from './lab';
import { heroIn } from './heroLooks';
import { heroHeadsOn } from './heroHeads';
import { studio } from './studio';
import { canvasOf } from './pixels';
import { HERO_LOOKS } from '../../../src/data/heroLooks';
import { CARDS, cardGear, cardCamera, cardPicture } from './cardStudio';
import { grownOn } from '../../../src/entities/models/person/heroHead';
import { GROWING } from '../../../src/entities/models/person/growing';

/** Frame each face above its class name. The Guide's two backdrops leave the sky and lettering to the page. */
async function card(lab: Lab, id: keyof typeof CARDS): Promise<Pictured> {
  const { turn, light } = CARDS[id];
  const { id: preset, face } = HERO_LOOKS[id][0];
  const player = await heroIn(id, { preset, hair: null }, new Vec3());
  const { root, joints } = player.model;
  const home = root.parent;
  try {
    player.gear = cardGear(id);
    player.setColour(CARDS[id].colour);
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
    const camera = cardCamera(scene, at, turn, light);
    const dark = await cardPicture(lab, scene, camera);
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
