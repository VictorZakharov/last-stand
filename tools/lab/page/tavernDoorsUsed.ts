// `lab tavernloft --parts doors`: each lodger's door upstairs in the Ember & Oak shut and opened as a player does it,
// by E from the corridor and from inside (from Victor's review, 1 Jan 2027: "should be able to close and open door").
// Shut, it stops him and nothing past it is offered; it never passes through him, whose place in its way is taken on
// purpose; and a walk to the next room opens it. `--film` films one.
import { Raycaster, Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Tile } from './lab';
import { G } from '../../../src/state';
import { setAloft } from '../../../src/world/ground';
import { TAVERN_LOFT } from '../../../src/data/houses/tavern';
import { TAVERN_LEAF, TAVERN_LOFT_NAME } from '../../../src/world/tavernLoft';
import * as tavernDoors from '../../../src/world/tavernDoors';
import { stands } from '../../../src/world/walkPath';
import { filmFrame, shot } from './decorShots';
import { stand, viewAs } from './houses';
import { builtRoom } from './roomFrame';
import type { Found } from './tavernSeats';

const { top, corridor, rooms } = TAVERN_LOFT;
/** a partition's thickness (m), as `tavernLoft.ts` builds it */
const THICK = 0.1;
/** the frames a door is given to swing, a walk into its room, and a push at it */
const SWUNG_BY = 330;
const WALKED_BY = 420;
const PUSHED = 90;
/** how near its stop a leaf counts as there (rad), and how far into a body it may ever be (m) */
const THERE = 0.01;
const INTO = 0.02;
/** where he stands from a doorway's middle: in the corridor, and inside by its latch and in its very way (m) */
const OUTSIDE = 0.7;
const INSIDE = 0.95;

/** how far into its room from its wall's middle a shut leaf's own middle is, and how high what's seen of it from above
 *  must stand (m) */
const LEAF_IN = 0.055;
const LOW_DOOR = 0.7;

interface Seen { at: number; nearest: number }

/** How far open door `k`'s leaf stands now (rad), and how near his middle it is (m). */
function leafNow(k: number): Seen {
  const { side, door, hinge } = rooms[k];
  const into = side === 'back' ? -1 : 1;
  const leaf = builtRoom('tavern').group.getObjectByName(`${TAVERN_LEAF} ${k + 1}`)!;
  const at = leaf.rotation.y * into * hinge;
  const { px, pz, ex, ez } = tavernDoors.doorLine({ x: door, hinge, open: at, number: k + 1 }, at, into, THICK);
  const { pos } = G.player;
  const [lx, lz, x, z] = [ex - px, ez - pz, pos.x - px, pos.z - corridor[side] - pz];
  const share = Math.max(0, Math.min(1, (x * lx + z * lz) / (lx * lx + lz * lz)));
  return { at, nearest: Math.hypot(x - lx * share, z - lz * share) };
}

/** E pressed, and the door watched till it's still: how far open it stands, the nearest it came to him, the frames. */
async function used(lab: Lab, k: number): Promise<Seen & { frames: number }> {
  let { at, nearest } = leafNow(k);
  let still = 0;
  let frames = 0;
  await lab.step(1, () => ({ keys: ['e'] }));
  // (short of a stop it may be waiting for him to step aside)
  const stopped = (): boolean => at < THERE || Math.abs(at - rooms[k].open) < THERE;
  for (; frames < SWUNG_BY && !(still >= 20 && stopped()); frames++) {
    await lab.step(1);
    const now = leafNow(k);
    still = Math.abs(now.at - at) < 1e-5 ? still + 1 : 0;
    at = now.at;
    nearest = Math.min(nearest, now.nearest);
  }
  return { at, nearest, frames: frames - still };
}

/** Whether shut door `k` is seen from above, where the walls and all in them over a metre are out of sight: something
 *  of the floor's low part stands in its doorway. */
