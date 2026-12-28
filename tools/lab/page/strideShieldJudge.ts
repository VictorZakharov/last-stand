// What `lab stride` says of the shield he carries as he runs (`strideShield.ts` reads it each frame): how far his arm
// and the leg beside it go into it, how far off it his fist hangs, and how his wrist bends to hold it.
import { ROM } from '../../../src/entities/models/anatomy';
import type { InShield, ShieldOver } from './strideShield';

/** his arm, or the leg beside it, into the back of the shield (m): a sleeve or a strap gives this much */
const INTO_MOST = 0.01;
/** his fist off its back (m: the bar his hand is closed round stands this far behind it, over a bracer), in more than
 *  this share of the frames */
const FIST_OFF_MOST = 0.05, FIST_OFF_SHARE = 0.05;
/** his wrist past its range (deg): the readings are to about this much */
const WRIST_PAST_MOST = 1;

/** The lines a run's report gives his shield, and what is wrong with it. */
export interface Judged { lines: string[]; faults: string[] }

const cm = (metres: number): string => (metres * 100).toFixed(1);
const deg = (angle: number): string => angle.toFixed(1);

/** How `frames` have the shield he carries, in a run named `what`: nothing said if he carries none. */
export function judgeShield(what: string, frames: readonly { shield?: ShieldOver }[]): Judged {
  const read = frames.flatMap(({ shield }) => shield ?? []);
  if (!read.length) return { lines: [], faults: [] };
  const judged = [
    judgeLimb(what, 'arm', read.map(({ arm }) => arm)),
    judgeLimb(what, 'leg', read.map(({ leg }) => leg)),
    judgeFist(what, read.map(({ fistOff }) => fistOff)),
    judgeWrist(what, read),
  ];
  return { lines: judged.flatMap(({ lines }) => lines), faults: judged.flatMap(({ faults }) => faults) };
}

function judgeLimb(what: string, limb: string, places: readonly (InShield | undefined)[]): Judged {
  const all = places.map((place) => place?.into ?? -Infinity);
  const deepest = Math.max(...all);
  if (deepest === -Infinity) return { lines: [], faults: [] };
  const frame = all.indexOf(deepest);
  const { part, from } = places[frame]!;
  const past = all.filter((each) => each > INTO_MOST).length;
  const nearest = deepest > 0 ? `${cm(deepest)} cm into it` : `${cm(-deepest)} cm clear of it`;
  const line = `  his shield: his ${limb} ${nearest} at the nearest (his ${part}, ${cm(from)} cm from its middle, `
    + `at ${frame}), over ${INTO_MOST * 100} cm into it in ${past} of ${all.length} frames`;
  const fault = `${what}: his ${part} went ${cm(deepest)} cm into his shield at ${frame} (${INTO_MOST * 100} at most)`;
  return { lines: [line], faults: past ? [fault] : [] };
}

function judgeFist(what: string, off: readonly number[]): Judged {
  const furthest = Math.max(...off);
  const frame = off.indexOf(furthest);
  const loose = off.filter((each) => each > FIST_OFF_MOST).length;
  const often = `over ${FIST_OFF_MOST * 100} cm in ${loose} of ${off.length} frames`;
  const line = `  his shield: his fist ${cm(furthest)} cm off its back at most (at ${frame}), ${often}`;
  const fault = `${what}: his fist hung ${cm(furthest)} cm off his shield at ${frame} (${often})`;
  return { lines: [line], faults: loose > off.length * FIST_OFF_SHARE ? [fault] : [] };
}

function judgeWrist(what: string, read: readonly ShieldOver[]): Judged {
  const ways = [
    { name: 'bent', range: ROM['wrist.flexion'], all: read.map(({ wrist }) => wrist.flexion) },
    { name: 'to the thumb', range: ROM['wrist.radial'], all: read.map(({ wrist }) => wrist.radial) },
    { name: 'turned', range: ROM['forearm.pronation'], all: read.map(({ wrist }) => wrist.pronation) },
  ];
  const spans = ways.map(({ name, all }) => `${name} ${deg(Math.min(...all))}..${deg(Math.max(...all))}`);
  const faults = ways.flatMap(({ name, range, all }) => {
    const past = Math.max(range[0] - Math.min(...all), Math.max(...all) - range[1]);
    if (past <= WRIST_PAST_MOST) return [];
    return [`${what}: the wrist that holds his shield, ${name}: ${deg(past)} deg past its range`];
  });
  return { lines: [`  his shield: the wrist that holds it, as drawn (deg): ${spans.join(', ')}`], faults };
}
