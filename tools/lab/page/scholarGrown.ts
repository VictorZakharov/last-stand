// `lab scholar --grown`: Brother Hollis in the head grown for him (src/entities/models/person/worn.ts), in all he's
// drawn in: by themselves the lab's pages grow him in the coarsest alone, so a command that looks at him close asks
// here (`grownOn`). Read: that the page doesn't stand still as the finer ones are put on him, that he's drawn coarser as
// he's drawn small, that he blinks, that his talk reaches his lips, that the foot of his neck stays inside his collar in every way he holds his head, that his head
// weighs no more than its budget, and that nothing is compiled as he's drawn. A tree with no head to grow (`--ab`'s
// main) is pictured from the same cameras.
import { Mesh, Vec3 } from './sceneApi.ts';
import { realWait, type Lab, type Pictured, type Report, type ViewName } from './lab';
import type { Scholar } from '../../../src/entities/models/scholar';
import { PIPELINES } from '../../../src/engine/pipelinesAside';
import { G } from '../../../src/state';
import { scholarTalk } from '../../../src/world/houses/library';
import { portraitPoses } from '../../../src/audio/hollis/poses';
import { forgetPortrait, portrait, portraitMade, speakingPhoto } from '../../../src/ui/guide/portraits';
import { SEEN_FROM } from './scholar';
import { changesSaid } from './scholarChanges';
import { Levels } from './headLevels';
import { FOOT, inCollar as neckIn, type InCollar } from './inCollar';
import { holesSaid, tear } from './skinHoles';
import { builtRoom } from './roomFrame';
import { LOOKED_AGAIN, WAITED_MOST, whileStepped } from './whileStepped';

type Growing = typeof import('../../../src/entities/models/person/growing');

/** the module he's grown by, where the tree has it (an A/B's older commit has none) */
const GROWING = Object.values(
  import.meta.glob<Growing>('../../../src/entities/models/person/growing.ts', { eager: true }),
)[0];

/** his blinks: how long he's watched (frames), how many are due in it, how shut a lid is shut, and the longest it may
 *  stay so (frames) */
const BLINKS = { watched: 900, least: 2, most: 7, shut: 0.9, longest: 12 };
/** how far off his face he's stood before (m), nearest first: a fineness of him for each */
const DISTANCES = [0.75, 6, 12];
/** the most his grown head's geometry may weigh, all he's grown in together, at any level (MB) */
const HEAD_MOST = 75;
const MEGABYTE = 1024 * 1024;
/** what the canary raises his neck by (m) and how much it widens it */
const CANARY_NECK = { raised: 0.09, widened: 1.2 };
/** a syllable said to him (an open, round vowel), and the least of it his lips show: his mouth open, pushed out (the
 *  last of a face's nine moves) */
const SYLLABLE = { open: 0.8, round: 0.5, smile: 0, brow: 0 };
const PUCKER = 8;
const SHOWN = { open: 1, round: 0.2 };
/** how far his lips may be parted with nothing said */
const PARTED = 0.05;

/** the longest the page may stand still for him to be put on, past a frame of the game's (ms) */
const PAGE_HELD = 60;

/** Turns the camera so his face is ahead of it `away` m off. */
function cameraAt(scholar: Scholar, away: number): void {
  const joint = scholar.root.getObjectByName('scholar head')!;
  joint.updateWorldMatrix(true, false);
  const face = joint.getWorldPosition(new Vec3());
  const ahead = new Vec3(0, 0, 1).transformDirection(joint.matrixWorld).setY(0).normalize();
  const { camera } = G;
  camera.position.copy(face).addScaledVector(ahead, away);
  camera.lookAt(face);
  camera.updateMatrixWorld();
}

/** `frames` frames of him alone, the camera held by `place` before each. */
function framesOfHim(scholar: Scholar, frames: number, place: () => void, each?: (frame: number) => boolean): void {
  for (let frame = 0; frame < frames; frame++) {
    place();
    scholar.update(1 / 60, null, false);
    if (each?.(frame)) return;
  }
}

