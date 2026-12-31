// What `lab insights`'s runs share (#964): the hero stood and let settle, the library walked into, a study begun on a
// shelf's book, the closed book in his hand as he takes it, and where he stood when a walk stuck (his trail, his
// route, the room's floor).
import { boundsOf, Vec3 } from './sceneApi.ts';
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { outsideOf } from '../../../src/data/houses';
import { HERO_RADIUS } from '../../../src/data/balance';
import { askRead, beginStudy, leaveStudy, studyAction, studying, type Study } from '../../../src/game/study';
import { heroSpots } from '../../../src/game/studyBooks';
import { objectNear, villageObject } from '../../../src/game/village';
import { enterRoom } from '../../../src/game/rooms';
import { reaches, stands } from '../../../src/world/walkPath';
import { study } from '../../../src/world/studyBooks';
import { groundHeight } from '../../../src/world/ground';
import type { EnemyId } from '../../../src/data/enemies';

/** the frames a stand or a click settles for, and the most frames a book's walk and Hollis's beats up to its reading
 *  may take (the last book's read and put-back still under way as it's asked, his walk, his look along the shelf, his
 *  take, his turn and his look over the book: some 14 s of them; at 30 s a book's walk ran out in its take) */
export const SETTLE = 10;
/** Upper bound on the walk to a point of interest. */
export const WALK_MOST = 3000;
/** the foe studied */
export const FOE: EnemyId = 'imp';

/** Read asked for once he's at his book, as E there would (the study takes no book up by itself): called each
 *  frame of a walk to a book. */
export function readAtBook(): void {
  if (studyAction() === 'read') askRead();
}

/** The hero put at (x, z), facing `facing`, and let settle. */
export async function stand(lab: Lab, x: number, z: number, facing: number): Promise<void> {
  G.player.walkTo = null;
  G.player.place(new Vec3(x, groundHeight(x, z), z), facing);
  await lab.step(SETTLE);
}

/** The library walked into, the hero at the scroll shelf. */
export async function intoLibrary(lab: Lab, problems: string[]): Promise<void> {
  const out = outsideOf('library');
  await stand(lab, out.x, out.z, out.facing + Math.PI);
  enterRoom('library');
  await lab.until(() => G.arena.room === 'library', 900, 'the library never opened');
  const shelf = villageObject('studyShelf')!;
  await stand(lab, shelf.stand[0], shelf.stand[1], -Math.PI / 2);
  if (objectNear() !== shelf) problems.push(`at the scroll shelf the object near is ${objectNear()?.id ?? 'none'}`);
}

/** where he stood along the last walk to a book, from its start, said as a stuck walk is (`whereHe`) */
export const trail: string[] = [];

/** the route his walk heads along now (`Player.route`, its points in turn) */
export const routeSaid = (): string => (G.player as unknown as { route: [number, number][] }).route
  .map(([x, z]) => placeSaid(x, z)).join(' ');

/** a place on the floor as a line says it */
export const placeSaid = (x: number, z: number): string => `${x.toFixed(2)},${z.toFixed(2)}`;

/** Where he stands against where he's going, and the study's beat, for a line saying why he never got there. */
export function whereHe(to: Vec3): string {
  const at = G.player.pos;
  return `he stands at ${at.x.toFixed(2)}, ${at.z.toFixed(2)} for ${to.x.toFixed(2)}, ${to.z.toFixed(2)}, `
    + `${studying()?.phase ?? 'not studying'}, walking ${G.player.walkTo ? 'on' : 'nowhere'} by `
    + routeSaid() + ', beside him ' + G.arena.obstacles.filter((o) => Math.hypot(o.x - at.x, o.z - at.z) < 1.6)
      .map((o) => `(${o.x.toFixed(2)}, ${o.z.toFixed(2)} r ${o.r.toFixed(2)} h ${o.h.toFixed(2)})`).join(' ')
    + `, his walk from its start ${trail.join(' ')}`
    + ` map ${standMap()}`;
}

/** Where a body stands in the room, a character every 0.25 m from its west wall (`.` stands, `#` doesn't). */
function standMap(): string {
  const map: string[] = [];
  for (let z = -4.25; z <= 4.25; z += 0.25) {
    let row = '';
    for (let x = -5.75; x <= 5.75; x += 0.25) row += stands(x, z, HERO_RADIUS) ? '.' : '#';
    map.push(row);
  }
  return map.join('|');
}

/** The shelves' spots, how many a body stands at and how many he has a way to, and the room's floor (why none was
 *  picked). */
export function spotsSaid(): string {
  const all = heroSpots();
  const p = G.player;
  const world = all.map((sp) => study.group!.localToWorld(new Vec3(sp.stand.x, 0, sp.stand.y)));
  const standing = world.filter((w) => stands(w.x, w.z, HERO_RADIUS)).length;
  const reached = world.filter((w) => reaches(p.pos.x, p.pos.z, w.x, w.z, HERO_RADIUS)).length;
  return `${all.length} spots, ${standing} a body stands at, ${reached} he has a way to from `
    + `${p.pos.x.toFixed(2)}, ${p.pos.z.toFixed(2)}; the floor ${standMap()}`;
}

/** The closed book in his hand as he takes it: shown, its size as drawn and how far from his nearer hand (a book
 *  drawn at no size, or left on the shelf, isn't one he holds). */
export function closedSaid(k: number, lines: string[], problems: string[]): void {
  const book = study.closed[k];
  book.updateWorldMatrix(true, true);
  const box = boundsOf(book), size = box.getSize(new Vec3());
  const middle = box.getCenter(new Vec3()), j = G.player.model.joints!;
  const hand = Math.min(...[j.handL, j.handR].map((h) => h.getWorldPosition(new Vec3()).distanceTo(middle)));
  lines.push(`the closed book as he takes it: ${book.visible ? 'shown' : 'hidden'}, ${(size.y * 100).toFixed(1)} cm `
    + `tall, ${(hand * 100).toFixed(0)} cm from his nearer hand`);
  if (!book.visible || size.y < 0.1) problems.push('no closed book shows in his hands as he takes it');
  else if (hand > 0.25) problems.push(`the book he takes is ${(hand * 100).toFixed(0)} cm from his hands`);
}

/** A study begun whose first book is a shelf's (begun again, a few times, till one is). */
export function beginWithShelfBook(): Study | null {
  for (let k = 0; k < 12; k++) {
    beginStudy(FOE);
    const s = studying();
    if (s?.src.kind === 'shelf') return s;
    leaveStudy();
  }
  return null;
}
