// `lab castlecamera`: over the shoulder about Highwarden's ward, on both its floors: up each turret's stair, at the
// keep's doors, in the gates' passages, under the lean-tos' roofs and on the walls. From play: "I'm inside the tower on
// the staircase", the camera outside it and the tower whole before him; and at the keep's door the camera stood inside
// the keep. The camera must stay on his side of what's built and what's drawn must leave him in sight. `canary`
// lets the
// boom stand behind the walls, as it did. `part`: about the keep's rooms and in its doorways instead, or its second
// floor's or its cellars' (castleKeepStands.ts), where the wall between the camera and him must go; `canary` keeps it.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Report } from './lab';
import { G } from '../../../src/state';
import { holdInnerWalls } from '../../../src/world/castle/innerCut';
import { boomStandsBehind } from '../../../src/core/renderer';
import { KEEP_DOOR, PLACES } from '../../../src/data/castle';
import {
  byWall, GATE, inFrame, POSTERN_AT, SPIRALS, spiralHeight, WALLS, type Spiral,
} from '../../../src/data/castlePlan';
import { aloftAt, groundHeight, setAloft } from '../../../src/world/ground';
import { roomHere } from '../../../src/game/rooms';
import { gateWalks } from './castleGateWalks';
import { keepStands, type KeepPart } from './castleKeepStands';
import { roofStands } from './castleRoofStands';
import { firstBetween, gatherNear, type Near } from '../../../src/world/drawnNear';
import type { Mesh } from '../../../src/engine/api/index.ts';
import { goInto } from './roomsEntered';
import { undrawn } from './unposed';
import { noSpotsRead, readSpot } from './villageCameraWall';
import { viewBy } from './villageHallCull';

/** What `lab castlecamera` takes. */
export interface CastleCameraOptions { canary: boolean; walks: boolean; part: KeepPart | null }

/** where he's stood: `floor` is how high what he stands on is there, of the two floors the ward has (m) */
export interface Stand { name: string; x: number; z: number; floor: number }

/** how far from a turret's middle he climbs (m), and how much of its round lies between two stands (rad) */
const CLIMBS_AT = 0.86;
const EACH = Math.PI / 3;
/** the way round from a turret's lower door to its upper (rad) */
const ROUND = Math.PI * 3;
/** the ways he's turned at each stand */
const FACINGS = 4;
/** the heights of him that are looked for (m), and how far short of him and of the camera a line between ends (m) */
const SEEN_AT = [0.95, 1.3, 1.7];
const SHORT = 0.42;
/** how far off the floor a stand says he's on his feet may be: a step's rise, and what's laid on it (m) */
const FLOOR_OFF = 0.25;

/** The stands up `spiral`'s stair, foot to head. */
function upTurret(spiral: Spiral): Stand[] {
  const { at, nth } = spiral;
  const stands: Stand[] = [];
  for (let way = 0; way <= ROUND + 0.01; way += EACH) {
    const x = at.x + Math.sin(at.turn + way) * CLIMBS_AT;
    const z = at.z + Math.cos(at.turn + way) * CLIMBS_AT;
    const name = `turret ${nth}, ${Math.round((way * 180) / Math.PI)} degrees up`;
    stands.push({ name, x, z, floor: spiralHeight(spiral, way) });
  }
  return stands;
}

/** Every stand about the ward. */
function standsOf(): Stand[] {
  const ground = (name: string, [x, z]: readonly [number, number]): Stand => ({ name, x, z, floor: 0 });
  const walk = (nth: number, along: number): Stand => {
    const { x, z } = byWall(nth, along);
    return { name: `on the walk of stretch ${nth}`, x, z, floor: WALLS.walk };
  };
  return [
    ...SPIRALS.flatMap(upTurret),
    ground("before the keep's door", KEEP_DOOR.stand),
    ground("in the garden's gate", [POSTERN_AT.x, POSTERN_AT.z]),
    ground("before the garden's gate", inFrame(POSTERN_AT, 0, 4.2)),
    ground('in the gatehouse', [GATE.x, GATE.z - 1.5]),
    ground('in the smithy', inFrame(PLACES.smithy, -0.6, 2.6)),
    ground('before the stable', inFrame(PLACES.stable, 1.5, 7)),
    ground('behind the training ring', inFrame(PLACES.barracks, 0, 6.2)),
    walk(1, 12),
    walk(3, 14),
    walk(6, 8),
    walk(8, 9),
    ...roofStands(),
  ];
}

/** He stands in the castle (its ward or a part of its keep, `place`), on the floor `stand` says: the lab's own set-up
 *  starts a run, and this once read a battleground's empty floor at every stand, all of it clean. */
function checkStood(place: 'castle' | KeepPart, { name, floor }: Stand, ground: number): void {
  if (roomHere() !== place) throw new Error(`lab: castlecamera: he isn't in the castle at ${name}`);
  const { y } = G.player.obj.position;
  if (Math.abs(y - (floor || ground)) < FLOOR_OFF) return;
  throw new Error(`lab: castlecamera: ${name}: he stands at ${y.toFixed(2)} m, not ${(floor || ground).toFixed(2)}`);
}

/** how far about where he stands what could hide him is gathered (m) */
const ABOUT_HIM = { aside: 5, under: 0.5, over: 7 };

/** A part thinned for him (`cutaway.ts`): he's seen through it. */
function isGhost({ material }: Mesh): boolean {
  return !Array.isArray(material) && material.transparent && material.opacity < 0.5;
}

