// `lab tavernloft`: the Ember & Oak's upper floor as a player meets it (src/world/tavernLoft.ts; from Victor's review
// of #1692: "I think we need a full second floor here"). Walked: from the door up the stair to the corridor, along it,
// into each of the lodgers' five rooms and between two of them, back down to the bar, and under it; walked at a
// partition, the stair's rail and off the stair's side (stopped short, never through). Pictured: the hall from the
// door and the bar, the stair, the corridor, every room, and both floors from above. `--canary` lays the upper floor
// flat on the room's, which the walks must find.
import { Mesh, Vec3 } from './sceneApi.ts';
import type { SeeThrough } from '../../../src/core/seeThrough';
import { HOUSES } from '../../../src/data/houses';
import { partitionName, TAVERN_LEAF, TAVERN_LOFT_NAME, TAVERN_TOPS } from '../../../src/world/tavernLoft';
import { TAVERN_CABINET } from '../../../src/world/tavernLodgings';
import { DOORWAY } from '../../../src/world/tavernDoors';
import type { Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import { enterRoom } from '../../../src/game/rooms';
import * as tavern from '../../../src/data/tavern';
import { TAVERN_LOFT } from '../../../src/data/houses/tavern';
import { onStorey, reliefNow, setAloft, standsAloft } from '../../../src/world/ground';
import { lookingAt, stand, viewAs } from './houses';
import { shot } from './decorShots';
import { toVillage } from './village';
import { builtRoom } from './roomFrame';
import { bedsRoundDoors } from './bedsRoundDoors';
import { doorsUsed, filmDoor } from './tavernDoorsUsed';
import { offersUp } from './tavernOffers';
import { labelsApart, seatsUp } from './tavernSeats';
import { countedFrame } from './villageHallCull';

const { top, stair, rooms } = TAVERN_LOFT, MID = (stair.x1 - 5.4) / 2;
/** how near a walk must end to where it's sent, and to its floor (m); the frames it's given */
const NEAR = 0.5, ON_FLOOR = 0.12, FRAMES = 900;

interface Walk {
  name: string;
  from: readonly [number, number];
  up?: boolean;
  to: readonly [number, number];
  floor: number;
  straight?: boolean;
  through?: boolean
}
/** how far along the last room he's sent (m): clear of its desk's stool, which stands just past its door */
const LAST_IN = 3.15;
/** the long table's edge by the stair (m); as it first stood, on an A/B's older side, whose data doesn't name it */
const FIRST_TABLE_EDGE = -3.08;
const TABLE_EDGE = tavern.LONG_TABLE ? tavern.LONG_TABLE.x - tavern.LONG_TABLE.hx : FIRST_TABLE_EDGE;
/** the way between the long table and the stair, along it (m) */
const GAP = (stair.x1 + TABLE_EDGE) / 2;
const DEPTH = HOUSES.tavern.half[1];
/** each lodger's room walked into from the corridor: past its door, off its bed */
const INTO: readonly Walk[] = rooms.map((room, k) => {
  const back = room.side === 'back';
  // (the last one's is past the stool at its desk)
  const inside: [number, number] = [k === 4 ? LAST_IN : room.door, back ? -1.9 : 2.3];
  return { name: `into room ${k + 1}`, from: [-1.9, 0.3], up: true, to: inside, floor: top };
});
const WALKS: readonly Walk[] = [
  { name: 'from the door up the stair to the corridor', from: [0, DEPTH - 1.4], to: [-3.2, 0.3], floor: top },
  { name: 'along the corridor to its east window', from: [-3.2, 0.3], up: true, to: [4.1, 0.3], floor: top },
  ...INTO,
  ...INTO.map((walk): Walk => ({ ...walk, name: walk.name.replace('into', 'out of'), from: walk.to, to: walk.from })),
  { name: 'out of the last room to the first', from: [LAST_IN, 2.3], up: true, to: [-1.0, -1.9], floor: top },
  { name: 'from the corridor down to the bar', from: [-1.9, 0.3], up: true, to: [2.1, 1.4], floor: 0 },
  { name: 'round the supper table to the stair', from: [-0.9, 0.6], to: [MID, stair.foot + 0.45], floor: 0 },
  { name: 'under the upper floor to the back window', from: [-0.7, 0.4], to: [-1.75, 1.2 - DEPTH], floor: 0 },
  // (between the long table and the stair, from Kenneth: "having trouble sometimes going through here")
  { name: 'past the long table to the back', from: [GAP, 3.3], to: [GAP, -0.3], floor: 0 },
  { name: 'past the long table to the door', from: [GAP, -0.3], to: [GAP, 3.3], floor: 0 },
  { name: 'straight past the long table to the back', from: [GAP, 3.2], to: [GAP, -0.3], floor: 0,
    straight: true, through: true },
  { name: 'straight past the long table to the door', from: [GAP, -0.3], to: [GAP, 3.2], floor: 0,
    straight: true, through: true },
  { name: 'at the back partition', from: [-3.0, 0.2], up: true, to: [-3.0, -2.2], floor: top, straight: true },
  { name: "at the stair's rail", from: [-3.4, stair.head + 0.3], up: true,
    to: [-4.8, stair.head + 0.3], floor: top, straight: true },
  { name: 'off the stair', from: [MID, 1.4], up: true, to: [-2.4, 1.4], floor: -1, straight: true },
];

/** what `--parts` may name */
export type LoftPart = 'walks' | 'beds' | 'doors' | 'offers' | 'seats' | 'labels' | 'clearance' | 'rooms' | 'pictures';

/** Look across the upstairs doors and the large wardrobe with the player's own camera. */
async function bedrooms(lab: Lab, lines: string[], problems: string[], moments: Pictured[]): Promise<void> {
  const room = builtRoom('tavern').group;
  const ceiling = HOUSES.tavern.high - top;
  lines.push(`hall to deck ${top} m, bedrooms ${ceiling.toFixed(2)} m, doors ${DOORWAY.high} m`);
  if (top < 3 || ceiling < 3.3) problems.push('tavernloft: low ceiling');
  for (const [view, name, at, facing] of [
    ['third', 'wardrobe', [-0.58, -2.02], -Math.PI / 2],
    ['third', 'reverse', [1.9, -2.9], Math.PI / 2],
    ['third', 'open door', [-0.15, 1.75], Math.PI / 2],
    ['third', 'bedside', [-2.6, 3.22], 0],
    ['first', 'fifth doorway', [2.5, 0.18], 0],
    ['first', 'corridor', [-3.2, 0.3], Math.PI / 2],
  ] as const) {
    await viewAs(lab, view);
    setAloft(true);
    await lookingAt(lab, at, facing);
    await lab.step(36);
    const eye = room.worldToLocal(G.camera.position.clone());
    lines.push(`${name} eye: ${[eye.x, eye.y - top, eye.z].map(v => v.toFixed(2)).join(', ')}`);
    if (!standsAloft()) problems.push(`tavernloft: downstairs at ${name}`);
    if (view === 'first' && DOORWAY.high - (eye.y - top) < 0.55) {
      problems.push(`tavernloft: low lintel at ${name}`);
    }
    const check = (id: string, clear: boolean): void => {
      let count = 0;
      room.getObjectByName(id)?.traverse(node => {
        if (!(node instanceof Mesh)) return;
        for (const mat of [node.material].flat()) {
          const fade = (mat as { seeThrough?: SeeThrough }).seeThrough?.whole.value;
          if (fade !== undefined && (clear ? fade > 0.98 : fade === 0)) count++;
        }
      });
      if (!count) problems.push(`tavernloft: ${id} didn't ${clear ? 'clear' : 'return'} at ${name}`);
    };
    if (name === 'wardrobe' || name === 'reverse') check(TAVERN_CABINET, true);
    if (name === 'open door') check(`${TAVERN_LEAF} 4`, true);
    if (view === 'first') {
      check(TAVERN_CABINET, false);
      rooms.forEach((_, i) => check(`${TAVERN_LEAF} ${i + 1}`, false));
    }
    moments.push(await lab.screen(`tavernloft ${name}`));
  }
  await viewAs(lab, 'third');
}

/** Both turns and the real, merged room as the shoulder camera passes through its partitions. */
async function clearance(lab: Lab, lines: string[], problems: string[], moments: Pictured[]): Promise<void> {
  const landing = stair.head - TAVERN_LOFT.corridor.back;
  const entry = HOUSES.tavern.half[1] - stair.foot;
  lines.push(`stair turns: ${entry.toFixed(2)} m at the foot, ${landing.toFixed(2)} m at the head`);
  if (entry < 1.35 * 1.5 || landing < 1.5) problems.push('tavernloft: less than 50% more turning space');
  const room = builtRoom('tavern').group;
  await viewAs(lab, 'third');
  setAloft(true);
  for (const [name, at, facing, wall] of [
    ['beside the bed', [0, 2.4], Math.PI / 2, 4],
    ['across the corridor', [-2.4, 0.3], Math.PI, 1],
  ] as const) {
    await lookingAt(lab, at, facing);
    await lab.step(36);
    const eye = room.worldToLocal(G.camera.position.clone());
    const crossed = wall === 4 ? eye.x < rooms[3].from : eye.z > TAVERN_LOFT.corridor.front;
    if (!crossed) problems.push(`tavernloft: camera did not cross the partition ${name}`);
    for (const half of [TAVERN_LOFT_NAME, TAVERN_TOPS]) {
      const group = room.getObjectByName(half)?.getObjectByName(partitionName(wall));
      let faded = 0;
      group?.traverse(part => {
        if (!(part instanceof Mesh)) return;
        for (const material of [part.material].flat()) {
          const value = (material as { seeThrough?: SeeThrough }).seeThrough?.whole.value;
          if (value && value >= 0.6) faded++;
        }
      });
      lines.push(`${name}, ${half}: ${faded} faded materials`);
      if (!faded) problems.push(`tavernloft: solid partition ${name} in ${half}`);
    }
    moments.push(await lab.screen(`tavernloft ${name}`));
  }
  await lookingAt(lab, [MID, stair.head + 0.5], Math.PI);
  moments.push(await lab.screen('tavernloft upper turn'));
  setAloft(false);
  await lookingAt(lab, [MID, stair.foot + 0.55], Math.PI);
  moments.push(await lab.screen('tavernloft lower turn'));
}

/** Walk both storeys, check seats and labels, and capture the requested views. */
export async function tavernLoft(lab: Lab,
  options: { canary: boolean; parts: LoftPart[]; film?: boolean; seat?: string }): Promise<Report> {
  await toVillage(lab);
  lab.drawing = true;
  enterRoom('tavern');
  await lab.until(() => G.arena.room === 'tavern', 600, 'tavernloft: the tavern never opened');
  await viewAs(lab, 'third');
  builtRoom('tavern').group.updateMatrixWorld(true);
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  const upper = reliefNow()?.upper;
  if (!upper) return { text: '', problems: ['tavernloft: the tavern has one floor'] };
  if (options.film) {
    const { filmLying } = await import('./tavernLieFilm');
    const { filmRoundDoors } = await import('./bedsRoundDoorsFilm');
    const alone = options.parts.length === 1 && options.parts[0];
    const film = alone === 'beds' ? filmRoundDoors : alone === 'doors' ? filmDoor : filmLying;
    const { moment, line, problems: missed } = await film(lab);
    return { text: line, problems: missed, moments: [moment] };
  }
  // (the doors' and the offers' canaries are their own)
  const own = options.parts.every((part) => part === 'doors' || part === 'offers');
  if (options.canary && own) {
    lab.drawing = false;
    for (const part of options.parts) {
      const caught = await (part === 'doors' ? doorsUsed : offersUp)(lab, options.seat, true);
      lines.push(`canary, ${part}: ${caught.problems.length ? 'caught' : 'missed'}`, ...caught.problems.slice(0, 3));
      if (!caught.problems.length) problems.push(`tavernloft: the canary of its ${part} was missed`);
    }
    lab.drawing = true;
    return { text: lines.join('\n'), problems };
  }
  if (options.canary) upper.heights.fill(0);
  /** sent to `w`'s end and there: walked on a moment more, nothing changes */
  const there = (w: Walk): boolean => Math.hypot(G.player.pos.x - w.to[0], G.player.pos.z - w.to[1]) < NEAR / 2;
  const at = (): Vec3 => new Vec3(G.player.pos.x, G.player.obj.position.y, G.player.pos.z);
  // The walks read position and collision only. Draw again for labels and pictures.
  lab.drawing = false;
  for (const w of options.parts.includes('walks') ? WALKS : []) {
    setAloft(!!w.up);
    await stand(lab, [...w.from], Math.atan2(w.to[0] - w.from[0], w.to[1] - w.from[1]));
    let off = 0;
    G.player.walkTo = new Vec3(w.to[0], Math.max(0, w.floor), w.to[1]);
    let f = 0;
    // Push against a barrier for the whole test. Release forward movement once through the aisle:
    // the enlarged landing no longer stops the hero at the old front wall.
    const blocked = w.straight && !w.through;
    for (; f < (w.straight ? 150 : FRAMES) && G.player.walkTo && (blocked || !there(w)); f++) {
      if (w.straight) {
        G.player.walkTo = null;
        const a = Math.atan2(w.to[0] - w.from[0], w.to[1] - w.from[1]);
        G.player.pos.x += Math.sin(a) * 0.03;
        G.player.pos.z += Math.cos(a) * 0.03;
      }
      await lab.step(1);
      if (w.straight) G.player.walkTo = new Vec3();
      const p = at();
      off = Math.max(off, Math.abs(p.y - onStorey(standsAloft(), () => G.arena.groundHeight(p.x, p.z))));
    }
    G.player.walkTo = null;
    await lab.step(10);
    const end = at(), far = Math.hypot(end.x - w.to[0], end.z - w.to[1]);
    lines.push(`${w.name}: ended ${end.x.toFixed(2)}, ${end.z.toFixed(2)}, ${end.y.toFixed(2)} m up`
      + ` after ${f} frames, ${off.toFixed(2)} m off his floor at most`);
    if (w.floor >= 0 && Math.abs(end.y - w.floor) > ON_FLOOR)
      problems.push(`tavernloft: ${w.name}: he ends ${end.y.toFixed(2)} m up`);
    if (blocked ? (w.floor < 0 ? end.x > stair.x1 : far < 1) : far > NEAR)
      problems.push(`tavernloft: ${w.name}: he ends ${far.toFixed(2)} m from where he's sent`);
  }
  lab.drawing = true;
  if (options.canary) {
    return { text: [...lines, `canary: ${problems.length ? 'caught' : 'missed'}`].join('\n'),
      problems: problems.length ? [] : ['tavernloft: the canary was missed'] };
  }
  const pictures = options.parts.includes('pictures');
  for (const [part, read] of [['labels', labelsApart], ['offers', offersUp], ['beds', bedsRoundDoors],
    ['seats', seatsUp], ['doors', doorsUsed]] as const) {
    if (!options.parts.includes(part)) continue;
    lab.drawing = part === 'labels';
    const found = await read(lab, options.seat);
    lab.drawing = true;
    lines.push(...found.lines);
    problems.push(...found.problems);
    moments.push(...found.moments);
  }
  if (options.parts.includes('clearance')) await clearance(lab, lines, problems, moments);
  if (options.parts.includes('rooms')) await bedrooms(lab, lines, problems, moments);
  if (!pictures) return { text: lines.join('\n'), problems, moments };
  setAloft(false);
  await stand(lab, [0.2, 2.9], Math.PI + 0.5);
  moments.push(await lab.screen('tavernloft from the door'));
  const full = countedFrame(lab);
  lines.push(`the hall from the door: ${full.draws} draws, ${full.triangles} triangles`);
  moments.push(shot(lab, 'tavernloft hall', [], {
    'from the door': { at: new Vec3(-1.6, 1.4, -1), from: new Vec3(0.55, 0.12, 1), distance: 5.2, fov: 75 },
    'from the bar': { at: new Vec3(-3, 1.4, 0), from: new Vec3(1, 0.08, 0.15), distance: 6, fov: 75 },
    stair: { at: new Vec3(-4.6, 1.3, 1.6), from: new Vec3(1, 0.12, 0.35), distance: 3, fov: 70 },
  }));
  // (up there, its lamps come up before it's pictured)
  setAloft(true);
  await stand(lab, [-3.2, 0.3], Math.PI / 2);
  await lab.step(60);
  moments.push(await lab.screen('tavernloft the corridor from the landing'));
  const above = countedFrame(lab);
  lines.push(`the corridor: ${above.draws} draws, ${above.triangles} triangles`);
  moments.push(shot(lab, 'tavernloft upstairs', [], {
    corridor: { at: new Vec3(0, top + 1.2, 0.3), from: new Vec3(-1, 0.1, 0.02), distance: 4.6, fov: 72 },
    'room 1': { at: new Vec3(-3.6, top + 0.8, -2.9), from: new Vec3(1, 0.35, 0.65), distance: 3.6, fov: 75 },
    'room 2': { at: new Vec3(3.4, top + 0.8, -3), from: new Vec3(-0.75, 0.35, 0.75), distance: 2.9, fov: 75 },
    'room 3': { at: new Vec3(-2.7, top + 0.8, 3.4), from: new Vec3(-0.35, 0.5, -1), distance: 1.9, fov: 80 },
    'room 4': { at: new Vec3(0.2, top + 0.8, 3.4), from: new Vec3(-0.6, 0.5, -1), distance: 2, fov: 80 },
    'room 5': { at: new Vec3(3.8, top + 0.8, 3.3), from: new Vec3(-0.8, 0.4, -0.7), distance: 2.4, fov: 78 },
  }));
  for (const [k, room] of rooms.entries()) {
    const back = room.side === 'back';
    await stand(lab, [room.door, back ? -1.5 : 2.1], back ? Math.PI : 0);
    moments.push(await lab.screen(`tavernloft in room ${k + 1}`));
  }
  await viewAs(lab, 'top');
  for (const [name, at] of [['the corridor', [0, 0.3]], ['room 1', [-2.4, -1.5]], ['room 5', [3.6, 2.2]]] as const) {
    await stand(lab, [...at], Math.PI);
    await lab.step(40);
    moments.push(await lab.screen(`tavernloft from above, ${name}`));
  }
  setAloft(false);
  for (const [name, at] of [['by the hearth', [-1.7, -0.2]], ['in the hall', [0.9, 1.9]]] as const) {
    await stand(lab, [...at], Math.PI);
    await lab.step(60);
    moments.push(await lab.screen(`tavernloft from above, ${name}`));
  }
  return { text: lines.join('\n'), problems, moments };
}
