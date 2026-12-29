// Odo's recordings: how he delivers each line, his brow and smile where he leans on a word, and how he looks.
import { timedPose } from '../heroMouth';
import { said, type Said, type Take } from '../lips';
import type { Recording } from '../speech';

const takes = {
  enter1: [0.76, 0.62, 'warm'],
  enter2: [0.76, 0.62, 'wry'],
  enter3: [0.76, 0.62, 'warm'],
  enter4: [0.76, 0.62, 'proud'],
  enter5: [0.76, 0.62, 'amused'],
  enter6: [0.76, 0.62, 'curious'],
  idle1: [-0.66, -0.29, 'worried'],
  idle2: [-0.66, -0.29, 'cross'],
  idle3: [0.76, 0.62, 'wry'],
  idle4: [0.76, 0.62, 'glad'],
  idle5: [0.76, 0.62, 'wry'],
  idle6: [0.76, 0.62, 'thoughtful'],
  idle7: [-0.66, -0.29, 'afraid'],
  browse1: [0.76, 0.62, 'warm'],
  browse2: [0.76, 0.62, 'warm'],
  browse3: [0.76, 0.62, 'curious'],
  browse4: [0.76, 0.62, 'wistful'],
  browse5: [0.76, 0.62, 'proud'],
  browse6: [0.76, 0.62, 'warm'],
  gear1: [0.76, 0.35, 'curious'],
  gear2: [0.76, 0.35, 'calm'],
  gear3: [0.76, 0.35, 'thoughtful'],
  gear4: [0.76, 0.35, 'calm'],
  arrive1: [0.68, 0.59, 'wry'],
  arrive2: [0.68, 0.59, 'curious'],
  arrive3: [0.68, 0.59, 'wry'],
  hold1: [0.64, 0.62, 'warm'],
  hold2: [0.65, 0.52, 'warm'],
  leave1: [0.48, 0.62, 'warm'],
  leave2: [0.48, 0.62, 'worried'],
  leave3: [0.48, 0.62, 'warm'],
  deal1: [0.76, 0.62, 'warm'],
  deal2: [0.76, 0.62, 'proud'],
  deal3: [0.76, 0.62, 'amused'],
  start: [0.76, 0.62],
  sold: [-0.66, -0.29],
  ask: [0.76, 0.62],
  self: [0.76, 0.62],
  village: [0.76, 0.62],
  wares: [0.76, 0.62],
  chess: [0.76, 0.62],
  boardwhite: [0.76, 0.62, 'calm'],
  boardblack: [0.76, 0.62, 'thoughtful'],
  boardcheck: [0.76, 0.62, 'proud'],
  boardchecked: [-0.66, -0.29, 'surprised'],
  boardmate: [0.76, 0.62, 'proud'],
  boardlost: [-0.66, -0.29, 'surprised'],
  boardaccept: [0.55, 0.63, 'calm'],
  boarddecline: [0.83, 0.24, 'wry'],
  boardgoodbye: [0.62, 0.76, 'warm'],
  boarddraw: [0.76, 0.62, 'calm'],
  boardagain: [0.76, 0.62, 'curious'],
  boardbrilliant: [0.76, 0.62, 'surprised'],
  boardcastle: [0.76, 0.62, 'wry'],
  boardqueen: [-0.66, -0.29, 'afraid'],
  boardpromote: [0.76, 0.62, 'amused'],
  boardtake: [0.76, 0.62, 'wry'],
  boardtrade: [0.76, 0.62, 'calm'],
  boardresign: [0.76, 0.62, 'wistful'],
  busysoon: [0.76, 0.62, 'warm'],
  busyblades: [0.76, 0.4, 'proud'],
  busyleave: [0.62, 0.76, 'warm'],
} satisfies Record<string, Take>;

// The three errand recordings still use their original timed mouth cues.
const errand = {
  busysoon: [0.76, 0.62, '0m 16A 25m 34O 38e 44m 52x 66s 70i 84I 92s 110x 130m 136I 147u 153i 160e 164u 176s 187O 197e 204e 212I 222i 232x 246x'],
  busyblades: [0.76, 0.4, '0x 8u 13A 23s 37e 45m 52E 64i 78s 87f 94u 98E 111m 121s 130x 153f 169u 174E 182s 195f 200o 207m 214e 220f 228O 246u 264s 276x'],
  busyleave: [0.62, 0.76, '0x 6s 16E 26i 32f 37x 41s 46A 58m 63u 78s 87f 91u 94E 108m 122x 174m 181A 192i 200m 204e 209m 214O 224m 230x 236I 256x'],
} satisfies Record<string, Parameters<typeof timedPose>[0]>;

function delivery(line: OdoLine): Said {
  if (line === 'busysoon' || line === 'busyblades' || line === 'busyleave') {
    const pose = timedPose(errand[line]);
    return { pose: seconds => pose(seconds, 1), words: () => null };
  }
  return said('odo', line, takes[line]);
}

export type OdoLine = keyof typeof takes;
const urls = import.meta.glob<string>('./*.mp3', { eager: true, query: '?url', import: 'default' });
export const odoLines = Object.keys(takes) as OdoLine[];
export const recording = (line: OdoLine): Recording => ({
  url: urls[`./${line}.mp3`],
  mood: (takes[line] as Take)[2],
  said: delivery(line),
});
