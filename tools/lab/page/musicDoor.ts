// The music at a house's door (tools/lab `music`, its stretches at Odo's Wares): the track going out silent before the
// other is heard, never two at once, by what each track's output node is sent (its gain) while its sources play; and a
// track paused at the door held where it stopped, and back from that spot to within `RESUME_MS`. The music's own
// bookkeeping says where it stopped; where it comes back is read from the source the page starts (`musicTap.ts`).
// Its canary (`plantOverlap` in `music.ts`) fades Odo's track in as soon as he's inside, as main crossfaded it.
import type { TrackShown } from '../../../src/core/music';
import type { TrackId } from '../../../src/data/music';
import type { SourceStart } from './musicTap';

/** how far from where it was paused a track may come back (ms): a few samples' rounding, never an audible jump */
const RESUME_MS = 5;
/** how far a paused track's place may drift while it's stopped (s) */
const HELD = 1e-6;

/** A track paused: where it stopped, and where it came back, once it has (s). */
interface Pause {
  at: number;
  back: number | null;
}

/** Whether a track is heard: playing, its output sent more than nothing. */
function heard(track: TrackShown): boolean {
  return track.playing && (track.output?.gain.value ?? 0) > 0;
}

/** Each frame at a door watched: what was heard together, and each pause and comeback. */
export class DoorWatch {
  readonly problems: string[] = [];
  /** the most frames two tracks were heard at once, and which */
  private overlapFrames = 0;
  private overlapped = new Set<string>();
  private readonly pauses = new Map<TrackId, Pause[]>();
  private readonly last = new Map<TrackId, TrackShown>();
  private startsSeen: number;

  constructor(starts: SourceStart[], shown: TrackShown[]) {
    this.startsSeen = starts.length;
    for (const track of shown) this.last.set(track.id, { ...track });
  }

  /** A frame: the tracks as they are after it, and every source started so far. */
  frame(shown: TrackShown[], starts: SourceStart[]): void {
    const loud = shown.filter(heard).map((track) => track.id);
    if (loud.length > 1) {
      this.overlapFrames++;
      this.overlapped.add(loud.join(' and '));
    }
    for (const start of starts.slice(this.startsSeen)) this.comeback(shown, start);
    this.startsSeen = starts.length;
    for (const track of shown) this.follow(track);
  }

  /** A start of a paused track: where it came back. */
  private comeback(shown: TrackShown[], start: SourceStart): void {
    const buffer = start.buffer;
    const track = buffer ? shown.find((candidate) => candidate.pieces.has(buffer)) : undefined;
    if (!track || !buffer || this.last.get(track.id)?.playing) return;
    const pause = this.pauses.get(track.id)?.at(-1);
    if (!pause || pause.back !== null) return;
    pause.back = track.pieces.get(buffer)!.origin + start.offset;
  }

  /** A track's pause kept as it stops, and its place held while it's stopped. */
  private follow(track: TrackShown): void {
    const before = this.last.get(track.id);
    this.last.set(track.id, { ...track });
    if (!before) return;
    const pauses = this.pauses.get(track.id) ?? [];
    this.pauses.set(track.id, pauses);
    if (before.playing && !track.playing && track.decoded) pauses.push({ at: track.at, back: null });
    const open = pauses.at(-1);
    if (!track.playing && open && open.back === null && Math.abs(track.at - open.at) > HELD) {
      this.problems.push(
        `${track.id} paused at ${open.at.toFixed(3)} s moved to ${track.at.toFixed(3)} s while stopped`
      );
    }
  }

  /** The door's lines through the stretch: what was heard together, each pause and where it came back. */
  lines(paused: TrackId): string[] {
    const lines: string[] = [];
    if (this.overlapFrames > 0) {
      const which = [...this.overlapped].join('; ');
      this.problems.push(`${which} heard at once over ${this.overlapFrames} frames`);
      lines.push(`  two tracks heard at once over ${this.overlapFrames} frames (${which})`);
    } else {
      lines.push('  one track heard at a time');
    }
    const pauses = this.pauses.get(paused) ?? [];
    if (pauses.length === 0) this.problems.push(`${paused} was never paused at the door`);
    for (const pause of pauses) lines.push(`  ${paused} ${this.pauseWords(paused, pause)}`);
    return lines;
  }

  private pauseWords(id: TrackId, pause: Pause): string {
    const at = `paused at ${pause.at.toFixed(3)} s`;
    if (pause.back === null) return `${at}, held`;
    const ms = (pause.back - pause.at) * 1000;
    if (Math.abs(ms) > RESUME_MS) {
      this.problems.push(`${id} paused at ${pause.at.toFixed(3)} s came back at ${pause.back.toFixed(3)} s `
        + `(${ms.toFixed(1)} ms off, ${RESUME_MS} ms at most)`);
    }
    return `${at}, back at ${pause.back.toFixed(3)} s (${ms >= 0 ? '+' : ''}${ms.toFixed(2)} ms)`;
  }
}
