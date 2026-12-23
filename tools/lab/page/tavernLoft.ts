// `lab tavernloft`: the Ember & Oak's upper floor as a player meets it (src/world/tavernLoft.ts; from Victor's review
// of #1692: "I think we need a full second floor here"). Walked: from the door up the stair to the corridor, along it,
// into each of the lodgers' five rooms and between two of them, back down to the bar, and under it; walked at a
// partition, the stair's rail and off the stair's side (stopped short, never through). Pictured: the hall from the
// door and the bar, the stair, the corridor, every room, and both floors from above. `--canary` lays the upper floor
// flat on the room's, which the walks must find.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Report } from './lab';
import { G } from '../../../src/state';
import { enterRoom } from '../../../src/game/rooms';
import { TAVERN_LOFT } from '../../../src/data/houses/tavern';
import { onStorey, reliefNow, setAloft, standsAloft } from '../../../src/world/ground';
import { stand, viewAs } from './houses';
import { shot } from './decorShots';
import { toVillage } from './village';
import { builtRoom } from './roomFrame';
import { countedFrame } from './villageHallCull';

const { top, stair, rooms } = TAVERN_LOFT, MID = (stair.x1 - 5.4) / 2;
/** how near a walk must end to where it's sent, and to its floor (m); the frames it's given */
const NEAR = 0.5, ON_FLOOR = 0.12, FRAMES = 900;

interface Walk { name: string; from: readonly [number, number]; up?: boolean; to: readonly [number, number]; floor: number; straight?: boolean }
/** each lodger's room walked into from the corridor: past its door, off its bed */
const INTO: readonly Walk[] = rooms.map((room, k) => {
  const back = room.side === 'back';
  const inside: [number, number] = [room.door, back ? -1.9 : 2.3];
  return { name: `into room ${k + 1}`, from: [-1.9, 0.3], up: true, to: inside, floor: top };
});
const WALKS: readonly Walk[] = [
  { name: 'from the door up the stair to the corridor', from: [0, 2.6], to: [-3.2, 0.3], floor: top },
  { name: 'along the corridor to its east window', from: [-3.2, 0.3], up: true, to: [4.1, 0.3], floor: top },
  ...INTO,
  ...INTO.map((walk): Walk => ({ ...walk, name: walk.name.replace('into', 'out of'), from: walk.to, to: walk.from })),
  { name: 'out of the last room to the first', from: [2.5, 2.3], up: true, to: [-1.0, -1.9], floor: top },
  { name: 'from the corridor down to the bar', from: [-1.9, 0.3], up: true, to: [2.1, 1.4], floor: 0 },
  { name: 'round the supper table to the stair', from: [-0.9, 0.6], to: [MID, stair.foot + 0.45], floor: 0 },
  { name: 'under the upper floor to the back window', from: [-0.7, 0.4], to: [-1.75, -2.8], floor: 0 },
  { name: 'at the back partition', from: [-3.0, 0.2], up: true, to: [-3.0, -2.2], floor: top, straight: true },
  { name: "at the stair's rail", from: [-3.4, 0.8], up: true, to: [-4.8, 0.8], floor: top, straight: true },
  { name: 'off the stair', from: [MID, 1.4], up: true, to: [-2.4, 1.4], floor: -1, straight: true },
];

export async function tavernLoft(lab: Lab, options: { canary: boolean; pictures: boolean }): Promise<Report> {
  await toVillage(lab);
  lab.drawing = true;
  enterRoom('tavern');
  await lab.until(() => G.arena.room === 'tavern', 600, 'tavernloft: the tavern never opened');
  await viewAs(lab, 'third');
  builtRoom('tavern').group.updateMatrixWorld(true);
  const lines: string[] = [], problems: string[] = [], moments: Pictured[] = [];
  const upper = reliefNow()?.upper;
  if (!upper) return { text: '', problems: ['tavernloft: the tavern has one floor'] };
  if (options.canary) upper.heights.fill(0);
  /** sent to `w`'s end and there: walked on a moment more, nothing changes */
  const there = (w: Walk): boolean => Math.hypot(G.player.pos.x - w.to[0], G.player.pos.z - w.to[1]) < NEAR / 2;
  const at = (): Vec3 => new Vec3(G.player.pos.x, G.player.obj.position.y, G.player.pos.z);
  for (const w of WALKS) {
    setAloft(!!w.up);
    await stand(lab, [...w.from], Math.atan2(w.to[0] - w.from[0], w.to[1] - w.from[1]));
    let off = 0;
    if (w.straight) lab.drawing = false;
    G.player.walkTo = new Vec3(w.to[0], Math.max(0, w.floor), w.to[1]);
    let f = 0;
    for (; f < (w.straight ? 150 : FRAMES) && G.player.walkTo && (w.straight || !there(w)); f++) {
      if (w.straight) { G.player.walkTo = null; const a = Math.atan2(w.to[0] - w.from[0], w.to[1] - w.from[1]); G.player.pos.x += Math.sin(a) * 0.03; G.player.pos.z += Math.cos(a) * 0.03; }
      await lab.step(1);
      if (w.straight) G.player.walkTo = new Vec3();
      const p = at();
      off = Math.max(off, Math.abs(p.y - onStorey(standsAloft(), () => G.arena.groundHeight(p.x, p.z))));
    }
    G.player.walkTo = null;
    lab.drawing = true;
    await lab.step(10);
    const end = at(), far = Math.hypot(end.x - w.to[0], end.z - w.to[1]);
    lines.push(`${w.name}: ended ${end.x.toFixed(2)}, ${end.z.toFixed(2)}, ${end.y.toFixed(2)} m up after ${f} frames, ${off.toFixed(2)} m off his floor at most`);
    if (w.floor >= 0 && Math.abs(end.y - w.floor) > ON_FLOOR) problems.push(`tavernloft: ${w.name}: he ends ${end.y.toFixed(2)} m up`);
    if (w.straight ? (w.floor < 0 ? end.x > stair.x1 : far < 1) : far > NEAR) problems.push(`tavernloft: ${w.name}: he ends ${far.toFixed(2)} m from where he's sent`);
  }
  if (options.canary) {
    return { text: [...lines, `canary: ${problems.length ? 'caught' : 'missed'}`].join('\n'), problems: problems.length ? [] : ['tavernloft: the canary was missed'] };
  }
  if (!options.pictures) return { text: lines.join('\n'), problems };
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
