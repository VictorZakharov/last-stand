// Open the actual finishes panel, pick a different canvas in each room and read each frame after saving.
import { stageCamera } from '../../../../src/core/renderer';
import { roomAt } from '../../../../src/data/houses';
import { LOFT } from '../../../../src/data/houses/home';
import { LitMaterial, Mesh, Vec3 } from '../../../../src/engine/api/index.ts';
import { furnitureOf } from '../../../../src/loot/decor';
import { G } from '../../../../src/state';
import { COLLECTIONS, PICTURES } from '../../../../src/furniture/data/gallery';
import { homePicture } from '../../../../src/furniture/world/homePictures';
import { arrangeHome } from '../../../../src/ui/screens/arrange/arrange';
import { standAt } from '../decorStand';
import { action, el, furnitureState, inHome, pictures, squareCrop } from '../furniture/uiFurnitureKit';
import type { Lab } from '../lab';
import { builtRoom } from '../roomFrame';
import type { Steps } from '../uiKit';

const views = [
  { frame: 'tableArt', choice: 'Owl', eye: [-2.55, 1.76, .1], focus: [-4.55, 1.75, .1] },
  { frame: 'deskArt', choice: 'Poppies', eye: [2.9, 1.8, 2.2], focus: [4.55, 1.8, 2.2] },
  { frame: 'loftArt', choice: 'Orbits', eye: [3.17, 3.87, -2.04], focus: [3.35, 3.3, -3.55] },
] as const;

let stale = false;

function canvasOf(frame: string): CanvasImageSource {
  let source: CanvasImageSource | undefined;
  builtRoom('home').group.traverse(node => {
    if (!(node instanceof Mesh) || !(node.material instanceof LitMaterial)) return;
    if (node.material.name === frame) source = node.material.map?.image as CanvasImageSource;
  });
  if (!source) throw new Error('Missing wall painting ' + frame);
  return source;
}

async function inspect(lab: Lab, label: string): Promise<string[]> {
  const point = ([x, y, z]: readonly number[]) => new Vec3(x, y, z + roomAt('home'));
  const result: string[] = [];
  const sample = document.createElement('canvas');
  sample.width = sample.height = 24;
  for (const { frame, eye, focus } of views) {
    // The bedroom is hidden from above while the hero is underneath it.
    if (frame === 'loftArt') await standAt(lab, 1.72, -2.13, Math.PI, undefined, LOFT.top);
    stageCamera({ pos: point(eye), look: point(focus), fov: 50 }, true);
    await lab.step(7);
    pictures.push(await lab.screenNow(label + '-' + frame, [], squareCrop(.95)));
    if (frame === 'loftArt') {
      stageCamera({ pos: point([2.7, 4.1, -.75]), look: point(focus), fov: 45 }, true);
      await lab.step(7);
      pictures.push(await lab.screenNow(label + '-bedroom', [], squareCrop(.95)));
    }
    sample.getContext('2d')!.drawImage(canvasOf(frame), 0, 0, 24, 24);
    result.push(sample.toDataURL());
  }
  stageCamera(null, true);
  await standAt(lab, 3.8, -1.6, 0);
  return result;
}

/** Read each canvas at wall resolution, alongside the other works in its collection. */
function catalogue() {
  const sheet = document.createElement('canvas');
  sheet.width = 4 * 320;
  sheet.height = COLLECTIONS.length * 346;
  const c = sheet.getContext('2d')!;
  c.fillStyle = '#171311';
  c.fillRect(0, 0, sheet.width, sheet.height);
  COLLECTIONS.forEach((group, row) => group.works.forEach((name, i) => {
    c.save();
    c.translate(8 + i * 320, 8 + row * 346);
    homePicture('tableArt', PICTURES.indexOf(name))(c, 304, 304);
    c.font = 'bold 22px Georgia';
    c.textAlign = 'center';
    c.fillStyle = '#f8d797';
    c.fillText(name, 152, 332);
    c.restore();
  }));
  pictures.push({ label: 'collection', notes: [], tiles: [
    { view: 'screen', width: sheet.width, height: sheet.height, png: sheet.toDataURL() },
  ] });
}

async function gallery(lab: Lab): Promise<void> {
  catalogue();
  const before = await inspect(lab, 'original');
  arrangeHome();
  await lab.step(8);
  const click = async (selector: string) => {
    await lab.clickOn(el(selector));
    await lab.step(5);
  };
  for (const step of ['more', 'finish', 'pictures']) {
    pictures.push(await lab.screen('open-' + step));
    await click(action(step));
  }
  pictures.push(await lab.screen('classic'));
  for (const { frame, choice } of views) {
    await click(action(frame));
    pictures.push(await lab.screen('wall-' + frame));
    const name = stale && frame === 'deskArt' ? 'Valley' : choice;
    const collection = COLLECTIONS.find(group => group.works.includes(name))!;
    await click(action(collection.name));
    pictures.push(await lab.screen('browse-' + frame));
    await click(`#arrange .ar-chip[aria-label="${name}"]`);
    if (!stale && !el(`#arrange .ar-chip[aria-label="${name}"]`).matches('[aria-pressed=true]')) {
      throw new Error('Missing selected painting ' + name);
    }
    pictures.push(await lab.screen('preview-' + frame));
  }
  pictures.push(await lab.screen('choose-pictures'));
  await click(action('save'));
  const after = await inspect(lab, 'saved');
  if (after.some((image, index) => image === before[index])) throw new Error('Unchanged wall painting');
  const palette = furnitureOf(G.profile).palette;
  if (views.some(({ frame, choice }) => palette?.[frame] !== PICTURES.indexOf(choice))) {
    throw new Error('Lost a painting on save');
  }
}

const STATE: Steps = furnitureState({
  order: 195,
  screen: '1280x840@1',
  run: lab => inHome(lab, () => gallery(lab)),
  canary: {
    name: 'Unchanged wall painting',
    what: 'keeping the original canvas over the desk',
    plant() {
      stale = true;
      return () => { stale = false; };
    },
  },
});
export default STATE;
