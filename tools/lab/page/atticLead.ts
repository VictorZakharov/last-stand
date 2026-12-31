// `lab attic --parts lead`: Odo's quest taken up in his shop and followed to the attic, as a player does it: the talk
// answered, out of his door, after him across the square into the Hall, his word at the ladder, and up it under him.
// Read every frame: that he never moves faster than a man runs (`LEAPS`, a teleport), that he waits for a hero who
// stops half way (`stop`), that nobody's on the ladder closer than a body to the other (`APART`), and that both are in
// the attic at the end. Its canary puts him down two metres on, on the way: it must be caught.
import { G } from '../../../src/state';
import { outsideOf } from '../../../src/data/houses';
import { acceptAttic, ATTIC, atticStep } from '../../../src/game/atticQuest';
import { odoMade } from './attic';
import { HALL_LADDER } from '../../../src/data/ladders';
import { HALL, TERRACE } from '../../../src/data/village';
import { ATTIC_WAVE } from '../../../src/data/quests/attic';
import { climbedTo, climbing } from '../../../src/game/ladderClimb';
import { LEAD, ladderFree, odoLeg, odoOut } from '../../../src/game/odoLead';
import type { ViewMode } from '../../../src/core/renderer';
import { HOLD_TO_USE, villageObject } from '../../../src/game/village';
import { lookingAt, viewAs } from './houses';
import { leaveRoom } from '../../../src/game/rooms';
import type { Lab, Pictured, Report } from './lab';
import { Vec3 } from './sceneApi.ts';
import { toVillage } from './village';

/** the furthest he may go in a frame (m: 2.6 m/s at 60 a second and a little), the furthest a walk may take (frames),
 *  how far apart along the ladder the two keep (m), and how long the hero stops on the way to see him wait (frames) */
const LEAPS = 0.05, WALK_FRAMES = 4200, APART = 1.7, STOPS = 420;

/** What this part of `lab attic` is asked. */
export interface LeadOptions { view: ViewMode; every: number; canary: boolean }