/** `work` done, and the longest one task of the page's held it meanwhile (ms; a task under 50 is none). */
async function heldBy<T>(work: () => Promise<T>): Promise<{ value: T; most: number }> {
  let most = 0;
  const watch = new PerformanceObserver((list) => {
    for (const { duration } of list.getEntries()) most = Math.max(most, duration);
  });
  watch.observe({ entryTypes: ['longtask'] });
  const value = await work();
  await realWait(LOOKED_AGAIN);
  watch.disconnect();
  return { value, most };
}

/** The first frame he's drawn in with what was just put on him, and one after it, close (ms, the page's own time). */
async function firstDrawn(lab: Lab, scholar: Scholar): Promise<[number, number]> {
  const { realNow } = window.__labClock;
  const timed = async (): Promise<number> => {
    cameraAt(scholar, 1.5);
    const began = realNow();
    await lab.step(1);
    return realNow() - began;
  };
  const first = await timed();
  await timed();
  return [first, await timed()];
}

/** The page held for `ms`, the canary's. */
function stall(ms: number): void {
  const { realNow } = window.__labClock;
  const until = realNow() + ms;
  while (realNow() < until);
}

/** Him in all he's drawn in, the finer put on as he's looked at, as they are on whoever walks up to him; null where
 *  the tree grows none. The canary holds the page as each is made ready, which goes to `stalled`. */
export async function grownOn(
  lab: Lab, scholar: Scholar, problems: string[], stalled?: string[],
): Promise<string | null> {
  if (!GROWING) return null;
  const { worn } = scholar;
  if (!worn.real || !scholar.root.visible) {
    problems.push('he was seated with no head on');
    return null;
  }
  // (for this ask alone: left on, the room would put them on him too)
  GROWING.GROWING.finest = true;
  const asked = GROWING.finenesses().map((fineness) => GROWING.grownHead('hollis', fineness));
  GROWING.GROWING.finest = false;
  const each: string[] = [];
  let still = 0, slowest = 0;
  for (const coming of asked) {
    const grown = await whileStepped(lab, coming);
    if (!grown || grown === 'late') {
      const late = `his head wasn't grown in ${WAITED_MOST / 1000} s`;
      problems.push(grown ? late : "he wasn't grown in all he is drawn in");
      break;
    }
    each.push(`${grown.fineness} in ${(grown.ms / 1000).toFixed(1)} s`);
    const { value: put, most } = await heldBy(() => {
      if (stalled) stall(2 * PAGE_HELD);
      return whileStepped(lab, worn.wear(grown));
    });
    if (put === 'late') problems.push(`his ${grown.fineness} head was never ready to put on`);
    const [first, after] = await firstDrawn(lab, scholar);
    // (a frame of the game's is stepped in the same task as a piece of him is handed over)
    still = Math.max(still, most - after);
    slowest = Math.max(slowest, first - after);
  }
  if (still > PAGE_HELD) {
    (stalled ?? problems).push(`the page stood still ${still.toFixed(0)} ms past a frame's as his head was made ready`);
  }
  if (slowest > PAGE_HELD) {
    problems.push(`the first frame of a finer head took ${slowest.toFixed(0)} ms more than one after`);
  }
  const longest = still > 0 ? `${still.toFixed(0)} ms past a frame's` : 'no longer than a frame';
  return `grown off the page ${each.join(', ')}, the first there as his room opened; as the finer ones were made ready `
    + `the page's longest task was ${longest}, and the first frame of one took `
    + `${Math.max(0, slowest).toFixed(1)} ms more than one after it`;
}

/** The triangles of his grown head as it's shown now. */
function trianglesShown(scholar: Scholar): number {
  let triangles = 0;
  scholar.worn.real!.root.traverseVisible((piece) => {
    if (piece instanceof Mesh) triangles += (piece.geometry.index?.count ?? 0) / 3;
  });
  return triangles;
}

/** Him from each distance: fewer triangles the further off, each fineness coming on by itself; where he's grown in one
 *  alone (Very low, a phone, WebGL2), that one from everywhere. */
