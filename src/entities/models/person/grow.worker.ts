// The village folk's heads grown off the page by Bulwark's people module (engine/pkg-people), a wasm of its own the page
// never loads: it opens the head everyone shares and each one's own file once, and grows him in each fineness asked
// for, one after another. The look they're drawn by is the module's too, sent first: it's compiled as he's grown.
import start, { DressedPerson, people_look_of, PeopleBase, person_marks, type GrownPerson } from '../../../engine/pkg-people/people';
import type { Asked, Fineness, Grown, GrownBody, GrownHead, GrownPart, PartMesh } from './growing';
import type { LookGroup, Who } from './who';
import { pieces } from './pieces';
import { sharedTwist } from './twists';

/** the module's own numbers: its three details, what `take` hands over, its shader groups, and its kinds of part by name */
const LEVEL: Record<Fineness, number> = { near: 0, middle: 1, far: 2 };
const TAKES = { places: 0, normals: 1, colours: 2, masks: 3 };
const LOOK_GROUPS: readonly LookGroup[] = [1, 2, 4, 7, 9, 10];
const WHAT: Record<number, string> = { 1: 'skin', 4: 'hair', 6: 'mouth', 7: 'eye', 8: 'frame', 10: 'lens' };
const SKIN = 1;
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
const FILES: Record<Who, URL> = {
  hollis: new URL('./people/hollis.person.bin', import.meta.url),
  bertram: new URL('./people/bertram.person.bin', import.meta.url),
  odo: new URL('./people/odo.person.bin', import.meta.url),
};
const files = new Map<Who, Promise<Uint8Array>>();
/** `who`'s file, fetched once: begun as he's first asked for, not as his turn to be grown comes. */
function fileOf(who: Who): Promise<Uint8Array> {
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
    ...(skin ? { follow: base.follow(), foot: grown.foot() } : {}),
    meshes: skin ? [whole] : pieces(whole),
  };
}

/** how many cells hang (`HangingCloth.bones`), numbered after his joints */
const CELLS = 240;
const DRESSES: Partial<Record<Who, URL>> = {
  bertram: new URL('./people/bertram.dress.bin', import.meta.url),
  hollis: new URL('./people/hollis.dress.bin', import.meta.url),
  odo: new URL('./people/odo.dress.bin', import.meta.url),
};
const dresses = new Map<Who, Promise<Uint8Array>>();
function dressOf(who: Who): Promise<Uint8Array> | null {
  let file = dresses.get(who);
  const url = DRESSES[who];
  if (!file && url) dresses.set(who, file = bytesOf(url));
  return file ?? null;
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

async function grow({ who, fineness, body: asked }: Asked): Promise<void> {
  const base = await opened, him = await fileOf(who), dress = asked ? await dressOf(who) : null;
  const began = performance.now();
  const grown = base.grow(him, LEVEL[fineness]), made = dress ? new DressedPerson(dress, LEVEL[fineness]) : null;
  // (his throat joined to his own head before either's skin is taken: apart, one saw in between them)
  if (made && !made.meet(base, grown)) console.warn(`${who}'s throat met none of his neck`);
  const parts = Array.from({ length: grown.parts() }, (_, at) => partOf(grown, at, base));
  grown.free();
  const marks = person_marks(him, LEVEL[fineness]), body = made ? bodyOf(made) : undefined;
  const head: GrownHead = {
    who, fineness, marks, marksSize: Math.sqrt(marks.length / 4), parts, ms: performance.now() - began, body,
  };
  const buffers = new Set<ArrayBufferLike>([marks.buffer]);
  for (const { meshes } of parts) {
    for (const mesh of meshes) for (const numbers of Object.values(mesh)) buffers.add(numbers.buffer);
  }
  for (const { mesh, joints, weights, map } of body?.parts ?? []) {
    for (const numbers of [...Object.values(mesh), joints, weights, map]) buffers.add(numbers.buffer);
  }
  self.postMessage({ who, fineness, head } satisfies Grown, { transfer: [...buffers] as Transferable[] });
}

let last = Promise.resolve();
self.onmessage = ({ data }: MessageEvent<Asked>) => {
  void fileOf(data.who);
  last = last.then(() => grow(data)).catch((error: unknown) => {
    self.postMessage({ ...data, failed: String(error) } satisfies Grown);
  });
};
