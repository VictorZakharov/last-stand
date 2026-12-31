// What `lab keeperday --parts slides` drives and reads: an ale slid to a hero at each of seven places along the bar,
// then left empty before them and drawn in. The mug left the keeper's hand at its top speed, the faster the farther the
// hero: 12 cm in its first frame to one at the bar's other end (found by the whole `lab tavern`, whose heroes stood
// there now and then). And it went straight: to one at the tap, through the keg from end to end (#1689).
import { Vec3 } from '../../../src/engine/api';
import { BAR, BAR_STOOLS } from '../../../src/data/tavern';
import { clearOnBar, reachedOnBar, standsOnBar } from '../../../src/world/mugOnBar';
import type { TavernKeeper } from '../../../src/world/tavernKeeper';

/** where along the bar the hero stands (room m), and the most frames he waits for his ale, it slides for, and it's
 *  drawn in and taken up in */
const PLACES = [BAR.from + 0.1, -0.4, BAR.to, ...BAR_STOOLS], WAITS = 1500, SLIDES = 150, CLEARS = 1500;
/** The mug's speed at the most (m/s: a hard shove along a bar), and how much it may gain in a frame: his hand brings
 *  it to its speed over a tenth of a second or more, never in one frame. */
const SPEED_MOST = 3.5, GAIN_MOST = 1.2;
/** how far it may go into what stands on the bar (m, its own half width with a centimetre's room) */
const INTO_MOST = 0.012;

/** What it gives `lab keeperday`. */
export interface Slides { lines: string[]; problems: string[] }

/** What drives him: `stand` puts the hero there along the bar, `serve` asks for his ale. */
export interface Drives {
  frames: (most: number, done?: () => boolean) => Promise<number>;
  stand: (z: number) => void;
  serve: () => void;
  /** the watch begun afresh: a mug moved by the lab is no jump of his */
  forget: () => void;
}

/** An ale slid to each place, and its mug drawn in again. */
export async function mugSlides(tv: TavernKeeper, { frames, stand, serve, forget }: Drives): Promise<Slides> {
  const lines: string[] = [], problems: string[] = [];
  const poured = () => tv.mugs.mugs.find((mug) => mug.place.at === 'bar' && mug.full > 0.5)?.id ?? -1;
  /** how far into the keg or a cup the mug on the bar is now (m; below 0 clear of them) */
  const intoThings = (id: number) => {
    const at = tv.keeper()!.root.parent!.worldToLocal(tv.mugAt(id).clone());
    return -clearOnBar(at.x, at.z);
  };
  for (const z of PLACES) {
    stand(z);
    const was = new Vec3();
    /** the mug in his hand as he comes to slide it */
    let id = -1;
    const holding = () => {
      const held = tv.mugs.mugs.find((mug) => mug.place.at === 'keeper');
      if (held) {
        id = held.id;
        was.copy(tv.mugAt(id));
      }
      return poured() >= 0;
    };
    serve();
    const where = `slides: to a hero at ${z.toFixed(1)} along the bar`;
    if (await frames(WAITS, holding) < 0 || id < 0) {
      problems.push(`${where}: no ale came`);
      continue;
    }
    let speedWas = 0, fastest = 0, gained = 0, went = 0, into = -Infinity;
    const read = () => {
      const at = tv.mugAt(id), moved = at.distanceTo(was), speed = moved * 60;
      went += moved;
      fastest = Math.max(fastest, speed);
      gained = Math.max(gained, speed - speedWas);
      into = Math.max(into, intoThings(id));
      speedWas = speed;
      was.copy(at);
      return false;
    };
    read();
    await frames(SLIDES, read);
    lines.push(`${where}: ${went.toFixed(2)} m, ${fastest.toFixed(1)} m/s at the fastest, `
      + `${gained.toFixed(1)} m/s gained in a frame, ${(-into * 100).toFixed(1)} cm clear of the keg and the cups`);
    if (went < 0.1) problems.push(`${where}: it was never slid`);
    if (fastest > SPEED_MOST) problems.push(`${where}: flung at ${fastest.toFixed(1)} m/s, at most ${SPEED_MOST}`);
    if (gained > GAIN_MOST) problems.push(`${where}: ${gained.toFixed(1)} m/s gained in a frame, at most ${GAIN_MOST}`);
    if (into > INTO_MOST) problems.push(`${where}: it went ${(into * 100).toFixed(1)} cm into the keg or a cup`);
    // (drunk, and set down where a hero's hand would: in the keeper's reach, nothing between)
    const x = BAR.x - 0.1, left = standsOnBar(x, z);
    if (!reachedOnBar(x, left)) problems.push(`${where}: no place to set the empty mug down that he reaches`);
    tv.mugs.move(id, { at: 'bar', x, z: left }, { full: 0.03, dirty: true });
    forget();
    let drawn = -Infinity;
    const taken = () => {
      if (tv.mugs.get(id).place.at !== 'bar') return true;
      drawn = Math.max(drawn, intoThings(id));
      return false;
    };
    if (await frames(CLEARS, taken) < 0) problems.push(`${where}: its empty mug was never taken up`);
    // (washed and stood back before the next: taken out of his hands, he served no more)
    await frames(CLEARS, () => tv.mugs.get(id).place.at === 'shelf');
    if (drawn > INTO_MOST)
      problems.push(`${where}: drawn in, it went ${(drawn * 100).toFixed(1)} cm into the keg or a cup`);
  }
  return { lines, problems };
}