function hairsSaid(scholar: Scholar, problems: string[]): string {
  if (!scholar.worn.real!.has('middle')) return `his head's triangles: ${trianglesShown(scholar)} from everywhere`;
  const counts = DISTANCES.map((away) => {
    framesOfHim(scholar, 2, () => cameraAt(scholar, away));
    return trianglesShown(scholar);
  });
  for (let at = 1; at < counts.length; at++) {
    if (counts[at] >= counts[at - 1]) {
      problems.push(`${DISTANCES[at]} m off he's drawn with ${counts[at]} triangles, no fewer than nearer`);
    }
  }
  const said = counts.map((count, at) => `${Math.round(count / 1000)}k at ${DISTANCES[at]} m`);
  return `his head's triangles: ${said.join(', ')}`;
}

/** What his grown head's geometry weighs, all he's grown in, shown or not. */
function weightSaid(scholar: Scholar, problems: string[]): string {
  const arrays = new Set<ArrayBufferView>();
  scholar.worn.real!.root.traverse((piece) => {
    if (!(piece instanceof Mesh)) return;
    const { attributes, index } = (piece as Mesh).geometry;
    for (const attribute of Object.values(attributes)) arrays.add(attribute.array);
    if (index) arrays.add(index.array);
  });
  const weighs = [...arrays].reduce((sum, { byteLength }) => sum + byteLength, 0) / MEGABYTE;
  if (weighs > HEAD_MOST) problems.push(`his head's geometry weighs ${weighs.toFixed(0)} MB, over ${HEAD_MOST}`);
  return `his head's geometry, all he's grown in: ${weighs.toFixed(1)} MB`;
}

/** His lids over `BLINKS.watched` frames; the canary holds them open. */
function blinksSaid(scholar: Scholar, problems: string[], canary: boolean): string {
  const { face } = scholar.worn;
  let blinks = 0;
  let shut = 0;
  let longest = 0;
  framesOfHim(scholar, BLINKS.watched, () => cameraAt(scholar, 1.5), () => {
    if (canary) face.blink = 0;
    shut = face.blink > BLINKS.shut ? shut + 1 : 0;
    if (shut === 1) blinks++;
    longest = Math.max(longest, shut);
    return false;
  });
  const over = `${BLINKS.watched / 60} s`;
  if (blinks < BLINKS.least || blinks > BLINKS.most) problems.push(`he blinked ${blinks} times in ${over}`);
  if (longest > BLINKS.longest) problems.push(`his eyes stayed shut ${longest} frames in a blink`);
  return `he blinked ${blinks} times in ${over}, his lids shut ${longest} frames at most`;
}

/** A syllable said to him, and the lips it's given to; the canary says none. */
function talkSaid(scholar: Scholar, problems: string[], canary: boolean): string {
  const { face } = scholar.worn;
  if (!canary) scholar.say(SYLLABLE);
  framesOfHim(scholar, 1, () => cameraAt(scholar, 1.5));
  const { open } = face;
  const round = face.moves[PUCKER];
  scholar.say({ open: 0, round: 0, smile: 0, brow: 0 });
  framesOfHim(scholar, 1, () => cameraAt(scholar, 1.5));
  if (open < SHOWN.open || round < SHOWN.round) {
    problems.push(`a syllable never reached his lips: open ${open.toFixed(2)}, round ${round.toFixed(2)}`);
  }
  if (face.open > PARTED) problems.push('his lips stayed parted after his talk');
  return `a syllable parts his lips ${open.toFixed(2)} and rounds them ${round.toFixed(2)}, and lets them go`;
}

/** His neck in his collar as he holds his head now. */
function inCollar({ root }: Scholar): InCollar {
  const neck = root.getObjectByName('scholar neck')!;
  return neckIn({ who: 'hollis', root, neck, cloths: [root.getObjectByName('scholar cowl') as Mesh] });
}

/** One way he holds his head, by what he's doing: the hero he looks at, and the frames it takes him. */
interface Held {
  what: string;
  hero: [number, number] | null;
}

