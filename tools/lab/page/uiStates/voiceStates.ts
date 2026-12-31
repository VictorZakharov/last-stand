// `lab ui`'s `voiceStates` state (`../uiKit.ts` `Steps`): every way party voice can stand, in the run's party frames
// (`../uiVoiceStates.ts`).
import { closeVoiceStates, openVoiceStates, VOICE_CANARY, VOICE_STATES } from '../uiVoiceStates';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 373,
  inRun: true,
  open: (lab) => openVoiceStates(lab, false),
  close: closeVoiceStates,
  check: VOICE_STATES.check,
  pictures: VOICE_STATES.pictures,
  canary: caught(VOICE_CANARY),
};
export default STATE;
