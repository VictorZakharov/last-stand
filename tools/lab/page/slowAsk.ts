// The game's offer to send a slow-game report (src/perf/consent.ts), held on a lab page. The recorder judges the page's
// own boot and frames, and a boot on a busy PC (100 s) or the lab's stepped frames read as a slow game: its card then
// stood at the top of every picture a command took, 18% of each (`lab form`'s mage, 34 of 45 beside main), and each
// command put it away for itself or was read wrong. A command that measures the offer opens it (`askNow`) or lets the
// recorder find again (`lab recorder`). Modules by a glob, as an A/B's older commit may have neither.
import type { recorder as Recorder } from '../../../src/perf/recorder';

interface RecorderModule { recorder: typeof Recorder }
interface ConsentModule { putAway?: () => void }

const [RECORDER] = Object.values(import.meta.glob<RecorderModule>('../../../src/perf/recorder.ts', { eager: true }));
const [CONSENT] = Object.values(import.meta.glob<ConsentModule>('../../../src/perf/consent.ts', { eager: true }));

/** Asks nobody about a slow stretch from here on: the boot's own let go, and none looked for. */
export function holdSlowAsk(): void {
  if (!RECORDER) return;
  RECORDER.recorder.wanted = () => false;
  CONSENT?.putAway?.();
}