const HELD: Held[] = [
  { what: 'reading', hero: null },
  { what: 'talked to', hero: SEEN_FROM },
  { what: 'talked to from his left', hero: [1.6, 1.2] },
];

/** Him held at his table in each way he holds his head, `each` read in it. */
async function heldEachWay(lab: Lab, each: (what: string) => void): Promise<void> {
  const { group } = builtRoom('library')!;
  const { drawing } = lab;
  lab.drawing = false;
  for (const { what, hero } of HELD) {
    const [x, z] = hero ?? [3.5, 3.2];
    G.player.place(new Vec3(x, 0, z).applyMatrix4(group.matrixWorld), 0);
    scholarTalk.talking = !!hero;
    await lab.step(200);
    each(what);
  }
  scholarTalk.talking = false;
  lab.drawing = drawing;
}

/** His neck in his collar in each way he holds his head, him pictured in it; the canary lifts his neck out, and widens
 *  it (`problems` its foot's, `through` his skin's). In a body of his own his neck and collar are one skin with it:
 *  he's only pictured. */
async function neckSaid(
  lab: Lab, scholar: Scholar, problems: string[], through: string[], moments: Pictured[], canary: boolean,
): Promise<string> {
  if (scholar.worn.dressed) {
    if (!canary) await heldEachWay(lab, (what) => moments.push(...pictured(lab, scholar, what)));
    return "his neck is his own body's, no foot of it in a collar to read";
  }
  const said: string[] = [];
  const neck = scholar.root.getObjectByName('hollis grown neck')!;
  await heldEachWay(lab, (what) => {
    if (canary) neck.position.y += CANARY_NECK.raised;
    const { under } = inCollar(scholar);
    if (canary) neck.position.y -= CANARY_NECK.raised;
    if (canary) neck.scale.set(CANARY_NECK.widened, 1, CANARY_NECK.widened);
    const { out, bare } = inCollar(scholar);
    neck.scale.set(1, 1, 1);
    const empty = bare ? `, no neck in it for ${bare}°` : '';
    said.push(`${what} ${(under * 1000).toFixed(0)} mm, ${(out * 1000).toFixed(1)} mm${empty}`);
    if (under < FOOT.under) problems.push(`the foot of his neck shows in his collar ${what}`);
    if (bare > FOOT.bare) problems.push(`his neck ends over his collar for ${bare}° of the way round, ${what}`);
    if (out > FOOT.out) through.push(`his skin comes ${(out * 1000).toFixed(1)} mm out through his collar ${what}`);
    if (!canary) moments.push(...pictured(lab, scholar, what));
  });
  return `his neck's foot under his collar's edge, and his skin out past it: ${said.join('; ')}`;
}

/** His face close from each side, and as he's stood before. */
function pictured(lab: Lab, scholar: Scholar, what: string): Pictured[] {
  const joint = scholar.root.getObjectByName('scholar head')!;
  const ahead = new Vec3(0, 0, 1).transformDirection(joint.matrixWorld);
  const at = joint.getWorldPosition(new Vec3()).addScaledVector(ahead, 0.05).add(new Vec3(0, 0.06, 0));
  // (the views are turned as the hero faces: as he does, `front` is his face)
  G.player.facing = Math.atan2(ahead.x, ahead.z);
  const label = `grown-${what.replace(/\s+/g, '-')}`;
  // (as fine as he's drawn so near: that goes by the game's own camera, not a picture's)
  scholar.worn?.real?.seenFrom(0);
  const close: ViewName[] = ['front', 'left', 'back', 'right', 'above'];
  return [
    lab.picture(label, close, [`${what}, close`], { at, distance: 0.75 }),
    lab.picture(`${label}-stood-before`, ['front'], [`${what}, stood before`], { at, distance: 1.6 }),
  ];
}

/** what his talk card's pictures are called on the sheet */
const CARD = ['his talk card, at rest and speaking'];