/** The quest from its yes to the two of them in the attic. */
export async function atticLead(lab: Lab, { view, every, canary }: LeadOptions): Promise<Report> {
  const moments: Pictured[] = [], problems: string[] = [], lines: string[] = [];
  // (up in the attic yet from the view before: the village's Odo stood still outside for him)
  if (G.arena.room) leaveRoom(true, true);
  await toVillage(lab);
  if (G.arena.room) throw new Error(`lab attic: the walk would begin in ${G.arena.room}`);
  const { profile, player } = G;
  profile.questAttic = ATTIC.none;
  profile.records.bestWave = Math.max(profile.records.bestWave, ATTIC_WAVE);
  const out = outsideOf('merchant');
  await lookingAt(lab, [out.x, out.z], out.facing);
  await viewAs(lab, view);
  acceptAttic();
  if (atticStep() !== ATTIC.led) problems.push('the quest was never taken up');
  await odoMade(lab);
  const odo = odoOut()!, was = odo.root.position.clone(), now = new Vec3();
  let leap = 0, frame = 0, waited = false, stopped = 0, apart = Infinity;
  const read = async (keys: () => { keys?: string[] } = () => ({})): Promise<void> => {
    await lab.step(1, keys);
    if (canary && frame === 200) odo.root.position.x += 2;
    now.copy(odo.root.position);
    leap = Math.max(leap, Math.hypot(now.x - was.x, now.z - was.z));
    was.copy(now);
    if (frame % every === 0) moments.push(await lab.screenNow(`lead ${view}, frame ${frame}: he ${odoLeg()}`));
    frame++;
  };
  // (after him, a few steps behind; stopped a while half way, to see him wait)
  while (odoLeg() === 'way' && frame < WALK_FRAMES) {
    const p = odo.root.position, gap = Math.hypot(p.x - player.pos.x, p.z - player.pos.z);
    const stops = frame > 660 && stopped < STOPS;
    if (stops) stopped++;
    if (odo.waits) waited = true;
    if (stops) player.walkTo = null;
    // (in at the door up the carpet: straight at Odo beside it, he caught on its frame)
    else if (odo.arrived) player.walkTo = new Vec3(TERRACE.x, 0, HALL.inFront - 1.3);
    else if (gap > 2.6 && (!player.walkTo || frame % 20 === 0)) player.walkTo = new Vec3(p.x, 0, p.z);
    else if (gap <= 2) player.walkTo = null;
    await read();
  }
  lines.push(`the walk: ${(frame / 60).toFixed(1)} s, ${(leap * 100).toFixed(1)} cm a frame at most`);
  if (odoLeg() === 'way') problems.push('he never came to the ladder');
  if (!waited) problems.push('he did not wait for a hero who stopped');
  const { stand } = villageObject('atticLadder')!;
  player.walkTo = new Vec3(stand[0], 0, stand[1]);
  while (!ladderFree() && frame < WALK_FRAMES) await read();
  // (a walk stops a few cm short of its spot, and may stay wanted there)
  const off = (): number => Math.hypot(player.pos.x - stand[0], player.pos.z - stand[1]);
  // (sent again while he's short of it: held to hear Odo out, he forgets where he was going)
  while (off() > 0.3 && frame < WALK_FRAMES) {
    if (frame % 20 === 0) player.walkTo = new Vec3(stand[0], 0, stand[1]);
    await read();
  }
  // (Odo in the hall's own floor, clear of its front wall: he once said his piece half inside it)
  if (HALL_LADDER.z + LEAD.foot[1] > HALL.inFront - 0.4) problems.push('he stands in the front wall at the ladder');
  for (let k = 0; k < HOLD_TO_USE * 60 + 4; k++) await read(() => ({ keys: ['e'] }));
  for (let k = 0; k < 60 && !climbing(); k++) await read();
  if (!climbing()) {
    const at = `${player.pos.x.toFixed(2)}, ${player.pos.z.toFixed(2)}, ${off().toFixed(2)} m off its stand`;
    problems.push(`the ladder was never taken: the hero at ${at}, held: ${player.seized}, Odo ${odoLeg()}`);
    return { text: lines.join('\n'), problems, moments };
  }
  // (the frames he's seen off the ladder in the hall with the hero on it: he went up first)
  let below = 0;
  while (climbing() && frame < WALK_FRAMES * 2) {
    const his = odo.climbedTo, mine = climbedTo();
    if (his !== null && mine !== null) apart = Math.min(apart, his - mine);
    // (the frame the attic takes the hall's place moves them both)
    const room: string | null = G.arena.room, before = leap;
    await read();
    if (G.arena.room !== room) leap = before;
    if (!G.arena.room && odo.root.visible && !odo.onLadder) below++;
  }
  const between = Number.isFinite(apart) ? `${apart.toFixed(2)} m between them at least` : 'he was up before the hero';
  lines.push(`the climb: ${between}`);
  if (below) problems.push(`he stood in the hall for ${below} frames of the hero's climb after him`);
  if (apart < APART) problems.push(`the hero climbed to ${apart.toFixed(2)} m under him`);
  if (leap > LEAPS && !canary) problems.push(`he moved ${(leap * 100).toFixed(0)} cm in a frame`);
  if (canary && leap <= LEAPS) problems.push('canary: the leap went unseen');
  if (G.arena.room !== 'attic') problems.push(`the hero ended in ${G.arena.room ?? 'the village'}`);
  if (atticStep() !== ATTIC.up) problems.push(`the quest stands at ${atticStep()}`);
  for (let k = 0; k < 200; k++) await read();
  const { x, z } = odo.root.position;
  const odoIn = odo.root.visible && Math.hypot(x - player.pos.x, z - player.pos.z) < 4;
  if (!odoIn) problems.push('he is not in the attic with the hero');
  return { text: lines.join('\n'), problems, moments };
}
