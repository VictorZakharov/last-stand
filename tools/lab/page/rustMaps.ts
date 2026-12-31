// `lab rustcheck`'s checks of the maps the game hands the engine: a canvas nothing has drawn on (it stopped the
// engine for good), one painted after the engine first met it (the village's ground stayed white), and one written
// again after it was drawn, handed over again under its old id (the house of records' plaques drew black), on a plain
// material and on one with a look of its own or shared (a ranger's face handed over blank stayed dark till a reload).
import { CanvasTexture, LitMaterial, Material, Mesh, shapes, Texture, UnlitMaterial, Vec3 } from './sceneApi.ts';
import { realWait, type Lab } from './lab';
import { type Checked, failed, passed, pictureIn } from './rustPixels';
import { G } from '../../../src/state';
import { RUST } from '../../../src/engine';
import { PIPELINES } from '../../../src/engine/pipelinesAside';
import type { Bridge } from '../../../src/engine/bridge';
import { lookOf, rustLook, type RustLook } from '../../../src/engine/custom';
import { createKit } from '../../../src/core/materials';

/** A canvas nothing has drawn on, shown as a map: the engine draws on after it. */
export async function blankCanvas(lab: Lab, bridge: Bridge): Promise<Checked> {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const map = new CanvasTexture(canvas);
  const card = new Mesh(shapes.plane(0.5, 0.5), new UnlitMaterial({ map }));
  card.position.copy(G.player.pos).add(new Vec3(0, 3, 0));
  G.scene.add(card);
  const drawing = lab.drawing;
  lab.drawing = true;
  try {
    await lab.step(3);
  } catch (error) {
    return failed(`a blank canvas as a map stopped the engine: ${String(error).slice(0, 200)}`);
  } finally {
    lab.drawing = drawing;
    G.scene.remove(card);
    map.dispose();
  }
  if (bridge.stats.draws < 10)
    return failed(`after a blank canvas as a map the engine drew ${bridge.stats.draws} things`);
  return passed('a canvas nothing has drawn on is taken as a map');
}

/** how wide the game hands a map out before its worker has made it, and how wide one comes (pixels) */
const BLANK_WIDE = 1;
const PAINTED_WIDE = 64;

/** How many maps the engine took over `frames` frames with `card` in the scene. */
async function mapsTakenOver(lab: Lab, bridge: Bridge, frames: number): Promise<number> {
  let taken = 0;
  for (let frame = 0; frame < frames; frame++) {
    await lab.step(1);
    taken += bridge.stats.newTextures;
  }
  return taken;
}

/**
 * A map painted after the engine first met it (the game hands one out blank, a pixel wide, while a worker makes it,
 * and paints it as it comes with no word to its texture) is handed over again: the village's ground stayed white on
 * a loaded PC. With maps kept whatever their size (`rust.mapsBySize=0`), it must not be.
 */
export async function mapPaintedLate(lab: Lab, bridge: Bridge): Promise<Checked> {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = BLANK_WIDE;
  const map = new CanvasTexture(canvas);
  const card = new Mesh(shapes.plane(0.5, 0.5), new UnlitMaterial({ map }));
  card.position.copy(G.player.pos).add(new Vec3(0, 3, 0));
  G.scene.add(card);
  const drawing = lab.drawing;
  lab.drawing = true;
  const paint = (wide: number): void => {
    canvas.width = canvas.height = wide;
    const context = canvas.getContext('2d')!;
    context.fillStyle = '#804020';
    context.fillRect(0, 0, wide, wide);
  };
  try {
    const first = await mapsTakenOver(lab, bridge, 3);
    if (first < 1) return failed('a map on a blank canvas was never handed to the engine');
    paint(PAINTED_WIDE);
    const again = await mapsTakenOver(lab, bridge, 3);
    if (again !== 1)
      return failed(`a map painted after it was handed over was handed over ${again} times more, not once`);
    RUST.tune.mapsBySize = 0;
    paint(PAINTED_WIDE * 2);
    const canary = await mapsTakenOver(lab, bridge, 3);
    if (canary !== 0)
      return failed('the canary: with maps kept whatever their size, a repainted one was still handed over');
    return passed(
      'a map painted after the engine first met it is handed over again, once (the canary: kept as it was)'
    );
  } finally {
    RUST.tune.mapsBySize = 1;
    lab.drawing = drawing;
    G.scene.remove(card);
    map.dispose();
  }
}

/** a card's colours as written (the first, then again), the canary's, and its side and its distance before the
 *  camera (m): just past the near plane, so nothing of the place stands between (at 2.5 m, after the house walked
 *  into and out of, something did, and the card read as the grey behind it) */
