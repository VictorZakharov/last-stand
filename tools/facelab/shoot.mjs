// Face harness, the studio's pictures: the lobby booted with the hero, every place hidden, the head lit like a
// portrait and drawn by the engine (pictures.ts, studio.ts) from every view the comparison reads, and the page's own
// measures of the beard, hair, shoulders and neck taken as it's open (bodyMeasures.mjs).
import { lowerProcesses } from '../lab/node/browser.mjs';
import { writeFileSync } from 'fs';
import { join } from 'path';
import { measureBeard, measureBody } from './bodyMeasures.mjs';

// the page must never capture the real pointer (the harness runs beside someone's desktop)
const NO_CAPTURE = () => {
  const no = () => Promise.resolve();
  for (const proto of [Element.prototype, HTMLElement.prototype, HTMLCanvasElement.prototype]) {
    Object.defineProperty(proto, 'requestPointerLock', { value: no, configurable: false, writable: false });
    Object.defineProperty(proto, 'requestFullscreen', { value: no, configurable: false, writable: false });
  }
  if (navigator.keyboard) Object.defineProperty(navigator.keyboard, 'lock', { value: no, configurable: false });
};

// a turnaround's turns: three-quarters (turn.ts picks the one matching the reference's) and the side's
const TURNS = [20, 25, 30, 35, 40, 45, 60, 65, 70, 75, 80, 85, 90];
// the clay's views from all round: name, turn, height (degrees)
const CLAY_VIEWS = [['front', 0, 0], ['three-quarter-r', -35, 0], ['profile-r', -90, 0], ['three-quarter-l', 35, 0],
  ['profile-l', 90, 0], ['below', 0, -30], ['above', 0, 40]];
// the other views the game shows: a three-quarter, the side, the back, above behind as the third-person camera
const OTHER_VIEWS = [['three-quarter', 40, 5], ['side', 90, 0], ['back', 180, 10], ['above', 160, 50]];

/**
 * The studio's pictures and the page's measures written into `out`.
 * @param {import('./session.mjs').FacelabSession} session
 * @param {{ out: string, cls: string, size: number, helm: boolean, turn: boolean, sideAz: number, faceOnly: boolean,
 *   studio: object }} options the studio's lens and lights (`studio`: fov, keyAz, keyEl, fill, exposure)
 */
export async function shoot(session, options) {
  const { out, cls, size } = options;
  const context = await session.newContext(size);
  await context.addInitScript(NO_CAPTURE);
  const cookies = [['last-stand-class', cls], ['last-stand-biome', 'forest'], ['last-stand-quality', 'high']];
  await context.addCookies(cookies.map(([name, value]) => ({ name, value, url: session.url })));
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  // (the grade's adaptation held off: the face's colours mustn't follow how much of the frame is dark hair)
  await page.goto(`${session.url}play?adapt=0`, { timeout: 180000 });
  await lowerProcesses(session.browser);
  await page.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 180000 });
  await page.waitForTimeout(2500);
  if (options.helm) await wearHelm(page);
  await page.evaluate(async (studio) => {
    const pictures = await import('/tools/facelab/pictures.ts');
    window.__facelab = pictures;
    pictures.setUpStudio(studio);
  }, options.studio);
  // (the head turns to the nearest foe, sent far ahead: given time to)
  await page.waitForTimeout(1500);
  const camera = new StudioCamera(page, out);
  await camera.shootLit('ours.png');
  writeFileSync(join(out, 'points.json'), JSON.stringify(await camera.call('facePoints')));
  // the same, in grey clay under the same light (no hair, no paint): how much of the face's light and shade is its
  // shape
  await camera.call('wear', 'clay');
  await camera.shootLit('ours-clay.png');
  await camera.call('takeOff');
  for (const [name, az, el] of OTHER_VIEWS) {
    await camera.call('setView', az, el);
    await camera.shootLit(`view-${name}.png`);
  }
  // the shape alone, in grey clay from all round, lit from high to one side: what the face's shape is
  await camera.call('wear', 'clay');
  for (const [name, az, el] of CLAY_VIEWS) {
    await camera.call('setView', az, el);
    await camera.call('setClayLight', az);
    await camera.shootLit(`clay-${name}.png`);
  }
  await camera.call('takeOff');
  await camera.call('setClayLight', null);
  if (options.turn) await shootTurns(camera, out, options.sideAz);
  await camera.call('setView', 0, 0);
  await shootFlats(camera);
  if (!options.faceOnly) {
    await measureBeard(page, cls, out);
    await measureBody(page, cls, out);
  }
  if (errors.length) console.error('facelab: page errors:', errors.join(' | '));
  await context.close();
}

