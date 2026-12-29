// `lab tavernloft --parts beds --film`: the hero asked for the bed whose way round by the doors is the longest beside
// how near it is, filmed from above at the game's own speed: out of one bedroom, along the corridor, into the next and
// lain down, or left standing where he gave up. A ring marks the bed asked for till he comes to it.
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Tile } from './lab';
import { G } from '../../../src/state';
import { onStorey, setAloft } from '../../../src/world/ground';
import type { Seat } from '../../../src/world/seatKit';
import { TAVERN_LOFT } from '../../../src/data/houses/tavern';
import { longestWay, type Start } from './bedsRoundDoors';
import { filmFrame } from './decorShots';
import { stand, viewAs } from './houses';
import { ringAt } from './villageClickFilm';

/** the game's frames between two of the film's: 30 a second */
const EVERY = 2;
/** frames of the film before he's asked, the most after, and those kept once he's lain down or given up */
const STOOD = 15;
const MOST = 480;
const AFTER = 40;
/** where the film looks from: nearly straight down, from over the ceiling, on the corridor before the two rooms */
const FROM = new Vec3(0, 1, 0.16);
const ALONG = 2.6;
const OFF = 9.4;
const FOV = 40;

/** The bed with the most to walk beyond how near it is, and where he's stood to ask for it. */
function furthestRound(): { bed: Seat; start: Start } {
  const beds = G.arena.seats.filter((seat) => seat.bed && (seat.floor ?? 0) >= TAVERN_LOFT.top);
  const asked = beds.flatMap((bed) => {
    const start = longestWay(bed);
    return start ? [{ bed, start }] : [];
  });
  asked.sort((one, other) => (other.start.way - other.start.straight) - (one.start.way - one.start.straight));
  if (!asked.length) throw new Error('lab: tavernloft: no bed upstairs to be asked for');
  return asked[0];
}

/** The whole of it as one moment, its tiles the frames in their order. */
export async function filmRoundDoors(lab: Lab): Promise<{ moment: Pictured; line: string; problems: string[] }> {
  await viewAs(lab, 'top');
  setAloft(true);
  const { bed, start } = onStorey(true, furthestRound);
  const { player } = G;
  await stand(lab, start.at, 0);
  const middle = (start.at[0] + bed.ax) / 2;
  const at = new Vec3(middle, TAVERN_LOFT.top, ALONG);
  const aim = { at, from: FROM, distance: OFF, fov: FOV };
  const ring = ringAt(new Vec3(bed.ax, TAVERN_LOFT.top + (bed.bed ?? 0) + 0.1, bed.az));
  const tiles: Tile[] = [];
  const film = async (): Promise<void> => {
    await lab.step(EVERY);
    const png = `data:image/jpeg;base64,${filmFrame(lab, aim, true)}`;
    tiles.push({ view: 'round', png, width: 0, height: 0 });
  };
  const lain = (): boolean => Math.abs(player.sitting.pose?.recline ?? 0) > 0.99;
  G.scene.add(ring);
  try {
    for (let frame = 0; frame < STOOD; frame++) await film();
    player.sits = true;
    if (!player.sitting.useAt(player, bed)) throw new Error('lab: tavernloft: the bed takes no click');
    let settled = 0;
    for (let frame = 0; frame < MOST && settled < AFTER; frame++) {
      await film();
      if (player.sitting.pose) ring.visible = false;
      settled = lain() || (!player.sitting.asking && !player.sitting.pose) ? settled + 1 : 0;
    }
  } finally {
    G.scene.remove(ring);
    ring.geometry.dispose();
  }
  const how = `${start.way.toFixed(1)} m round to a bed ${start.straight.toFixed(1)} m off`;
  const line = `filmed ${tiles.length} frames, ${how}: `
    + `${lain() ? 'he lies on it' : `he stands at ${player.pos.x.toFixed(2)}, ${player.pos.z.toFixed(2)}`}`;
  const problems = lain() ? [] : ['tavernloft: he never lay on the bed he was sent to in the film'];
  return { moment: { label: 'round-1', tiles, notes: [] }, line, problems };
}