const WRITTEN = { first: '#ff2020', again: '#20ff20', canary: '#2020ff' };
const CARD = { side: 0.2, ahead: 0.7 };
/** the readings a card is given to show what it should (each a few frames on, the browser let go between): its
 *  pipeline may still be compiling aside as it's first met, and drawn it's left out till it's made */
const READINGS = 12;
/** how much a colour's channel must lead the others' in the card's picture to read as that colour (of 255) */
const LEADS = 40;

/** The card's middle on the page (css px), and a square round it a third of its side across. */
function cardOnPage(card: Mesh): { x: number; y: number; width: number; height: number } {
  const middle = card.getWorldPosition(new Vec3()).project(G.camera);
  const edge = card.localToWorld(new Vec3(CARD.side / 6, 0, 0)).project(G.camera);
  const half = Math.max(2, (Math.abs(edge.x - middle.x) * innerWidth) / 2);
  const x = ((middle.x + 1) / 2) * innerWidth,
    y = ((1 - middle.y) / 2) * innerHeight;
  const side = Math.round(half * 2);
  return { x: Math.round(x - half), y: Math.round(y - half), width: side, height: side };
}

/** Which of red, green and blue leads the card's picture by `LEADS` (or 'none': black, grey, the old colour lost). */
async function cardReads(lab: Lab, card: Mesh, label: string): Promise<string> {
  const area = cardOnPage(card);
  if (area.x < 0 || area.y < 0 || area.x + area.width > innerWidth || area.y + area.height > innerHeight) {
    return `off the window (${area.x}, ${area.y}, ${area.width} across, the window ${innerWidth} by ${innerHeight})`;
  }
  const { data } = await pictureIn(lab, area, label);
  const sum = [0, 0, 0];
  for (let at = 0; at < data.length; at += 4) for (let c = 0; c < 3; c++) sum[c] += data[at + c];
  const mean = sum.map(total => total / (data.length / 4));
  const names = ['red', 'green', 'blue'];
  const most = mean.indexOf(Math.max(...mean));
  const others = mean.filter((_, c) => c !== most);
  return mean[most] - Math.max(...others) > LEADS ? names[most] : `none (${mean.map(Math.round).join(', ')})`;
}

/** the browser's time a card's pipelines are given to compile before it's read (ms) */
const COMPILE_MS = 30000;

/** Frames stepped, the browser let go between, till one leaves no draw out for a pipeline still compiling: a look's
 *  shader first met here is a module of its own, and read before it's made the card is the place behind it. */
async function drawnReady(lab: Lab): Promise<void> {
  const began = window.__labClock.realNow();
  for (;;) {
    const unready = PIPELINES.unready;
    await lab.step(3);
    if (PIPELINES.unready === unready && !PIPELINES.compiling) return;
    if (window.__labClock.realNow() - began > COMPILE_MS)
      throw new Error(`lab: rustMaps: still compiling after ${COMPILE_MS} ms`);
    await window.__labClock.realFrame();
  }
}

/** Every number the engine has free under `map`'s own taken by a picture of one pixel, so what's handed over once
 *  `map`'s is dropped is given its number (Bulwark's `keep`: the first empty place). The pictures, to let go. */
function numbersUnderTaken(map: Texture): Texture[] {
  const { maps } = RUST.bridge as unknown as { maps: { textureId(texture: Texture): number } };
  const own = maps.textureId(map);
  const taken: Texture[] = [];
  for (let id = 0; id < own; ) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const filler = new CanvasTexture(canvas);
    taken.push(filler);
    id = maps.textureId(filler);
  }
  return taken;
}

/** What a card before the camera reads once it reads `want`, or after `READINGS` readings; its picture's `name`. */
type ReadUntil = (want: 'red' | 'green' | 'blue' | 'none', name: string) => Promise<string>;

/** A card of `material` held before the camera while `read` runs; with materials kept by map ids alone (`byIds`)
 *  from the card's first frame. */
async function beforeTheCamera<Read>(
  lab: Lab,
  material: Material,
  byIds: boolean,
  read: (readUntil: ReadUntil) => Promise<Read>
): Promise<Read> {
  const card = new Mesh(shapes.plane(CARD.side, CARD.side), material);
  // (set before the camera before every frame: early in a run the camera still eases in, and a card set once was
  // off the window by the time it was read)
  const follow = (): void => {
    G.camera.updateMatrixWorld();
    const ahead = G.camera.getWorldDirection(new Vec3()).multiplyScalar(CARD.ahead);
    card.position.copy(G.camera.position).add(ahead);
    card.quaternion.copy(G.camera.quaternion);
    card.updateMatrixWorld();
  };
  const readUntil: ReadUntil = async (want, name) => {
    let shown = '';
    for (let reading = 0; reading < READINGS && !shown.startsWith(want); reading++) {
      await drawnReady(lab);
      await realWait(0);
      shown = await cardReads(lab, card, name);
    }
    return shown;
  };
  // (the switch set before the card is first met: flipped after, its keys change and the material is met afresh)
  RUST.tune.mapsAsHanded = byIds ? 0 : 1;
  G.scene.add(card);
  lab.beforeFrame.push(follow);
  try {
    return await read(readUntil);
  } finally {
    RUST.tune.mapsAsHanded = 1;
    lab.beforeFrame.splice(lab.beforeFrame.indexOf(follow), 1);
    G.scene.remove(card);
    card.geometry.dispose();
    material.dispose();
  }
}

