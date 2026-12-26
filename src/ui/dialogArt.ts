// Standard dialogs use the same brasswork as Play together. Only the small
// strips and controls take atlas space, even on a full-screen panel.
import { binding, BRASS_BUTTONS } from './coopArt';
import { bevel, switchKey, switchTrack, titleSprigs } from './pauseArt';
import type { Sheet } from './kit/sheet';

export const DIALOG_ART: Sheet = [
  binding,
  ...BRASS_BUTTONS,
  { at: '.sm-title:not(.dead)', text: { color: '#ffe5ac',
    shadows: [{ x: 0, y: 2, blur: 3, color: '#090401' }] } },
];

// Only fixed, centred headings have a known clear space either side.
// A wrapped heading or a narrow window gets the lettering alone.
export function flanked(halfWidth: number) {
  return (_: Element, w: number, h: number) =>
    h > 52 || w < 2 * (halfWidth + h) ? null : titleSprigs(w, h, halfWidth);
}

/** A recessed selector. Keep the existing borders as space so the hit boxes stay put. */
export function brassSelector(at: string): Sheet {
  return [
    { at, paint: switchTrack, look: { fill: '#130d07', border: 'transparent', radius: 7 } },
    { at: `${at} button`, paint: switchKey, ring: () => '',
      look: { fill: 'transparent', border: 'transparent' }, text: { color: '#d9c6ac' } },
    { at: `${at} button.active`, text: { color: '#fff1bf' } },
  ];
}

// The notice board and Pause show the same keyboard, including painted skills.
export const KEYCAPS: Sheet = [
  { at: '.kb-key.on:not(.art)', paint: bevel, look: { fill: ['#34220d', '#100a04'], border: '#69421c',
    shadow: { blur: 4, color: '#b65a102e' } } },
];