function seenFromAbove(k: number): boolean {
  const { side, door } = rooms[k], { group } = builtRoom('tavern');
  const into = side === 'back' ? -1 : 1;
  // (the leaf hangs on the room's face of its wall)
  const from = group.localToWorld(new Vec3(door, top + 2, corridor[side] + into * LEAF_IN));
  const low = group.getObjectByName(TAVERN_LOFT_NAME)!;
  const hit = new Raycaster(from, new Vec3(0, -1, 0)).intersectObject(low, true)[0];
  return !!hit && hit.distance < 2 - LOW_DOOR;
}

/** Where he stands inside by door `k`: first in the leaf's way, else the nearest clear place. */
function insideOf(k: number): [number, number] {
  const { side, door, hinge } = rooms[k];
  const z = corridor[side] + (side === 'back' ? -INSIDE : INSIDE);
  const offs = [0, -hinge * 0.2, hinge * 0.2, -hinge * 0.4, hinge * 0.4];
  const spots = offs.map((off): [number, number] => [door + off, z]);
  return spots.find((spot) => stands(...spot, G.player.radius, true)) ?? spots[0];
}

/** Each door used from both sides, walked at while shut and walked through. */
export async function doorsUsed(lab: Lab, only = '', canary = false): Promise<Found> {
  const found: Found = { lines: [], problems: [], moments: [] };
  await viewAs(lab, 'third');
  setAloft(true);
  if (canary) (G.arena.wall as { swing: unknown }).swing = () => undefined;
  const { player } = G;
  for (const [k, { side, door, open }] of rooms.entries()) {
    const way = side === 'back' ? -1 : 1, z = corridor[side], name = `door ${k + 1}`;
    if (!name.startsWith(only)) continue;
    const wrong = (what: string): void => { found.problems.push(`tavernloft: ${name} ${what}`); };
    const nearly = (seen: Seen, from: string): void => {
      const into = player.radius - seen.nearest;
      if (into > INTO) wrong(`swings ${into.toFixed(2)} m into him ${from}`);
    };
    await stand(lab, [door, z - way * OUTSIDE], way > 0 ? 0 : Math.PI);
    const shut = await used(lab, k);
    if (Math.abs(shut.at) > THERE) {
      wrong(`doesn't shut from the corridor: it stands ${shut.at.toFixed(2)} open`);
      continue;
    }
    if (!seenFromAbove(k)) wrong("shut, can't be seen from above: he'd meet a wall that isn't there");
    // (walked at, as at a wall)
    for (let frame = 0; frame < PUSHED; frame++) {
      player.pos.z += way * 0.03;
      await lab.step(1);
    }
    if ((player.pos.z - z) * way > 0) wrong('lets him through while shut');
    const inside = insideOf(k);
    if (!G.arena.wall.divided?.(door, z - way * OUTSIDE, ...inside)) wrong('shut, is no wall to what lies past it');
    await stand(lab, inside, way > 0 ? Math.PI : 0);
    const opened = await used(lab, k);
    if (only) {
      const near = G.arena.obstacles
        .filter((o) => o.aloft !== false && Math.hypot(o.x - inside[0], o.z - inside[1]) < 1.8)
        .map((o) => `${o.x.toFixed(2)}, ${o.z.toFixed(2)} (r ${o.r.toFixed(2)})`);
      const spot = (x: number, z: number): string => `${x.toFixed(2)}, ${z.toFixed(2)}`;
      found.lines.push(`${name}: he stands at ${spot(inside[0], inside[1])}, then at `
        + `${spot(player.pos.x, player.pos.z)}; round him ${near.join('; ')}`);
    }
    if (Math.abs(opened.at - open) > THERE) wrong(`doesn't open from inside: ${opened.at.toFixed(2)} of ${open}`);
    nearly(opened, 'as it opens');
    await stand(lab, inside, way > 0 ? Math.PI : 0);
    const closed = await used(lab, k);
    if (Math.abs(closed.at) > THERE) wrong(`doesn't shut from inside: it stands ${closed.at.toFixed(2)} open`);
    nearly(closed, 'as it shuts');
    // (in, and out again, through a door that was shut)
    await stand(lab, [-1.9, 0.3], 0);
    player.walkTo = new Vec3(inside[0], top, inside[1]);
    let frames = 0;
    let nearest = Infinity;
    for (; frames < WALKED_BY && player.walkTo; frames++) {
      await lab.step(1);
      nearest = Math.min(nearest, leafNow(k).nearest);
    }
    const off = Math.hypot(player.pos.x - inside[0], player.pos.z - inside[1]);
    if (off > 0.4) wrong(`shut, keeps him from a walk into its room: he ends ${off.toFixed(2)} m off`);
    nearly({ at: 0, nearest }, 'as he walks in');
    await lab.step(100);
    await stand(lab, inside, way > 0 ? Math.PI : 0);
    await used(lab, k);
    player.walkTo = new Vec3(-1.9, top, 0.3);
    for (frames = 0; frames < WALKED_BY && player.walkTo; frames++) await lab.step(1);
    const left = Math.hypot(player.pos.x + 1.9, player.pos.z - 0.3);
    if (left > 0.4) {
      wrong(`shut, keeps him in its room: he ends ${left.toFixed(2)} m off, at ${leafNow(k).at.toFixed(2)} open`);
    }
    player.walkTo = null;
    found.lines.push(`${name}: shut in ${shut.frames} frames, opened from inside in ${opened.frames}, `
      + `shut from inside in ${closed.frames}; nearest him `
      + `${Math.min(opened.nearest, closed.nearest, nearest).toFixed(2)} m (he's ${player.radius.toFixed(2)} round); `
      + `walked in and out through it`);
  }
  if (canary) delete (G.arena.wall as { swing?: unknown }).swing;
  // (pictured from the corridor: the last shut, the others as the walks left them)
  await stand(lab, [-3.1, 0.3], Math.PI / 2);
  await stand(lab, [rooms[1].door, corridor.back + OUTSIDE], Math.PI);
  if (leafNow(1).at > 1) await used(lab, 1);
  lab.drawing = true;
  await lab.step(200);
  found.moments.push(shot(lab, 'tavernloft a door shut', [], {
    near: {
      at: new Vec3(rooms[1].door, top + 1.2, corridor.back), from: new Vec3(-0.35, 0.1, 1), distance: 2, fov: 75,
    },
  }));
  lab.drawing = false;
  return found;
}