/** `canvas` filled with `colour`. */
function fill(canvas: HTMLCanvasElement, colour: string): void {
  const context = canvas.getContext('2d')!;
  context.fillStyle = colour;
  context.fillRect(0, 0, canvas.width, canvas.height);
}

/** What a card shows as its map is first written and then written again after the engine drew it (`again`'s colour),
 *  each read as the player sees it; with materials kept by map ids alone (`byIds`) from the card's first frame. */
async function writtenTwice(
  lab: Lab,
  again: string,
  byIds: boolean,
  label: string
): Promise<{
  first: string;
  then: string;
}> {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const map = new CanvasTexture(canvas);
  const write = (colour: string): void => {
    fill(canvas, colour);
    map.needsUpdate = true;
  };
  write(WRITTEN.first);
  try {
    return await beforeTheCamera(lab, new UnlitMaterial({ map }), byIds, async readUntil => {
      const first = await readUntil('red', `rustcheck-map-${label}-first`);
      write(again);
      const names: Record<string, 'green' | 'blue'> = { [WRITTEN.again]: 'green', [WRITTEN.canary]: 'blue' };
      return { first, then: await readUntil(names[again], `rustcheck-map-${label}-again`) };
    });
  } finally {
    map.dispose();
  }
}

/**
 * A map written again after the engine drew it reads as written: its canvas handed over again, its old map dropped,
 * and the engine can give the new one the old one's id; a material kept by its maps' ids alone drew with the dropped
 * one, black (the house of records' brass plaques). The canary keeps a card's material by ids alone
 * (`rust.mapsAsHanded=0`) from its first frame: written again, it must not read as written.
 */
export async function mapWrittenAgain(lab: Lab): Promise<Checked> {
  const drawing = lab.drawing;
  lab.drawing = true;
  try {
    const held = await writtenTwice(lab, WRITTEN.again, false, 'written');
    if (held.first !== 'red') {
      return failed(`a card's map as first written read ${held.first}, not red: the check reads nothing`);
    }
    if (held.then !== 'green') {
      return failed(`a map written again after it was drawn read ${held.then}, not green, as written`);
    }
    const canary = await writtenTwice(lab, WRITTEN.canary, true, 'canary');
    if (canary.then === 'blue') {
      return failed('the canary: with materials kept by map ids alone, a map written again still read as written');
    }
    const canaryRead = `the canary, kept by ids alone: ${canary.then}`;
    return passed(`a map written again after it was drawn reads as written (${canaryRead})`);
  } finally {
    lab.drawing = drawing;
  }
}

