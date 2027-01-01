// The village folk's heads grown off the page by Bulwark's people module (engine/pkg-people), a wasm of its own the page
// never loads: it opens the head everyone shares and each one's own file once, and grows him in each fineness asked
// for, one after another. The look they're drawn by is the module's too, sent first: it's compiled as he's grown.
import start, { BodyShape, type CutOutfit, DressedPerson, people_look_of, PeopleBase, person_marks, type GrownPerson } from '../../../engine/pkg-people/people';
import type { Asked, Fineness, Grown, GrownBody, GrownFace, GrownHead, GrownPart, PartMesh } from './growing';
import { isDressed, isHeroWho, modelOf, type Grows, type HeroModel, type LookGroup, type Who } from './who';
import { headSkin, levelsOf, type Bound } from './bodyLevels';
import { beardEvened, fewerHairs } from './fewerHairs';
import { cuffsApart } from './cuffs';
import { shadeFingers } from './fingerSkin';
import { pieces } from './pieces';
import { hairByEars, softenTemples } from './temples';
import { sharedTwist } from './twists';

/** the module's own numbers: its three details, what `take` hands over, its shader groups, and its kinds of part by name */
const LEVEL: Record<Fineness, number> = { near: 0, middle: 1, far: 2 };
/** how many of a hero's hairs one stands for in each hair made of what he's grown in (heroLook.ts `SHOWN_FROM`) */
const FEWER: Record<Fineness, readonly number[]> = { near: [], middle: [3], far: [3, 8, 22, 60] };
const TAKES = { places: 0, normals: 1, colours: 2, masks: 3 };
const LOOK_GROUPS: readonly LookGroup[] = [1, 2, 4, 7, 9, 10];
const WHAT: Record<number, string> = { 1: 'skin', 4: 'hair', 6: 'mouth', 7: 'eye', 8: 'frame', 10: 'lens' };
const SKIN = 1, HAIR = 4;
/** his head's bone among his skin's three (realHead.ts: chest, neck, head), counted from 1 */
const HEAD_BONE = 3;