/** where a hero stands who asks for a second ale, the first left standing before them (room m along the bar) */
const SECOND_AT = [-2.85, -2.5, -2.35, -2.2, -2.05, -0.9, 0.6];

/** A second ale slid to a hero whose first still stands there: it stops beside it, never through it. (Its bends read at
 *  24 points, the last of them 24 cm apart, one in two to the far end went through the first: by the keeper's code read
 *  over, #1689.) */
export async function secondAles(tv: TavernKeeper, { frames, stand, serve, forget }: Drives): Promise<Slides> {
  const problems: string[] = [], { mugs } = tv.mugs;
  const onBar = () => mugs.filter((mug) => mug.place.at === 'bar');
  const placeOf = (id: number) => tv.keeper()!.root.parent!.worldToLocal(tv.mugAt(id).clone());
  let deepest = -Infinity, deepestAt = '';
  for (const z of SECOND_AT) {
    stand(z);
    const where = `slides: a second ale to a hero at ${z.toFixed(2)} along the bar`;
    serve();
    const first = await frames(WAITS, () => onBar().length === 1);
    await frames(SLIDES);
    const [stood] = onBar();
    serve();
    if (first < 0 || await frames(WAITS, () => onBar().length === 2) < 0) problems.push(`${where}: no ale came`);
    const slid = onBar().find((mug) => mug !== stood);
    if (slid && stood) {
      const { x, z: along } = placeOf(stood.id);
      await frames(SLIDES, () => {
        const at = placeOf(slid.id), into = -clearOnBar(at.x, at.z, [{ x, z: along }]);
        if (into > deepest) [deepest, deepestAt] = [into, z.toFixed(2)];
        if (into > INTO_MOST && !problems.some((problem) => problem.startsWith(where))) {
          problems.push(`${where}: it went ${(into * 100).toFixed(1)} cm into the first`);
        }
        return false;
      });
    }
    for (const mug of onBar()) tv.mugs.move(mug.id, { at: 'shelf', slot: mug.id }, { full: 0, dirty: false });
    forget();
  }
  const lines = [
    `slides: ${SECOND_AT.length} second ales, ${(-deepest * 100).toFixed(1)} cm clear of the first at the least (at ${
      deepestAt
    })`,
  ];
  return { lines, problems };
}
