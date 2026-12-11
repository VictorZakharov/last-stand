// The Trials' three sounds from Kenneth's own files (round 23: "no procedural versions"), played by core/samples.ts:
// drawn into the stone, its climax on the frame going dark (game/trialRise.ts); thrown out of it, its burst on the
// stone's burst (or his landing where there's none); and the way down the sunken stair and back up, its onset on the
// cut (game/trialsQuest.ts), where the heap's stones moving aside were heard before (rubble.ts's `down`, gone).
// Fetched while they may be wanted soon, let go after, never precached (their names begin `cave-`: scripts/pwa.ts).
import suckInUrl from '../../audio/sounds/cave-suck-in.mp3?url';
import comeOutUrl from '../../audio/sounds/cave-come-out.mp3?url';
import teleportUrl from '../../audio/sounds/cave-teleport.mp3?url';
import { G } from '../../state';
import { cutSample, playSample, readySample, releaseSample, type SampleDef, type SamplePlaying } from '../samples';

/** The three: each one's gain (its peak at the effects' master some 4 dB under the cave music's at the music's:
 *  their peaks -3.1, -6.0 and -24.5 dBFS as made, the teleport's brought up to the others') and the moment in it
 *  that's placed (s: the suck's climax, the burst's onset, the teleport's onset; read off each file's loudness by
 *  50 ms and `npm run music -- onsets`). */
export const WAY_SOUNDS = {
  suckIn: { id: 'cave-suck-in', url: suckInUrl, gain: 0.5, mark: 2.075 },
  comeOut: { id: 'cave-come-out', url: comeOutUrl, gain: 0.7, mark: 2.26 },
  teleport: { id: 'cave-teleport', url: teleportUrl, gain: 6, mark: 0.075 },
} satisfies Record<string, SampleDef>;
export type WaySound = keyof typeof WAY_SOUNDS;

/** For a harness (`lab waysound --canary`): every mark landed this much later than asked (s). */
export const WAY_SOUND_HOLD = { late: 0 };

/** A sound asked for: which, when its mark is to land on the game's clock (s), and whether it was heard (decoded). */
export interface WaySoundAsked { sound: WaySound; at: number; heard: boolean }
/** what was asked, the last few (for `lab waysound`) */
export const WAY_SOUNDS_ASKED: WaySoundAsked[] = [];
/** how many asks are kept */
const ASKS_KEPT = 16;

/** what of them plays now, to cut on a skip */
const playing = new Set<SamplePlaying>();

/** Each kept decoded while it may be wanted soon (`teleport`: the way down open, or he's below; `way`: he's below),
 *  let go otherwise. */
export function readyWaySounds(teleport: boolean, way: boolean): void {
  for (const [name, def] of Object.entries(WAY_SOUNDS) as [WaySound, SampleDef][]) {
    const wanted = name === 'teleport' ? teleport : way;
    if (wanted) readySample(def);
    else releaseSample(def);
  }
}

/** A sound played so its mark lands `markIn` s from now on the game's clock. */
export function playWaySound(sound: WaySound, markIn: number): void {
  const def = WAY_SOUNDS[sound], late = WAY_SOUND_HOLD.late;
  const heard = playSample(def, markIn + late);
  if (heard) {
    playing.add(heard);
    heard.source.addEventListener('ended', () => playing.delete(heard));
  }
  WAY_SOUNDS_ASKED.push({ sound, at: G.time + markIn + late, heard: heard !== null });
  if (WAY_SOUNDS_ASKED.length > ASKS_KEPT) WAY_SOUNDS_ASKED.shift();
}

/** Every one playing cut cleanly (a skip, the way cut short). */
export function cutWaySounds(): void {
  for (const heard of playing) cutSample(heard);
  playing.clear();
}

/** Whether one of them plays now and isn't cut (for `lab waysound`). */
export const waySoundsPlaying = (): number => [...playing].filter((heard) => !heard.cut).length;