/** a rare head item put on from the stash */
async function wearHelm(page) {
  await page.evaluate(async () => {
    const { makeItem } = await import('/src/loot/items.ts');
    const { equipItem } = await import('/src/loot/profile.ts');
    const { CLASSES } = await import('/src/data/classes/index.ts');
    const profile = __G.profile;
    const item = makeItem({ slot: 'head', rarity: 'rare', ilvl: 5, cls: CLASSES[profile.classId] });
    profile.stash.push(item);
    equipItem(profile, item.id);
    __G.player.recomputeStats(profile.equipped);
  });
}

/** The studio's page: its pictures.ts called, its pictures saved. */
class StudioCamera {
  constructor(page, out) {
    this.page = page;
    this.out = out;
  }

  /** `name` of the page's pictures.ts called with `args`, its answer */
  call(name, ...args) {
    return this.page.evaluate(([fn, list]) => window.__facelab[fn](...list), [name, args]);
  }

  /** a PNG (base64) saved as `name` */
  save(name, png) {
    writeFileSync(join(this.out, name), Buffer.from(png, 'base64'));
  }

  /** the studio's render as it's dressed now */
  async shootLit(name) {
    this.save(name, await this.call('litPicture'));
  }

  /** a flat picture of what's worn now */
  async shootFlat(name) {
    this.save(name, await this.call('flatPicture'));
  }
}

/**
 * a turnaround's views: ours at a sweep of turns as it looks and in clay, the model's points at each, and the side's
 * outline (the skin alone, and with the hair: flat pictures, read back as the light they were drawn with)
 */
async function shootTurns(camera, out, sideAz) {
  const turnPoints = {};
  for (const az of TURNS) {
    await camera.call('setView', az, 0);
    await camera.shootLit(`turn-${az}.png`);
    turnPoints[az] = await camera.call('turnPoints');
  }
  writeFileSync(join(out, 'turn-points.json'), JSON.stringify(turnPoints));
  await camera.call('wear', 'clay');
  for (const az of TURNS) {
    await camera.call('setView', az, 0);
    await camera.call('setClayLight', az);
    await camera.shootLit(`turn-clay-${az}.png`);
  }
  await camera.call('setClayLight', null);
  await camera.call('setView', sideAz, 0);
  await camera.call('wear', 'silhouette');
  await camera.shootFlat('turn-sil.png');
  await camera.call('wear', 'silhouetteHair');
  await camera.shootFlat('turn-silhair.png');
  await camera.call('takeOff');
}

/**
 * the flat passes: which mesh shows where (face red, neck green, ears yellow, eyes cyan, hair blue, the rest grey),
 * the hair alone (white over black, what hides it still black), the face's own skin alone; then the face's depth
 * (white near) rasterised on the CPU (depth.ts)
 */
async function shootFlats(camera) {
  await camera.call('wear', 'parts');
  await camera.shootFlat('ours-parts.png');
  await camera.call('wear', 'hair');
  await camera.shootFlat('ours-hair.png');
  await camera.call('wear', 'face');
  await camera.shootFlat('ours-face.png');
  await camera.call('takeOff');
  camera.save('ours-depth.png', await camera.call('facesDepth'));
}
