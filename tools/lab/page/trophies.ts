// `lab trophies`: the house of records' trophies as a player meets them (`src/world/houses/records.ts`, each boss's
// model in `src/world/trophies/`, its kind and place in its `data/foes/` file). Every boss a battleground brings has a
// trophy, a place and a model of its own. Walked in with no boss beaten: each place shows its empty shield or its empty
// stand (a ray at it meets the mount, never a trophy). Every boss beaten: each trophy is shown on its own place (a ray
// meets it, and it stands where its place is), the wall shields two facing two (each left one straight across from
// its right one, facing it). No pipeline is made from going in to the end, every frame drawn. The
// room's draws and triangles counted from one stand, beaten and not. Pictured: the shields and the cabinet over the
// shoulder and from above, each way, the shields from straight above, and each place close up from its front and
// three-quarters. On a tree without the
// places (main, under `--ab`), the counts and the pictures of the room alone. `--canary` shows a trophy whose boss is
// unbeaten, sets another 5 cm off its place and reads a shield 30 cm along from its partner, all of which must be
// caught.
import { Node, Raycaster, Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import { BIOME_IDS, bossesOf, rungBoss } from '../../../src/data/biomes';
import { roomAt, TROPHIES } from '../../../src/data/houses';
import type { EnemyId } from '../../../src/data/enemies';
import { chronicleOf } from '../../../src/game/chronicle';
import { enterRoom, writeRecords } from '../../../src/game/rooms';
import { hitEnemy } from '../../../src/combat/damage';
import { readyBoss } from '../../../src/game/bossReady';
import { loadProfile } from '../../../src/loot/profile';
import { faceCamera, viewMode, type ViewMode } from '../../../src/core/renderer';
import { groundHeight } from '../../../src/world/ground';
import type { TrophyPlaceShown } from '../../../src/world/rooms';
import { PIPELINES } from '../../../src/engine/pipelinesAside';
import { countedFrame, viewBy } from './villageHallCull';
import { toVillage } from './village';
import { cardsRead, cardTextsRead, circletCardRead, hidePlaque, plaquePictures, plaquesRead } from './trophyLabels';
import { livesRead } from './trophyLives';
import { medallionLit } from './trophyMedallion';
import { builtRoom } from './roomFrame';

/** Select the display checks or the earned trophy lifecycle, and whether to plant a fault. */
export interface TrophiesOptions {
  canary: boolean;
  earned: boolean;
  preview?: boolean;
}

/** the frames a stand settles for, and the most a door may take to open (the rooms' warm-up under its bar) */
const SETTLE = 15;
const DOOR_FRAMES = 600;
/** how far out from a wall place a ray at it starts, and the furthest it may go to meet its mount (m) */
const WALL_RAY = 0.9;
const WALL_REACH = 1.0;
/** how far over a cabinet stand a ray down at it starts, and the furthest it may go to meet the stand (m) */
const STAND_RAY = 0.45;
const STAND_REACH = 0.47;
/** how far a trophy may stand from its place's middle (m) */
const ON_PLACE = 0.005;
/** how far along the room the canary reads a wall shield off its partner across (m) */
const PAIR_CANARY = 0.3;
/** how far the canary sets a trophy off its place (m) */
const PLANT_OFF = 0.05;
/** the close-ups' distance from a wall trophy and a cabinet one, and the turn a three-quarters view is taken from */
const CLOSE: Record<TrophyPlaceShown['kind'], number> = { wall: 3.85, cabinet: 1.9 };
const THREE_QUARTERS = 0.65;
/** where the hero stands in the Hall of Records (its own frame: x across, z from the back to the door) to see each:
 *  the side walls' shields, two facing two down its back half, from by the door looking to the back (π), and the
 *  cabinet in the east wall's front corner, facing it (π/2) */
const STANDS: Record<'wall' | 'cabinet', { at: [number, number]; facing: number }> = {
  wall: { at: [0, 2.4], facing: Math.PI },
  cabinet: { at: [2.2, 2.3], facing: Math.PI / 2 },
};

/** Every boss a battleground brings (its ladder's, and its special waves' under the boss they're counted by). */
function bossesOfMain(): EnemyId[] {
  const all = BIOME_IDS.flatMap((b) => bossesOf(b));
  return [...new Set(all.map((b) => rungBoss(b)))];
}

/** the trophies' own models, by their files' names (a boss with none is shown by its kind's plain one) */
const OWN_MODELS = Object.keys(import.meta.glob('../../../src/world/trophies/*.ts'))
  .map((path) => path.replace(/^.*\//, '').replace(/\.ts$/, ''));

/** The hero put at `at` in the Hall of Records' frame, facing `facing`, in `view`, and let settle: the Hall is set
 *  `roomAt('records')` in front of the living room, in whose frame the house's scene is (world/houseScene.ts). */
async function standIn(lab: Lab, at: [number, number], facing: number, view: ViewMode): Promise<void> {
  if (viewMode() !== view) await viewBy(lab, view);
  G.player.walkTo = null;
  const z = at[1] + roomAt('records');
  G.player.place(new Vec3(at[0], groundHeight(at[0], z), z), facing);
  // (the camera turned with him: the close views keep their own turn as he's placed)
  faceCamera(facing);
  await lab.step(SETTLE);
}

/** Whether `object` and all over it are shown. */
function shownAll(object: Node): boolean {
  for (let o: Node | null = object; o; o = o.parent) if (!o.visible) return false;
  return true;
}

/** Whether `object` is `group` or within it. */
function within(object: Node, group: Node | undefined): boolean {
  for (let o: Node | null = object; o; o = o.parent) if (o === group) return true;
  return false;
}

/** What a ray at the place meets first, of what's shown: its mount or stand, its trophy, or nothing near enough; and
 *  the name of what it met and how far along (m). */
function metAt(place: TrophyPlaceShown): { met: 'trophy' | 'mount' | 'nothing'; what: string } {
  const room = G.arena.shownGroup();
  room.updateMatrixWorld(true);
  const wall = place.kind === 'wall';
  const from = wall
    ? place.at.clone().addScaledVector(place.out, WALL_RAY)
    : place.at.clone().add(new Vec3(0, STAND_RAY, 0));
  const way = wall ? place.out.clone().negate() : new Vec3(0, -1, 0);
  const ray = new Raycaster(from, way, 0, wall ? WALL_REACH : STAND_REACH);
  const hit = ray.intersectObject(room, true).find((h) => shownAll(h.object));
  if (!hit) return { met: 'nothing', what: 'nothing' };
  const what = `${hit.object.name || hit.object.parent?.name || 'a part'} at ${hit.distance.toFixed(2)} m`;
  return { met: within(hit.object, place.trophy) ? 'trophy' : 'mount', what };
}

/** Each place against the bosses beaten (`beaten`): what's wrong, and a line a place. */
function placesRead(places: TrophyPlaceShown[], beaten: boolean): { lines: string[]; problems: string[] } {
  const lines: string[] = [];
  const problems: string[] = [];
  for (const place of places) {
    const { met, what } = metAt(place);
    const off = place.trophy ? place.trophy.getWorldPosition(new Vec3()).distanceTo(place.at) : 0;
    lines.push(`${place.place} (${place.kind}): ${place.boss ?? 'no boss yet'}, ${place.shown ? 'shown' : 'hidden'}, `
      + `a ray meets its ${met} (${what})${place.trophy ? `, ${(off * 100).toFixed(1)} cm off its place` : ''}`);
    const want = beaten && place.boss ? 'trophy' : 'mount';
    if (met !== want) problems.push(`${place.place}: a ray meets ${met}, not its ${want}`);
    if (place.boss && place.shown !== beaten) {
      const why = place.shown ? 'shown though unbeaten' : 'hidden though beaten';
      problems.push(`${place.place}: ${place.boss}'s trophy ${why}`);
    }
    if (off > ON_PLACE) {
      problems.push(`${place.place}: ${place.boss}'s trophy stands ${(off * 100).toFixed(1)} cm off its place`);
    }
  }
  return { lines, problems };
}

/** how far apart along the room a wall shield and its partner across may stand, and how square across each must
 *  face (m; the cosine of the most its way out may lean off straight across) */
const PAIR_OFF = 0.01;
const ACROSS = 0.999;

/** The wall shields as two facing two (Kenneth's pick for the one room): each `wall-<n>-left` place straight across
 *  the room from its `wall-<n>-right`, at the same depth, each facing the other; the depths read in the Hall's frame
 *  (m from its middle toward the back). */
function pairsRead(places: TrophyPlaceShown[]): { lines: string[]; problems: string[] } {
  const lines: string[] = [];
  const problems: string[] = [];
  const back = roomAt('records');
  for (const left of places.filter((p) => p.kind === 'wall' && p.place.endsWith('-left'))) {
    const name = left.place.replace(/-left$/, '-right');
    const right = places.find((p) => p.place === name);
    if (!right) {
      problems.push(`${left.place}: no ${name} across from it`);
      continue;
    }
    const off = Math.abs(left.at.z - right.at.z);
    const facing = -left.out.dot(right.out);
    lines.push(
      `${left.place} and ${name}: ${(back - left.at.z).toFixed(2)} and ${(back - right.at.z).toFixed(2)} m ` +
        `toward the back, ${(off * 100).toFixed(1)} cm apart along the room, facing each other ${facing.toFixed(3)}`
    );
    if (off > PAIR_OFF)
      problems.push(`${left.place} and ${name} aren't straight across: ${(off * 100).toFixed(1)} cm apart`);
    if (facing < ACROSS) problems.push(`${left.place} and ${name} don't face each other (${facing.toFixed(3)})`);
  }
  return { lines, problems };
}

/** The places with the first wall shield's read `PAIR_CANARY` along the room: the pairs' canary. */
function alongOffPartner(places: TrophyPlaceShown[]): TrophyPlaceShown[] {
  const first = places.find((p) => p.kind === 'wall')!;
  const moved = { ...first, at: first.at.clone().add(new Vec3(0, 0, PAIR_CANARY)) };
  return places.map((p) => (p === first ? moved : p));
}

/** The Hall's back half from straight above, every wall shield in it: where each pair hangs across from the other. */
function shieldsPlan(lab: Lab, places: TrophyPlaceShown[]): Pictured {
  const shields = places.filter((p) => p.kind === 'wall');
  const middle = shields.reduce((sum, p) => sum.add(p.at), new Vec3()).multiplyScalar(1 / shields.length);
  middle.y = 0;
  return lab.picture('trophies-shields-plan', ['plan'], ['the wall shields, two facing two'], {
    at: middle,
    distance: 22,
  });
}

/** A frame's draws and triangles. */
interface Counts { draws: number; triangles: number }

/** The room pictured as he stands before the shields and at the cabinet, over the shoulder and from above. */
async function roomPictures(lab: Lab, moments: Pictured[], state: string): Promise<Counts> {
  let counted: Counts = { draws: 0, triangles: 0 };
  for (const view of ['third', 'top'] as const) {
    for (const [what, stand] of Object.entries(STANDS)) {
      await standIn(lab, stand.at, stand.facing, view);
      if (what === 'wall' && view === 'third') {
        const frame = countedFrame(lab);
        counted = { draws: frame.draws, triangles: frame.triangles };
      }
      moments.push(await lab.screen(`trophies-${what}-${view}-${state}`));
    }
  }
  return counted;
}

/** Each place close up, from its front and three-quarters. */
function closeUps(lab: Lab, places: TrophyPlaceShown[], moments: Pictured[], state: string): void {
  for (const place of places) {
    if (!place.boss && state === 'beaten') continue;
    const facing = Math.atan2(place.out.x, place.out.z);
    const at = place.kind === 'cabinet'
      ? place.at.clone().add(new Vec3(0, 0.17, 0))
      : place.at.clone().addScaledVector(place.out, 0.17);
    for (const [turn, label] of [[0, 'front'], [THREE_QUARTERS, 'three-quarters']] as const) {
      G.player.facing = facing + turn;
      const notes = [`${place.place}: ${place.boss ?? 'no boss yet'}, ${state}`];
      const shot = { at, distance: CLOSE[place.kind] };
      moments.push(lab.picture(`${place.place}-${label}-${state}`, ['front'], notes, shot));
    }
  }
}

/** Follow a boss kill to the saved profile and its visible trophy, without seeding a kill record. */
async function earnedTrophy(lab: Lab, canary: boolean): Promise<Report> {
  const boss = 'colossus';
  await lab.setup();
  if (!G.run || G.run.training || G.arena.place !== 'crypt') {
    throw new Error('lab: the trophy check needs a real Crypt run');
  }
  if (Object.keys(chronicleOf(G.profile).bosses).length) {
    throw new Error('lab: the trophy check needs a fresh chronicle');
  }
  await readyBoss('crypt', 5);
  const foe = lab.spawnFoe(boss, lab.player.pos.clone().add(new Vec3(-8, 0, 0)), { wave: 5 });
  await lab.until(() => !foe.invulnerable, 180, 'the Colossus never became targetable');
  const hero = lab.player;
  const head = foe.model.joints?.head;
  if (!head) throw new Error('lab: the Colossus has no head to compare with the trophy');
  hero.facing = foe.facing;
  const reference = lab.picture('colossus-in-the-crypt', ['front'], [], {
    at: head.getWorldPosition(new Vec3()),
    distance: 7.8,
  });
  hitEnemy(foe, 1e9, { by: hero, skill: hero.cls.skills[0], unnumbered: true });
  if (foe.alive || !foe.boss) throw new Error('lab: the lethal hit did not kill the Colossus');
  const counted = chronicleOf(G.profile).bosses[boss] ?? 0;
  await toVillage(lab);
  const saved = loadProfile(G.profile.classId);
  const bosses = chronicleOf(saved).bosses;
  const kept = bosses[boss] ?? 0;
  const problems: string[] = [];
  if (counted !== 1 || kept !== 1 || Object.keys(bosses).length !== 1) {
    problems.push('one Colossus kill did not produce exactly one saved Colossus record');
  }

  if (canary) delete bosses[boss];
  G.profile = saved;
  lab.drawing = true;
  enterRoom('records');
  await lab.until(() => G.arena.room === 'records', DOOR_FRAMES, 'the house of records never opened');
  await lab.step(SETTLE);
  const places = builtRoom('records').trophyPlaces?.();
  const place = places?.find((candidate) => candidate.boss === boss);
  if (!places || !place) throw new Error('lab: the records hall has no Colossus trophy place');
  const met = metAt(place).met;
  const otherTrophies = places.filter((candidate) => candidate !== place && metAt(candidate).met === 'trophy').length;
  if (otherTrophies) problems.push(`${otherTrophies} unearned trophies were shown`);
  const missing = met !== 'trophy';
  if (canary ? !missing || met !== 'mount' : missing) {
    problems.push(canary ? 'the missing earned record did not leave the mount empty' : 'the earned trophy was missing');
  }
  const lines = [
    `Colossus: one lethal hit, ${counted} kill counted, ${kept} kill loaded from the saved profile`,
    `the hall ray meets the ${met}, ${otherTrophies} other trophies shown`,
  ];
  if (canary && met === 'mount') lines.push('canary: caught the mount left empty by the missing record');
  hero.facing = Math.atan2(place.out.x, place.out.z);
  const mount = lab.picture('colossus-in-the-hall', ['front'], [], {
    at: place.at.clone().addScaledVector(place.out, 0.19),
    distance: CLOSE.wall,
  });
  return { text: lines.join('\n'), problems, moments: [reference, mount] };
}

/** Reloaded with no kills. Check the actual arrival before moving the camera or rewriting the boards. */
async function previewHall(lab: Lab, canary: boolean): Promise<Report> {
  lab.drawing = true;
  await lab.until(() => G.arena.room === 'records', DOOR_FRAMES, 'the trophy preview never entered the hall');
  await lab.step(SETTLE);
  const read = () => builtRoom('records').trophyPlaces!();
  const problems: string[] = [], moments = [await lab.screen('preview-arrival')];
  for (const boss of Object.keys(TROPHIES)) {
    if (!read().some(p => p.boss === boss && p.shown && p.label)) problems.push(`missing ${boss} on arrival`);
  }
  writeRecords();
  await standIn(lab, STANDS.wall.at, STANDS.wall.facing, 'third');
  if (canary) hidePlaque(read());
  const places = placesRead(read(), true), plates = plaquesRead(read(), true);
  problems.push(...places.problems, ...plates.problems);
  moments.push(await lab.screen('preview-walls'));
  await standIn(lab, STANDS.cabinet.at, STANDS.cabinet.facing, 'first');
  moments.push(await lab.screen('preview-cabinet'));
  for (const p of [G.profile, loadProfile(G.profile.classId)]) {
    if (Object.values(p.records.chronicle?.bosses ?? {}).some(n => n > 0))
      problems.push('sample defeats entered the profile');
  }
  return { text: [...places.lines, ...plates.lines].join('\n'), problems, moments };
}

/** `lab trophies`. */
export async function trophies(lab: Lab, options: TrophiesOptions): Promise<Report> {
  if (options.preview) return previewHall(lab, options.canary);
  if (options.earned) return earnedTrophy(lab, options.canary);
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  await toVillage(lab);
  lab.drawing = true;
  const chronicle = chronicleOf(G.profile);
  chronicle.bosses = {};
  const made = PIPELINES.made;
  enterRoom('records');
  await lab.until(() => G.arena.room === 'records', DOOR_FRAMES, 'the house of records never opened');
  writeRecords();
  await lab.step(SETTLE);
  const room = builtRoom('records');
  const read = (): TrophyPlaceShown[] | undefined => room.trophyPlaces?.();
  // (no boss beaten: an empty shield or stand at every place)
  if (read()) {
    for (const boss of bossesOfMain()) {
      const def = TROPHIES[boss];
      const placed = read()!.find((p) => p.boss === boss);
      const own = OWN_MODELS.includes(boss);
      const trophy = def ? `${def.kind} trophy "${def.name}" at ${placed?.place ?? 'no place'}` : 'no trophy';
      lines.push(`${boss}: ${trophy}, ${own ? 'a model of its own' : 'the plain one'}`);
      if (!def || !placed) problems.push(`${boss} has no trophy or no place`);
      if (!own) problems.push(`${boss}'s trophy has no model of its own (src/world/trophies/${boss}.ts)`);
    }
    if (options.canary) read()!.find((p) => p.boss === 'thornheart')!.trophy!.visible = true;
    const none = placesRead(read()!, false);
    lines.push('none beaten:', ...none.lines);
    problems.push(...none.problems);
    const unlabelled = plaquesRead(read()!, false);
    lines.push(...unlabelled.lines);
    problems.push(...unlabelled.problems);
  } else lines.push('no trophy places in this tree (main before the cabinet): the room counted and pictured alone');
  const unbeaten = await roomPictures(lab, moments, 'unbeaten');
  // (the cabinet's corner from straight above, where everything stands, and the cabinet whole from before it)
  const shelf = read()?.find((p) => p.kind === 'cabinet');
  if (shelf) {
    moments.push(lab.picture('trophies-cabinet-plan', ['plan'], [], { at: shelf.at, distance: 6 }));
    G.player.facing = Math.atan2(shelf.out.x, shelf.out.z);
    const middle = shelf.at.clone().addScaledVector(shelf.out, -0.1);
    const across = new Vec3(0, 1, 0).cross(shelf.out).normalize();
    middle.addScaledVector(across, 0.31).add(new Vec3(0, 0.25, 0));
    moments.push(lab.picture('trophies-cabinet-whole', ['front'], [], { at: middle, distance: 4.2 }));
  }
  if (read()) closeUps(lab, read()!, moments, 'unbeaten');
  // (every boss beaten)
  chronicle.bosses = Object.fromEntries(Object.keys(TROPHIES).map((boss, i) => [boss, i + 1]));
  writeRecords();
  // (read from before the shields, every wall of theirs shown: a wall cut away for the last close-up hides its own)
  await standIn(lab, STANDS.wall.at, STANDS.wall.facing, 'third');
  if (read()) {
    if (options.canary) read()!.find((p) => p.boss === 'twinslab')!.trophy!.position.x += PLANT_OFF;
    const all = placesRead(read()!, true);
    lines.push('all beaten:', ...all.lines);
    problems.push(...all.problems);
    const pairs = pairsRead(options.canary ? alongOffPartner(read()!) : read()!);
    lines.push(...pairs.lines);
    problems.push(...pairs.problems);
    moments.push(shieldsPlan(lab, read()!));
    if (options.canary) hidePlaque(read()!);
    const labelled = plaquesRead(read()!, true);
    lines.push(...labelled.lines);
    problems.push(...labelled.problems);
  }
  const beaten = await roomPictures(lab, moments, 'beaten');
  // Clear the camera path to the middle shelf. The Ranger's bow can cover one of the Twins.
  await standIn(lab, [0, 0.55], Math.PI, 'top');
  // Look down from the stool at the writing desk under the board of feats, beside the cabinet.
  const desk = new Vec3(3.95, 0.74, roomAt('records'));
  moments.push(lab.picture('records-desk', ['leftHigh'], [], { at: desk, distance: 1.48 }));
  G.player.facing = Math.PI / 2 - 0.57;
  const drawers = desk.clone().add(new Vec3(0, -0.17, 0));
  moments.push(lab.picture('records-desk-front', ['above'], [], { at: drawers, distance: 4.25 }));
  if (read()) {
    closeUps(lab, read()!, moments, 'beaten');
    plaquePictures(lab, read()!, moments);
    // (what moves on the live trophies: the Stag's flames and what they shed, the Rootmother's beat)
    const lives = await livesRead(lab, read()!, moments, options.canary);
    lines.push(...lives.lines);
    problems.push(...lives.problems);
    // (every trophy's card text against its own foe)
    const texts = cardTextsRead(options.canary);
    lines.push(...texts.lines);
    problems.push(...texts.problems);
    // (a trophy on the wall and one in the cabinet pointed at from above, and tapped: each one's card)
    for (const kind of ['wall', 'cabinet'] as const) {
      const stand = STANDS[kind];
      const standThere = () => standIn(lab, stand.at, stand.facing, 'top');
      const cards = await cardsRead(lab, kind, standThere, moments, options.canary);
      lines.push(...cards.lines);
      problems.push(...cards.problems);
    }
    // (Hollis's circlet with the hunt done, pointed at from above: its card as a trophy's)
    const circletStand = () => standIn(lab, STANDS.cabinet.at, STANDS.cabinet.facing, 'top');
    const circlet = await circletCardRead(lab, circletStand, moments, options.canary);
    lines.push(...circlet.lines);
    problems.push(...circlet.problems);
    // (the medallion Hollis gave on its easel, a stone lit for each challenge cleared)
    const medallion = await medallionLit(lab, circletStand, moments, options.canary);
    lines.push(...medallion.lines);
    problems.push(...medallion.problems);
  }
  const pipelines = PIPELINES.made - made;
  lines.push(`the room from the back wall, over the shoulder: ${unbeaten.draws} draws and ${unbeaten.triangles} `
    + `triangles none beaten, ${beaten.draws} and ${beaten.triangles} all beaten`);
  lines.push(`pipelines made from going in to the end: ${pipelines}`);
  if (pipelines) problems.push(`${pipelines} pipelines made in the house of records`);
  if (!options.canary) return { text: lines.join('\n'), problems, moments };
  const shown = problems.some((p) => p.includes('shown though unbeaten'));
  const moved = problems.some((p) => p.includes('off its place'));
  const unlabelled = problems.some((p) => p.includes('beaten with no label'));
  const misnamed = (how: string) => problems.some((p) => p.startsWith(`${how} on `) && p.includes("doesn't name"));
  const found = (seen: boolean) => (seen ? 'found' : 'unseen');
  const still = problems.some(p => p.includes('life never ran'));
  const unpaired = problems.some(p => p.includes("aren't straight across"));
  const texted = problems.some(p => p.startsWith('card text wrong'));
  const unlit = problems.some(p => p.startsWith('medallion: 0 stones lit'));
  const caught =
    unlit && texted && shown && moved && unlabelled && misnamed('hover') && misnamed('tap') && still && unpaired;
  lines.push(
    `canary: ${caught ? 'caught' : 'missed'} (a trophy shown unbeaten: ${found(shown)}; ` +
      `a card whose words are another foe's: ${found(texted)}; one set ${PLANT_OFF * 100} cm off its place: ` +
      `${found(moved)}; a beaten trophy with no label: ` +
      `${found(unlabelled)}; a card naming another boss on hover: ${found(misnamed('hover'))}, on tap: ` +
      `${found(misnamed('tap'))}; the live trophies held still: ${found(still)}; the medallion's rim put out: ` +
      `${found(unlit)}; a shield ` +
      `${PAIR_CANARY * 100} cm along the room from its partner: ${found(unpaired)})`
  );
  return { text: lines.join('\n'), problems: caught ? [] : ['canary: a planted fault went unseen'], moments };
}