/** A look that draws its material as it is, and one that draws a map of its own over it. */
const PLAIN_HOOKS = /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {}
fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool { return true; }
`;
const OWN_MAP_HOOKS = /* wgsl */ `
fn vertex_hook(v: ptr<function, Vertex>, instance: u32) {}
fn surface_hook(s: ptr<function, Surface>, in: VertexOut) -> bool {
  (*s).base = vec4f(textureSampleLevel(t_extra0, samp, in.uv, 0.0).rgb, 1.0);
  return true;
}
`;

/** A lit material that shows `map` whatever light falls on it. */
const LIT_BY_ITSELF = (map: Texture) => ({ map, emissiveMap: map, emissive: 0xffffff });

/** The materials with a look a card is tried on: the kit's, which look-alikes share (a hero's face, a foe's hide), and
 *  a look of its own with `map` as its material's or as the look's (the village's ground). */
const LOOKS: { name: string; material: (map: Texture) => Material }[] = [
  { name: "the kit's look", material: map => createKit().std(LIT_BY_ITSELF(map)) },
  {
    name: 'a look of its own',
    material: map => rustLook(new LitMaterial(LIT_BY_ITSELF(map)), ownLook('base', PLAIN_HOOKS)),
  },
  {
    name: "a look's own map",
    material: map => rustLook(new LitMaterial(), { ...ownLook('extra', OWN_MAP_HOOKS), maps: [map] }),
  },
];

function ownLook(name: string, hooks: string): RustLook {
  return { shader: { name: `lab painted late, ${name}`, hooks }, numbers: () => {} };
}

/** What a card of `material` reads once its map, handed over on a blank canvas a pixel wide, is painted green as the
 *  loading workers' maps are: its canvas sized and written, its texture told nothing. */
async function paintedLate(
  lab: Lab,
  made: (map: Texture) => Material,
  byIds: boolean,
  label: string
): Promise<{
  blank: string;
  then: string;
}> {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = BLANK_WIDE;
  const map = new CanvasTexture(canvas);
  let taken: Texture[] = [];
  try {
    return await beforeTheCamera(lab, made(map), byIds, async readUntil => {
      const blank = await readUntil('none', `rustcheck-late-${label}-blank`);
      taken = numbersUnderTaken(map);
      canvas.width = canvas.height = PAINTED_WIDE;
      fill(canvas, WRITTEN.again);
      return { blank, then: await readUntil('green', `rustcheck-late-${label}-painted`) };
    });
  } finally {
    for (const filler of taken) filler.dispose();
    map.dispose();
  }
}

/**
 * A look's map handed over blank and painted after reads as painted, on every kind of look. A shared look's materials
 * were told apart by their maps' ids alone, and the engine gives the painted picture the dropped blank one's id: a
 * ranger whose face was still being painted as he was first drawn kept a blank one, dark and flat, till the page was
 * loaded again (from play: "something happened to ranger's face", "like he became a ghoul or something", "reloaded
 * and its fine now"). The canary keeps them by ids alone (`rust.mapsAsHanded=0`): each must stay blank.
 */
export async function lookPaintedLate(lab: Lab): Promise<Checked[]> {
  const drawing = lab.drawing;
  lab.drawing = true;
  const checks: Checked[] = [];
  try {
    for (const { name, material } of LOOKS) {
      const label = name.replace(/\W+/g, '-');
      const held = await paintedLate(lab, material, false, label);
      const canary = await paintedLate(lab, material, true, `${label}-canary`);
      if (held.blank === 'green') checks.push(failed(`${name}: its blank map read green: the check reads nothing`));
      else if (held.then !== 'green')
        checks.push(failed(`${name}: a map painted after it was handed over read ${held.then}, not green`));
      else if (canary.then === 'green')
        checks.push(failed(`${name}: the canary, kept by map ids alone, still read as painted`));
      else
        checks.push(
          passed(`${name}: a map handed over blank and painted after reads as painted (the canary: ${canary.then})`)
        );
    }
    return checks;
  } finally {
    lab.drawing = drawing;
  }
}

/** The maps of their own of the looks shown here (`RustLook.maps`): the village's ground's, its paving's. */
function looksOwnMaps(): Texture[] {
  const maps = new Set<Texture>();
  G.scene.traverseVisible(object => {
    const mesh = object as Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    const look = lookOf(mesh.material);
    if (!look || look.shared) return;
    for (const map of look.maps ?? []) if (map) maps.add(map);
  });
  return [...maps];
}

/** Every map of `maps` marked changed, as one painted again is. */
function marked(maps: Texture[]): void {
  for (const map of maps) map.needsUpdate = true;
}

/**
 * A look draws with its own maps as painted last: one marked changed, the engine takes it again. A look's own maps
 * were asked after as it was first met alone, and the game hands a map out blank while a worker makes it: met
 * before they came, the village's ground, its paving and its grass drew white for good (from play, "village loaded
 * with white ground", "same problem on desktop"). With looks asked as they're first met alone
 * (`rust.looksByMaps=0`), none must be taken.
 */
export async function lookTakesItsMapAgain(lab: Lab, bridge: Bridge): Promise<Checked> {
  const maps = looksOwnMaps();
  if (!maps.length) return failed('no look shown here has a map of its own: the check has nothing to read');
  const drawing = lab.drawing;
  lab.drawing = true;
  try {
    await lab.step(2);
    marked(maps);
    const taken = await mapsTakenOver(lab, bridge, 3);
    if (taken < 1)
      return failed(`${maps.length} of the looks' own maps were marked changed and the engine took none again`);
    RUST.tune.looksByMaps = 0;
    marked(maps);
    const canary = await mapsTakenOver(lab, bridge, 3);
    if (canary !== 0)
      return failed(`the canary: with looks asked as first met alone, ${canary} of their maps were still taken`);
    return passed(
      `a look's own map marked changed is taken again (${taken} of ${maps.length} here; the canary: none)`
    );
  } finally {
    // (the canary left the looks with their maps as they were: asked again, they're taken)
    RUST.tune.looksByMaps = 1;
    await lab.step(2);
    lab.drawing = drawing;
  }
}