async function bytesOf(url: URL): Promise<Uint8Array> {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${url.pathname}: ${answer.status}`);
  return new Uint8Array(await answer.arrayBuffer());
}

const shared = bytesOf(new URL('./people/people.base.bin', import.meta.url));
const moves = bytesOf(new URL('./people/people.face.bin', import.meta.url));
/** each one's own file, as it's packed */
const FILES: Record<Grows, URL> = {
  hollis: new URL('./people/hollis.person.bin', import.meta.url),
  bertram: new URL('./people/bertram.person.bin', import.meta.url),
  odo: new URL('./people/odo.person.bin', import.meta.url),
  warrior: new URL('./people/warrior.person.bin', import.meta.url),
  'warrior-veteran': new URL('./people/warrior-veteran.person.bin', import.meta.url),
  'warrior-northman': new URL('./people/warrior-northman.person.bin', import.meta.url),
  'warrior-elder': new URL('./people/warrior-elder.person.bin', import.meta.url),
  mage: new URL('./people/mage.person.bin', import.meta.url),
  'mage-wanderer': new URL('./people/mage-wanderer.person.bin', import.meta.url),
  'mage-sage': new URL('./people/mage-sage.person.bin', import.meta.url),
  ranger: new URL('./people/ranger.person.bin', import.meta.url),
  'ranger-tracker': new URL('./people/ranger-tracker.person.bin', import.meta.url),
  'ranger-elder': new URL('./people/ranger-elder.person.bin', import.meta.url),
};
const files = new Map<Grows, Promise<Uint8Array>>();
/** `who`'s file, fetched once: begun as he's first asked for, not as his turn to be grown comes. */
function fileOf(who: Grows): Promise<Uint8Array> {
  let file = files.get(who);
  if (!file) {
    file = bytesOf(FILES[who]);
    file.catch(() => undefined);
    files.set(who, file);
  }
  return file;
}

/** the module begun, its per-group looks sent, the shared head opened */
const opened = (async (): Promise<PeopleBase> => {
  await start({ module_or_path: fetch(new URL('../../../engine/pkg-people/people_bg.wasm', import.meta.url)) });
  const looks = {} as Record<LookGroup, string>;
  for (const group of LOOK_GROUPS) looks[group] = people_look_of(group);
  self.postMessage({ looks } satisfies Grown);
  const base = new PeopleBase(await shared);
  // (how faces move, before anyone is grown: each point is told its place in the table)
  base.learn(await moves);
  const face = base.take_face();
  self.postMessage({ face } satisfies Grown, { transfer: [face.buffer] });
  return base;
})();
// (heard where he's grown: a failure said once, not as an error of the worker's too)
for (const each of [shared, moves, opened]) each.catch(() => undefined);

/** The `at`th part of `grown`, its arrays taken out of the module. */
function partOf(grown: GrownPerson, at: number, base: PeopleBase): GrownPart {
  const kind = grown.kind(at), skin = kind === SKIN;
  const whole: PartMesh = {
    positions: grown.take(at, TAKES.places), normals: grown.take(at, TAKES.normals),
    colors: grown.take(at, TAKES.colours), uv: grown.take(at, TAKES.masks), indices: grown.take_indices(at),
  };
  return {
    kind, what: WHAT[kind] ?? String(kind), numbers: [...grown.material(at, skin ? HEAD_BONE : 0)],
    // (the finest head's shares: a far one leaves the last of its points out, and is refused with more shares than points)
    ...(skin ? { follow: base.follow().slice(0, whole.positions.length / 3), foot: grown.foot() } : {}),
    meshes: skin || kind === HAIR ? [whole] : pieces(whole),
  };
}

/** how many cells hang (`HangingCloth.bones`), numbered after his joints */
const CELLS = 240;
const DRESSES: Record<Who, URL> = {
  bertram: new URL('./people/bertram.dress.bin', import.meta.url),
  hollis: new URL('./people/hollis.dress.bin', import.meta.url),
  odo: new URL('./people/odo.dress.bin', import.meta.url),
};
const dressed = (who: Grows): who is Who => who in DRESSES;
const dresses = new Map<Who, Promise<Uint8Array>>();
function dressOf(who: Who): Promise<Uint8Array> {
  let file = dresses.get(who);
  if (!file) dresses.set(who, file = bytesOf(DRESSES[who]));
  return file;
}

/** each class's outfit, and the shape of everyone's body, which it's cut on: fetched as one is first asked for */
const OUTFITS: Partial<Record<HeroModel, URL>> = { ranger: new URL('./people/ranger.outfit.bin', import.meta.url) };
const outfits = new Map<HeroModel, Promise<Uint8Array>>();
let shape: Promise<BodyShape> | null = null;
/** the last few cut, by whose and what they were told: each is sewn as finely as he's seen, and most of the work is the cut */
const cuts = new Map<string, CutOutfit>();
const CUTS_KEPT = 4;
async function cutFor(model: HeroModel, told = '{}'): Promise<CutOutfit> {
  const key = `${model} ${told}`, had = cuts.get(key);
  if (had) return had;
  shape ??= bytesOf(new URL('./people/people.shape.bin', import.meta.url)).then((bytes) => new BodyShape(bytes));
  let outfit = outfits.get(model);
  if (!outfit) outfits.set(model, outfit = bytesOf(OUTFITS[model]!));
  const cut = (await shape).cut(await outfit, told);
  cuts.set(key, cut);
  for (const old of [...cuts.keys()].slice(0, -CUTS_KEPT)) { cuts.get(old)!.free(); cuts.delete(old); }
  return cut;
}

/** His body in its clothes (`made`), each part's arrays taken out of the module. */
function bodyOf(made: DressedPerson): GrownBody {
  const began = performance.now();
  const parts = Array.from({ length: made.parts() }, (_, at) => ({
    kind: made.kind(at), numbers: [...made.material(at)], side: made.map_side(at),
    mesh: {
      positions: made.take(at, TAKES.places), normals: made.take(at, TAKES.normals),
      colors: made.take(at, TAKES.colours), uv: made.take(at, TAKES.masks), indices: made.take_indices(at),
    },
    joints: made.take_joints(at), weights: made.take_weights(at), map: made.take_map(at),
  }));
  const body = { names: made.joints(), rest: made.rest(), inverses: made.inverses(), cloth: made.take_cloth(), parts };
  const first = body.names.length + CELLS;
  for (const { mesh, joints, weights } of parts) sharedTwist({ positions: mesh.positions, joints, weights }, body.names, body.rest, first);
  made.free();
  return { ...body, ms: performance.now() - began };
}

/** `body`'s parts as the engine's pool draws them, sent after him: each a second's work at the finest. */
async function sendLevels(asked: Asked, parts: readonly Bound[]): Promise<void> {
  const levels = [];
  for (const part of parts) levels.push(await levelsOf(part));
  const buffers = levels.flatMap(({ clusters, shadow }) => [...Object.values(clusters) as Uint32Array[], shadow].map(({ buffer }) => buffer));
  self.postMessage({ ...asked, levels } satisfies Grown, { transfer: buffers as Transferable[] });
}
/** `part` over copies of its numbers: its own go with him. */
const copied = ({ kind, mesh, joints, weights }: Bound): Bound => structuredClone({ kind, mesh, joints, weights });

async function grow({ who, fineness, told }: Asked): Promise<void> {
  const base = await opened, him = await fileOf(who), dress = dressed(who) ? await dressOf(who) : null;
  const began = performance.now();
  // (a hero with no outfit has his head alone: it goes on the body the game builds him)
  const cut = isHeroWho(who) && isDressed(who) ? (await cutFor(modelOf(who), told)).sewn(LEVEL[fineness]) : null;
  const grown = base.grow(him, LEVEL[fineness]), made = cut ?? (dress && new DressedPerson(dress, LEVEL[fineness]));
  // (his throat joined to his own head before either's skin is taken: apart, one saw in between them)
  if (made && !made.meet(base, grown)) console.warn(`${who}'s throat met none of his neck`);
  const parts = Array.from({ length: grown.parts() }, (_, at) => partOf(grown, at, base));
  grown.free();
  if (isHeroWho(who)) {
    softenTemples(parts.find(part => part.kind === SKIN)!);
    if (who === 'ranger') hairByEars(parts.find(part => part.kind === HAIR)!);
    beardEvened(parts, HAIR);
  }
  const fewer = isHeroWho(who) ? fewerHairs(parts, HAIR, FEWER[fineness]) : undefined;
  // A GPU piece can end halfway through a pair of hair vertices. Thin only complete strips.
  for (const part of parts) if (part.kind === HAIR) part.meshes = pieces(part.meshes[0]);
  const marks = person_marks(him, LEVEL[fineness]), body = made && bodyOf(made);
  if (body && isHeroWho(who)) {
    if (modelOf(who) === 'ranger') shadeFingers(body, body.names.length + CELLS);
    body.parts = cuffsApart(body, body.names.length + CELLS);
  }
  const forLevels = body && [...body.parts, ...parts.filter(({ follow }) => follow).map(headSkin)].map(copied);
  const face: GrownFace = { who, fineness, marks, marksSize: Math.sqrt(marks.length / 4), parts, fewer, ms: performance.now() - began };
  const head = body ? { ...face, body } as GrownHead : face;
  const buffers = new Set<ArrayBufferLike>([marks.buffer]);
  for (const { meshes } of [...parts, ...(fewer ?? []).flatMap((each) => each.parts)]) {
    for (const mesh of meshes) for (const numbers of Object.values(mesh)) buffers.add(numbers.buffer);
  }
  for (const { mesh, joints, weights, map } of body?.parts ?? []) {
    for (const numbers of [...Object.values(mesh), joints, weights, map]) buffers.add(numbers.buffer);
  }
  self.postMessage({ who, fineness, told, head } satisfies Grown, { transfer: [...buffers] as Transferable[] });
  if (forLevels) await sendLevels({ who, fineness, told }, forLevels);
}

let last = Promise.resolve();
self.onmessage = ({ data }: MessageEvent<Asked>) => {
  void fileOf(data.who);
  last = last.then(() => grow(data)).catch((error: unknown) => {
    self.postMessage({ ...data, failed: String(error) } satisfies Grown);
  });
};
