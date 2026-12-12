// The emotes' pictures (#993): a small figure in each pose, stroked in the wheel's gold, drawn as inline SVG
// paths (nothing downloaded). One 48 by 48 box each: a head, a back, two arms and two legs, the arms and legs
// bent as the emote bends them, with a few strokes of air round the wave, the cheer and the clap.
import type { EmoteId } from '../../../data/emotes';

/** the strokes of one figure's limbs and back, drawn on the same trunk (24, 16 to 31) unless the pose moves it */
const FIGURE = {
  head: '<circle cx="24" cy="9" r="4.6"/>',
  stand: '<path d="M24 14.5V30M24 30L19 44M24 30L29 44"/>',
};

/** each emote's figure: the SVG's inside, in a 48 by 48 view box */
const BODIES: Record<EmoteId, string> = {
  // (the right arm up and bent, the hand open beside the head, three strokes of air by it; the other arm hanging)
  wave: `${FIGURE.head}${FIGURE.stand}<path d="M24 19L17 28M24 19L33 17L35 7"/>`
    + '<path d="M39 8Q42 11 40 15M42 5Q46 10 43 17" class="air"/>',
  // (both arms thrown up in a V, a fist at the end of each, and the back arched a little)
  cheer: `${FIGURE.head}${FIGURE.stand}<path d="M24 19L15 11L13 4M24 19L33 11L35 4"/>`
    + '<path d="M9 8L7 5M39 8L41 5M24 1V-1" class="air"/>',
  // (the arms bent before the chest, the palms meeting, strokes of air at the clap)
  clap: `${FIGURE.head}${FIGURE.stand}<path d="M24 19L17 25L23 23M24 19L31 25L25 23"/>`
    + '<path d="M24 14V12M17 16L15 14M31 16L33 14" class="air"/>',
  // (leaning, one arm up and one down, one knee lifted: a step of a dance)
  dance: '<circle cx="26" cy="9" r="4.6"/><path d="M25 14.5L23 30M23 30L16 38L12 44M23 30L31 36L33 44"/>'
    + '<path d="M25 19L33 12L37 6M25 19L15 24L11 31"/><path d="M5 12Q8 16 6 21" class="air"/>',
  // (sat on the ground, knees up, hands on them)
  sit: '<circle cx="20" cy="12" r="4.6"/><path d="M20 17L21 32L36 32L36 44M21 32L29 24M21 21L30 28"/>'
    + '<path d="M4 44H44" class="air"/>',
};

/** The SVG markup of emote `id`'s picture (a class `em-icon`, painted by `_emotes.scss`). */
export const emoteIcon = (id: EmoteId): string =>
  `<svg class="em-icon" width="40" height="40" viewBox="0 0 48 48" aria-hidden="true">${BODIES[id]}</svg>`;

/** The wheel's ring: its outer and inner rims and a tick between each pair of slices (`count` of them, the first
 *  at the top), drawn behind the slices as one picture, `size` px (its view box is 200 by 200). */
export function ringMarkup(count: number): string {
  const ticks: string[] = [];
  for (let i = 0; i < count; i++) {
    const a = ((i + 0.5) / count) * Math.PI * 2 - Math.PI / 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    ticks.push(`<path d="M${(100 + 44 * c).toFixed(1)} ${(100 + 44 * s).toFixed(1)}L${(100 + 98 * c).toFixed(1)} ${(100 + 98 * s).toFixed(1)}"/>`);
  }
  return '<svg class="em-ring" width="200" height="200" viewBox="0 0 200 200" aria-hidden="true">'
    + '<circle cx="100" cy="100" r="99" class="rim"/><circle cx="100" cy="100" r="41" class="rim"/>'
    + `<g class="tick">${ticks.join('')}</g></svg>`;
}
