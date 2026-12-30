// Whether the engine draws where the boot asked it to: `?renderWorker=1` is a wish, and the page draws where the
// worker doesn't start. A module of its own, as `workerFrames.ts` is read by Node's tests too, with no game to import.
import { keptRendererChoice } from '../../../src/core/rendererChoice';
import { RUST } from '../../../src/engine/index';
import { delivery } from '../../../src/engine/pkg/bulwark.js';

/** Throws where the boot asked for the renderer worker and the page draws in its place: every reading would be its. */
export function workerIfAsked(): void {
  if (new URLSearchParams(location.search).get('renderWorker') !== '1') return;
  if (!delivery.active || RUST.backend !== keptRendererChoice()) {
    throw new Error(delivery.failed || 'The requested renderer worker did not start');
  }
}
