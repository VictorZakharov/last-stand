// `lab ui`'s `studyTrackTouch` state (`../uiKit.ts` `Steps`): the study's tracker on touch, clear of the corners'
// controls and the minimap, and still as Use comes (`../uiStudyTrack.ts`).
import { closeTrack, openTrack, trackChecked, TRACK_CANARY } from '../uiStudyTrack';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 243,
  open: openTrack,
  close: closeTrack,
  check: (canary, lab) => trackChecked(lab, 'studyTrackTouch', canary),
  canary: caught(TRACK_CANARY),
};
export default STATE;
