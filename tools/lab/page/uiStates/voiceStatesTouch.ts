// `lab ui`'s `voiceStatesTouch` state (`../uiKit.ts` `Steps`): every way party voice can stand in touch mode
// (`../uiVoiceStates.ts`).
import { closeVoiceStates, openVoiceStates, VOICE_CANARY, VOICE_STATES } from '../uiVoiceStates';
import { caught } from '../uiKit';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 543,
  inRun: true,
  open: (lab) => openVoiceStates(lab, true),
  close: closeVoiceStates,
  check: VOICE_STATES.check,
  pictures: VOICE_STATES.pictures,
  canary: caught(VOICE_CANARY),
};
export default STATE;