/** the frames between two of the film's, and those shown of him standing between its parts */
const EVERY = 2;
const STOOD = 20;

/** Door 2 shut from the corridor, opened, gone in by, and shut from inside, filmed at the game's own speed. */
export async function filmDoor(lab: Lab): Promise<{ moment: Pictured; line: string; problems: string[] }> {
  const k = 1;
  const { door } = rooms[k];
  await viewAs(lab, 'third');
  // (after the view's change, which puts him down in the hall)
  setAloft(true);
  await stand(lab, [door - 0.2, corridor.back + OUTSIDE], Math.PI);
  await lab.step(240);
  const tiles: Tile[] = [];
  const outside = {
    at: new Vec3(door, top + 1.1, corridor.back), from: new Vec3(-1.1, 0.6, 1.7), distance: 2.1, fov: 78,
  };
  const film = async (aim: typeof outside, most: number, keys: string[] = []): Promise<void> => {
    for (let frame = 0; frame < most; frame += EVERY) {
      await lab.step(EVERY, () => ({ keys: frame ? [] : keys }));
      tiles.push({ view: 'door', png: `data:image/jpeg;base64,${filmFrame(lab, aim, true)}`, width: 0, height: 0 });
    }
  };
  await film(outside, STOOD);
  await film(outside, 110, ['e']);
  const shut = leafNow(k).at;
  await film(outside, 110, ['e']);
  const opened = leafNow(k).at;
  const spot = insideOf(k);
  G.player.walkTo = new Vec3(spot[0], top, spot[1]);
  await film(outside, 60);
  await stand(lab, spot, 0);
  await film(outside, STOOD);
  await film(outside, 130, ['e']);
  const again = leafNow(k).at;
  const problems = [...(shut > THERE ? ['tavernloft: the door never shut in the film'] : []),
    ...(opened < 1 ? ['tavernloft: the door never opened again in the film'] : []),
    ...(again > THERE ? ['tavernloft: the door never shut from inside in the film'] : [])];
  return { moment: { label: 'door-1', tiles, notes: [] }, line: `filmed ${tiles.length} frames`, problems };
}
