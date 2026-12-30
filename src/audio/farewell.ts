// A goodbye belongs to the room being left, even if the player lets go of the door.
import { offDuty, onErrand } from '../chess/villagers';
import { on } from '../events';
import { HOLD_TO_USE, holdShare, objectNear } from '../game/village';
import { G } from '../state';
import { recording as bertram } from './bertram/poses';
import { recording as hollis } from './hollis';
import { recording as odo } from './odo/poses';
import { busyGoodbye, saysGoodbye } from './odo';
import { hush, lineBag, playVoice, prepareVoice, type Recording } from './speech';

const farewells = () => ({
  walk: lineBag('leave1', 'leave2', 'leave3'),
  hold: lineBag('hold1', 'hold2'),
});
const voices = {
  merchant: { ...farewells(), villager: 'odo', speaker: 'odo', recording: odo },
  tavern: { ...farewells(), villager: 'bertram', speaker: 'bertram', recording: bertram },
  library: { ...farewells(), villager: 'hollis', speaker: 'scholar', recording: hollis },
} as const;

/** A short goodbye at the table. Door playback is suppressed while the host walks back. */
export function leaveBoard(room: keyof typeof voices): void {
  const { speaker, recording } = voices[room];
  playVoice(speaker, 'chess', recording('leave1'));
}

let departing = false;
let shorts: { abort: AbortController; hold1: Recording; hold2: Recording } | null = null;
on('roomShown', room => {
  departing = false;
  shorts?.abort.abort();
  shorts = null;
  if (room !== 'merchant' && room !== 'tavern' && room !== 'library') return;
  const { recording } = voices[room];
  const abort = new AbortController();
  shorts = {
    abort,
    hold1: prepareVoice(recording('hold1'), abort.signal),
    hold2: prepareVoice(recording('hold2'), abort.signal),
  };
});

// Check after decode. Leave a frame and some audio scheduling headroom on a cold load.
const fitsHold = (duration: number) => duration + 0.08 <= HOLD_TO_USE * (1 - holdShare());

/** Stay quiet after the first goodbye until the hero moves out of reach. */
export function stepFarewell(playing: boolean): boolean {
  const room = G.arena.room;
  if (room !== 'merchant' && room !== 'tavern' && room !== 'library') return false;
  const door = objectNear();
  const atDoor = door?.use === 'leave' && door.room === room;
  if (!atDoor) departing = false;
  const voice = voices[room];
  // (at an errand of his own, Odo with his crate of swords: he has a goodbye for that alone, or none)
  const errand = onErrand(voice.villager) ? busyGoodbye() : undefined;
  if (playing || offDuty(voice.villager) || (errand === null && !departing)) {
    hush('farewell');
    return false;
  }
  if (departing || !atDoor) return departing;
  // The stand is 0.8 m away. A hold also works from the door's full reach.
  const { x, z } = G.player.pos;
  const holding = holdShare() > 0;
  if (!holding && Math.hypot(x - door.at[0], z - door.at[1]) > 0.95) return false;
  departing = true;
  if (errand) {
    playVoice('odo', 'farewell', { ...odo(errand), lasts: true });
    saysGoodbye(errand);
  }
  else if (holding) {
    const id = voice.hold();
    const line = shorts?.[id] ?? voice.recording(id);
    playVoice(voice.speaker, 'farewell', { ...line, fits: fitsHold });
  } else playVoice(voice.speaker, 'farewell', voice.recording(voice.walk()));
  return true;
}
