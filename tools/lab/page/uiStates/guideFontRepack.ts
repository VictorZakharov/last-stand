// `lab ui`'s `guideFontRepack` state (`../uiKit.ts` `Steps`): the guide open while a font finishes loading and
// the label atlas is packed again, read off the guide's box frame by frame (`../uiFlicker.ts`). Every label painted
// before a font loads is stale till it's painted again in its turn; a repack threw those out, and what showed was
// drawn blank for a frame (the guide's gold edge after the Attributes tab filled the atlas, 2.16% of the frame). Its
// canary moves only what's painted in the fonts now (`REPACK_STALE` off, `src/ui/overlay/layer.ts`), as before.
import { closeGuide, openGuide } from '../../../../src/ui/guide/index';
import { guideUp } from '../guideShown';
import { pauseTheGame, resumeTheGame } from '../uiPause';
import { FLICKER_CANARY, switchesShown, worstSwitchPictured, type Switches } from '../uiFlicker';
import { caught } from '../uiKit';
import type { Lab } from '../lab';
import type { Steps } from '../uiKit';
// (as a namespace: an A/B's other tree may not have the plant, and a named import would stop the module loading)
import * as layer from '../../../../src/ui/overlay/layer';

/** whether the atlas is to be packed again before the next frame (`repackDue`) */
let repackDue = false;

/** The page's fonts said to have finished loading, as the browser says it, and the atlas packed again before the
 *  next frame (`packWhenDue`): packed here, it came before the canary's plant, which the harness lays after this. */
function fontLoadedThenRepacked(): void {
  document.fonts.dispatchEvent(new Event('loadingdone'));
  repackDue = true;
}

/** The atlas packed again if a switch asked for it, run before each of the lab's frames. */
function packWhenDue(): void {
  if (!repackDue) return;
  repackDue = false;
  layer.repackNow();
}

/** The canary's plant: a repack moves only what's painted in the fonts now, given back by the function returned. */
function staleThrownOut(): () => void {
  const stale = (layer as { REPACK_STALE?: { moved: boolean } }).REPACK_STALE;
  if (stale) stale.moved = false;
  return () => {
    if (stale) stale.moved = true;
  };
}

const SCREEN: Switches = {
  state: 'guideFontRepack',
  cell: '#guide .gd-box',
  switches: [
    { name: 'a font loaded, the atlas packed', go: fontLoadedThenRepacked },
    { name: 'again', go: fontLoadedThenRepacked },
  ],
  hide: staleThrownOut,
};

const STATE: Steps = {
  order: 44,
  open: async (lab: Lab) => {
    // (over the game held as its own pause holds it: the guide opens over the pause menu)
    pauseTheGame();
    openGuide({ section: 'tips' });
    lab.beforeFrame.push(packWhenDue);
    await guideUp(lab, 3);
  },
  close: (lab: Lab) => {
    const at = lab.beforeFrame.indexOf(packWhenDue);
    if (at >= 0) lab.beforeFrame.splice(at, 1);
    closeGuide();
    resumeTheGame();
  },
  check: (canary, lab) => switchesShown(lab, SCREEN, canary),
  pictures: worstSwitchPictured,
  canary: caught(FLICKER_CANARY),
};
export default STATE;