/** His talk card's pictures as they stand. */
function cardTiles(): Pictured['tiles'] {
  return portraitPoses.flatMap((_, pose) => {
    const photo = speakingPhoto('scholar', pose);
    return photo ? [{ view: String(pose), png: photo.toDataURL(), width: photo.width, height: photo.height }] : [];
  });
}

/** Him as a tree with no head to grow builds him, from the same cameras, and his card's pictures. */
async function builtPictured(lab: Lab, scholar: Scholar): Promise<Pictured[]> {
  const moments: Pictured[] = [];
  await heldEachWay(lab, (what) => moments.push(...pictured(lab, scholar, what)));
  if (!portraitMade('scholar')) await whileStepped(lab, portrait('scholar'));
  return [...moments, { label: 'grown-card', tiles: cardTiles(), notes: CARD }];
}

/** His talk card's pictures, at rest and speaking, made again in his finest. */
async function cardSaid(lab: Lab, problems: string[], moments: Pictured[]): Promise<string> {
  forgetPortrait('scholar');
  const made = await whileStepped(lab, portrait('scholar'));
  const tiles = cardTiles();
  const different = new Set(tiles.map(({ png }) => png)).size;
  if (!made || made === 'late' || different !== portraitPoses.length) {
    problems.push(`his card has ${different} pictures of him speaking, of ${portraitPoses.length}`);
  }
  if (tiles.length) moments.push({ label: 'grown-card', tiles, notes: CARD });
  return `his card: ${different} pictures of him speaking`;
}

/** `lab scholar --grown`, the hero in the library and him held at his table. */
export async function scholarGrown(lab: Lab, scholar: Scholar, canary: boolean): Promise<Report> {
  const problems: string[] = [];
  const moments: Pictured[] = [];
  const compiled = PIPELINES.late;
  const planted: [string, string[]][] = [
    ['his lids held open', []], ['no syllable said', []], ['his neck raised', []], ['his neck widened', []],
    ['the page held', []], ['his hair lost further off', []], ['his skin torn at the nape', []],
  ];
  const [[, lids], [, lips], [, neck], [, wide], [, held], [, bald], [, holed]] = planted;
  const levels = new Levels();
  const looked = { joint: scholar.root.getObjectByName('scholar head')!, worn: scholar.worn };
  const put = await grownOn(lab, scholar, problems, canary ? held : undefined);
  if (!put) {
    const built = GROWING ? [] : await builtPictured(lab, scholar);
    return { text: 'no head is grown here', problems, moments: built };
  }
  const lines = [put];
  if (!canary) {
    for (const fineness of ['far', 'middle', 'near'] as const) {
      if (scholar.worn.real!.has(fineness)) levels.take(lab, looked, fineness);
    }
    lines.push(levels.tell(moments));
  }
  lines.push(hairsSaid(scholar, problems), weightSaid(scholar, problems));
  const mend = canary ? tear(scholar.worn.real!.root) : null;
  lines.push(holesSaid('Hollis', scholar.worn.real!.root, canary ? holed : problems));
  mend?.();
  lines.push(blinksSaid(scholar, canary ? lids : problems, canary));
  lines.push(talkSaid(scholar, canary ? lips : problems, canary));
  lines.push(await neckSaid(lab, scholar, canary ? neck : problems, canary ? wide : problems, moments, canary));
  lines.push(changesSaid(lab, scholar, canary ? bald : problems, moments, canary));
  if (!canary) lines.push(await cardSaid(lab, problems, moments));
  const late = PIPELINES.late - compiled;
  lines.push(`${late} pipelines first asked for as he was drawn`);
  if (late) problems.push(`${late} pipelines were compiled as he was drawn`);
  if (!canary) return { text: lines.join('\n'), problems, moments };
  for (const [what, found] of planted) {
    // (in a body of his own his neck isn't read: nothing of it is planted)
    if (scholar.worn.dressed && what.startsWith('his neck')) continue;
    lines.push(`canary, ${what}: ${found.length ? 'caught' : 'went unseen'}`);
    if (!found.length) problems.push(`the canary's ${what} went unseen`);
  }
  return { text: lines.join('\n'), problems, moments };
}