/** What's drawn between the camera and all of him that's looked for, or null with some of him in sight. */
function hiddenBy(near: Near): string | null {
  const eye = G.camera.getWorldPosition(new Vec3());
  const feet = G.player.obj.position;
  let name: string | null = null;
  for (const high of SEEN_AT) {
    const him = new Vec3(feet.x, feet.y + high, feet.z);
    // (from the near plane on: a vault's rib a hand from the eye isn't drawn, and was said to hide him)
    const from = eye.clone().addScaledVector(him.clone().sub(eye).normalize(), G.camera.near);
    const met = firstBetween(near, from, him, SHORT, isGhost);
    if (!met) return null;
    name = met.name || met.parent?.name || 'something';
  }
  return name;
}

/** the ways stood at that are pictured whatever comes of them, and the most pictures of faults */
const PICTURED = new RegExp([
  "turret 1, (60|240|420) .*turned 90|keep's door, turned 180|in the garden's gate, turned 90|smithy, turned 0",
  'middle of the (bakery|pantry|guardRoom|treasury|council|kitchen|chamber|vault|gaol|watch), turned 0',
  'on the roof, (by the hatch|on the south-west turret), turned (0|180)',
].join('|'));
const FAULTS_PICTURED = 8;

/** what the keep is read with: the walks are the garden gate's */
const NO_WALKS: Awaited<ReturnType<typeof gateWalks>> = { lines: [], faults: [], pictures: [] };

/** He's stood at `stand`, on its floor. */
function spotOf({ x, z, floor }: Stand): Vec3 {
  setAloft(aloftAt(floor));
  return new Vec3(x, groundHeight(x, z), z);
}

/** `lab castlecamera`: the camera kept on his side of Highwarden's walls, and him in sight. */
export async function castleCamera(lab: Lab, { canary, walks: only, part }: CastleCameraOptions): Promise<Report> {
  const place = part ?? 'castle';
  await goInto(lab, place);
  await viewBy(lab, 'third');
  if (only) {
    const { lines, faults, pictures } = await undrawn(() => gateWalks(lab, canary));
    const missed = faults.length ? [] : ['canary, him walked into the jamb: NOT caught'];
    return { text: lines.join('\n'), problems: canary ? missed : faults, moments: canary ? [] : pictures };
  }
  // (in the keep the wall between goes instead: innerCut.ts)
  const isGone = (name: string): boolean => (
    G.arena.roomOf(place).cutNow().some((cut) => name === cut || name === `keep ${cut}`)
  );
  const read = noSpotsRead(isGone);
  const hidden: string[] = [];
  const stands = part ? keepStands(part) : standsOf();
  // (its folk left out: a guard on his round comes between them for a moment, by the hour and how long this has run)
  const drawn = gatherNear(G.arena.roomOf(place).group, stands.map(spotOf), ABOUT_HIM)
    .map((near) => ({ ...near, bodies: [] }));
  const toPicture: { stand: Stand; facing: number; label: string }[] = [];
  let faultsPictured = 0;
  // (no frame drawn while he's read: drawn, 124 views took the lent laptop past eight minutes)
  const walks = part ? NO_WALKS : await undrawn(() => gateWalks(lab, canary));
  boomStandsBehind(canary);
  holdInnerWalls(canary);
  try {
    await undrawn(async () => {
      for (const [nth, stand] of stands.entries()) {
        for (let turn = 0; turn < FACINGS; turn++) {
          const facing = (turn / FACINGS) * Math.PI * 2;
          const label = `${stand.name}, turned ${Math.round((facing * 180) / Math.PI)}`;
          const at = spotOf(stand);
          const behindBefore = read.behind;
          await readSpot(lab, read, at, facing, label, false);
          checkStood(place, stand, at.y);
          const by = hiddenBy(drawn[nth]);
          if (by) hidden.push(`${label}, by ${by}`);
          const isFault = Boolean(by) || read.behind > behindBefore;
          const isPictured = PICTURED.test(label) || (isFault && faultsPictured++ < FAULTS_PICTURED);
          if (isPictured) toPicture.push({ stand, facing, label });
        }
      }
    });
    for (const { stand, facing, label } of toPicture) {
      await readSpot(lab, noSpotsRead(), spotOf(stand), facing, label, false);
      read.moments.push(await lab.screen(label));
    }
  } finally {
    boomStandsBehind(false);
    holdInnerWalls(false);
    setAloft(false);
  }
  const spots = `${read.spots} views from ${stands.length} stands`;
  const line = `the ${part ?? 'castle'} over the shoulder, ${spots}: the camera behind a wall ${read.behind}, `
    + `him hidden ${hidden.length}, the near plane through him ${read.cutting}, `
    + `his head left out ${read.headHidden}, never settling ${read.unsteady.length}`;
  const said = [line, ...read.behindAt, ...hidden, ...read.unsteady, ...walks.lines];
  if (canary) {
    const caught = read.behind > 0 && hidden.length > 0 && (part || walks.faults.length > 0);
    const planted = part ? 'the boom behind the walls' : 'the boom behind the walls and him walked into the jamb';
    const verdict = `canary, ${planted}: ${caught ? 'caught' : 'NOT caught'}`;
    return { text: [line, ...walks.lines, verdict].join('\n'), problems: caught ? [] : [verdict], moments: [] };
  }
  const wrong = read.behind || hidden.length || read.cutting || read.headHidden || read.unsteady.length;
  const problems = [...(wrong ? [line] : []), ...walks.faults];
  return { text: said.join('\n'), problems, moments: [...read.moments, ...walks.pictures] };
}
