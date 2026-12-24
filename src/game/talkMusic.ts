// The music out of the way of a talk with one of the village's folk (from Victor: "when talking to characters, need to
// fade out the music... and fade it back in after finish"): the place's track fades out as the talk's card opens, is
// paused where it was, and comes back from there once the talk is over, by the fades it has anyway (`FADES.lobby`; at
// Odo's, `DOOR`). Asked anew each frame from what's up, nothing kept: however a talk ends, the next frame wants the
// music back. The talk is this player's own, so a partner's music plays on.
import { addressing, speaking } from '../audio/speech';
import type { MusicWanted } from '../core/music';
import { G } from '../state';
import { talkOpen } from '../ui/screens/talk/talk';

/** Whether a talk is on: its card up, or the ale ordered in it being served, which Bertram speaks to after the card
 *  closes (heard, not only asked for: a line that never comes can't hold the music off). */
const talking = (): boolean => G.mode === 'menu' && (talkOpen() || (speaking('order') && addressing('bertram')));

/** The music `wanted` where he is, silent while he talks, its track kept ready to come back where it was left. */
export function talkMusic(wanted: MusicWanted): MusicWanted {
  if (!wanted.track || !talking()) return wanted;
  return { ...wanted, track: null, ready: [wanted.track, ...wanted.ready] };
}
