// `lab tavernloft --film`: the hero lying down on a bed of the Ember & Oak's upper floor and getting up again, filmed
// whole at the game's own speed for a review clip (node/commands/tavernloft.mjs joins the frames).
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured, Tile } from './lab';
import { G } from '../../../src/state';
import { SIT } from '../../../src/entities/sitting';
import { onStorey, setAloft } from '../../../src/world/ground';
import { TAVERN_LOFT } from '../../../src/data/houses/tavern';
import { filmFrame } from './decorShots';
import { stand } from './houses';
import { besides, nameOf } from './tavernSeats';

/** the game's frames between two of the film's: 30 a second */
const EVERY = 2;
/** frames shown of him standing, before and after, and of him lying still */
const STOOD = 24;
const LYING = 60;
/** the most frames given to lie down, and to get up */
const MOST = 420;
/** where the film looks from, off the bed's middle (m), and its field of view (degrees) */
const FROM = new Vec3(2.7, 1.5, 1.5);
const FOV = 46;

/** The whole of it as one moment, its tiles the frames in their order. */
export async function filmLying(lab: Lab): Promise<{ moment: Pictured; line: string; problems: string[] }> {
  const bed = G.arena.seats.find((seat) => seat.bed && nameOf(seat).startsWith('bed') && (seat.floor ?? 0) > 1);
  if (!bed) throw new Error('lab: tavernloft: no bed upstairs to film');
  setAloft(true);
  const from = onStorey(true, () => besides(bed));
  if (!from) throw new Error('lab: tavernloft: nowhere to stand by the bed');
  await stand(lab, from.at, from.facing);
  const at = new Vec3((bed.ax + bed.bx) / 2, TAVERN_LOFT.top + 0.6, (bed.az + bed.bz) / 2);
  const aim = { at, from: FROM, distance: FROM.length(), fov: FOV };
  const tiles: Tile[] = [];
  const { player } = G;
  const film = async (most: number, done: () => boolean, keys: string[] = []): Promise<void> => {
    for (let frame = 0; frame < most && !done(); frame += EVERY) {
      await lab.step(EVERY, () => ({ keys }));
      tiles.push({ view: 'lying', png: `data:image/jpeg;base64,${filmFrame(lab, aim, true)}`, width: 0, height: 0 });
    }
  };
  const never = (): boolean => false;
  await film(STOOD, never);
  SIT.auto = false;
  player.sitting.only = bed;
  player.sits = true;
  player.sitting.useAt(player, bed);
  await film(MOST, () => Math.abs(player.sitting.pose?.recline ?? 0) > 0.99);
  const lain = Math.abs(player.sitting.pose?.recline ?? 0) > 0.99;
  await film(LYING, never);
  await film(MOST, () => !player.sitting.pose, ['s']);
  const risen = !player.sitting.pose;
  await film(STOOD, never);
  const problems = [
    ...(lain ? [] : ['tavernloft: he never lay down in the film']),
    ...(risen ? [] : ['tavernloft: he never got up in the film']),
  ];
  return { moment: { label: 'lying-1', tiles, notes: [] }, line: `filmed ${tiles.length} frames`, problems };
}
