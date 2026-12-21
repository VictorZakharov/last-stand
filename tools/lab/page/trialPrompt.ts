// The Trials' measures read with the performance prompt put away: a boot slow under the PC's load asks the player
// to send a report ("The game took long to load") at the top of the screen, and from above round the tunnel's bend
// it stood over the chamber, which read 1.45% lit where it reads 2.82% (`lab check` failed or passed it by the load).

import { putAway, setTraceConsent, traceConsent } from '../../../src/perf/consent';

/** `read` run with no performance prompt shown or asked for, the player's choice put back after. */
export async function withoutPrompt<T>(read: () => Promise<T>): Promise<T> {
  const consent = traceConsent();
  setTraceConsent('off');
  putAway();
  try {
    return await read();
  } finally {
    setTraceConsent(consent);
  }
}
