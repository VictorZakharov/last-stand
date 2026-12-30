// Highwarden's large map drawn off the page (sheet.ts asks for it, ui/sheetTold.ts).
import { answerWith } from '../../../ui/sheetTold';
import type { KeepPlace } from './keepFloors';
import type { WardAsk } from './sheet';
import { highwarden } from './sheetPaint';

self.onmessage = ({ data }: MessageEvent<WardAsk>) => {
  answerWith(data, (floor) => highwarden(data.lamps, floor && { ...floor, place: data.place as KeepPlace }));
};
