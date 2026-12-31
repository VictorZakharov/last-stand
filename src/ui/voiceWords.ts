// What the party frames say of voice (`voiceControls.ts` draws it): each cell's mark, caption and name for a screen
// reader, and the words beside the player's own card, for every way voice can stand. Words alone, no drawing, so the
// tests read every state. A state is never said by its colour alone: each has a mark and a caption of its own.
import type { VoicePartner, VoiceState, VoiceTrouble } from '../net/voice';

export type VoiceMark = 'mic' | 'micOff' | 'wave' | 'wait' | 'speaker' | 'speakerOff' | 'away' | 'broken' | 'leave';
/** quiet: nothing to press or nobody there; ready: takes a press; live: sound goes through; off: silenced, or wrong */
export type VoiceTone = 'quiet' | 'ready' | 'live' | 'off';
export interface CellWords {
  mark: VoiceMark; caption: string; tone: VoiceTone;
  /** what a press does, for a screen reader, and the tip's two lines (what is so, what a press does) */
  label: string; tip: string;
  /** a switch's state for a screen reader; none: it's no switch */
  pressed?: boolean;
  /** nothing to press now */
  still?: boolean;
}
export interface SideWords { title: string; text: string; /** kept up till it changes; else it fades */ stays?: boolean }

/** Names as a sentence has them: "Ava", "Ava and Ben", "Ava, Ben and Cy". */
export function namesOf(tags: string[]): string {
  if (tags.length < 2) return tags[0] ?? '';
  return `${tags.slice(0, -1).join(', ')} and ${tags[tags.length - 1]}`;
}

const connected = (state: VoiceState): string[] =>
  state.partners.filter((p) => p.state === 'on').map((p) => p.tag);

/** The player's own cell. */
export function ownCell(state: VoiceState): CellWords {
  if (state.phase === 'connecting' || state.phase === 'asking') {
    return { mark: 'wait', caption: 'Cancel', tone: 'ready', label: 'Cancel joining voice',
      tip: 'Joining voice. Your mic is not open yet.' };
  }
  if (state.phase === 'off') {
    const again = state.trouble !== null;
    return { mark: again ? 'broken' : 'mic', caption: again ? 'Retry' : 'Join', tone: again ? 'off' : 'ready',
      label: again ? 'Try voice again' : 'Join party voice and open your microphone',
      tip: 'Your mic is off. Join to talk with your party.' };
  }
  if (!state.open) {
    return { mark: 'micOff', caption: 'Mic off', tone: 'off', label: 'Turn your microphone on', pressed: true,
      tip: 'No one can hear you. Click to turn your mic on.' };
  }
  const heard = namesOf(connected(state));
  return { mark: state.talking ? 'wave' : 'mic', caption: state.talking ? 'Talking' : 'Mic on', tone: 'live',
    label: 'Turn your microphone off', pressed: false,
    tip: `${heard ? `Your mic is on for ${heard}.` : 'Your mic is on. No one else is in voice yet.'} Click to turn it off.` };
}

/** A teammate's cell; null: nothing to say of them (nobody of the party is in voice). */
export function partnerCell(partner: VoicePartner, state: VoiceState): CellWords | null {
  const { tag } = partner;
  if (partner.state === 'out') {
    if (state.phase !== 'live') return null;
    return { mark: 'away', caption: 'Not in', tone: 'quiet', label: `${tag} is not in voice`, still: true,
      tip: `${tag} is not in voice, so you can't hear each other.` };
  }
  if (state.phase !== 'live') {
    return { mark: 'speaker', caption: 'In voice', tone: 'ready', label: `${tag} is in voice`, still: true,
      tip: `${tag} is in voice. Join to talk together.` };
  }
  if (partner.state === 'lost') {
    return { mark: 'broken', caption: 'Lost', tone: 'off', label: `The voice connection to ${tag} was lost`,
      still: true, tip: `The connection to ${tag} was lost. Leave voice and join again to retry.` };
  }
  if (partner.muted) {
    return { mark: 'speakerOff', caption: 'Muted', tone: 'off', label: `Unmute ${tag}`, pressed: true,
      tip: `You muted ${tag}, for yourself only. Click to hear them again.` };
  }
  if (partner.state === 'connecting') {
    return { mark: 'wait', caption: 'Joining', tone: 'quiet', label: `${tag} is joining voice`, still: true,
      tip: `Connecting you and ${tag}.` };
  }
  // (heard, their mic is on: the word that they opened it comes after the sound)
  if (partner.quiet && !partner.talking) {
    return { mark: 'micOff', caption: 'Mic off', tone: 'quiet', label: `${tag}'s mic is off. Mute ${tag}`,
      pressed: false, tip: `${tag} turned their own mic off. They still hear you.` };
  }
  return { mark: partner.talking ? 'wave' : 'speaker', caption: partner.talking ? 'Talking' : 'On', tone: 'live',
    label: `Mute ${tag}`, pressed: false, tip: `You and ${tag} are connected. Click to mute them, for yourself only.` };
}

/** Why voice stopped, and what to do about it. */
export const TROUBLES: Record<VoiceTrouble, SideWords> = {
  blocked: { title: 'Microphone blocked', text: 'Allow the microphone for this site in your browser, then Retry.' },
  nomic: { title: 'No microphone found', text: 'Plug one in or turn it on, then Retry.' },
  busy: { title: 'Microphone is busy', text: 'Another program may be using it. Close that, then Retry.' },
  relay: { title: 'Voice is not available', text: 'This server has no voice service right now. Your mic stayed off.' },
  unsupported: { title: 'Voice can’t run here', text: 'This browser has no voice support. Try another one.' },
  lost: { title: 'Voice connection lost', text: 'Your mic is off. Retry to join again.' },
  hidden: { title: 'Your mic was turned off', text: 'Voice stops when the game is hidden. Retry to join again.' },
  party: { title: 'Someone new joined', text: 'Your mic was turned off so they can’t listen in unseen. Retry to rejoin.' },
  ended: { title: 'Voice time is up', text: 'It ends after 14 minutes. Your mic is off. Retry to go on.' },
};

/** The words beside the player's card; null: none. `fresh`: this player has never joined voice; `touch`: they tap. */
export function sideWords(state: VoiceState, fresh: boolean, touch: boolean): SideWords | null {
  const press = touch ? 'Tap' : 'Click';
  if (state.phase === 'connecting') return { title: 'Joining voice', text: 'Your mic is not open yet.', stays: true };
  if (state.phase === 'asking') {
    return { title: 'Allow your microphone', text: 'Your browser is asking. Voice starts once you allow it.', stays: true };
  }
  const present = state.partners.filter((p) => p.state !== 'out').map((p) => p.tag);
  if (state.phase === 'off') {
    if (state.trouble) return TROUBLES[state.trouble];
    if (present.length) {
      return { title: `${namesOf(present)} ${present.length > 1 ? 'are' : 'is'} in voice`,
        text: `${press} Join to talk. Your mic opens only then.` };
    }
    return fresh ? { title: 'Talk with your party', text: `${press} Join to open your mic. It stays off until you do.` }
      : null;
  }
  if (!state.open) return { title: 'Your mic is off', text: 'No one can hear you. You still hear the others.' };
  const heard = connected(state);
  if (!heard.length) {
    return { title: 'Your mic is on', text: present.length ? `Connecting to ${namesOf(present)}.`
      : 'No one else is in voice yet.' };
  }
  return { title: 'Your mic is on', text: `${namesOf(heard)} can hear you.` };
}
