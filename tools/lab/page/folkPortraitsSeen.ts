// tools/lab `talk`'s look at the folk's portraits as their cards show them
// (src/ui/guide/folkPortraits.ts): each made as
// the game makes it, pictured side by side, and its colour read over the oval's middle, where his face is: how
// saturated it is and how much of it is blown to white, each held to the other folk's (from play, of Bertram's: "looks
// oversaturated or burnt: orange skin and hair, blown-out highlights, flat"). Its canary burns a picture's colours.
import type { Lab, Pictured, Tile } from './lab';
import { portrait } from '../../../src/ui/guide/portraits';
import type { FolkId } from '../../../src/ui/guide/folkPortraits';
import { portraitWaited } from './uiTalk';

/** how far over the other folk's a portrait's saturation may go (times the most coloured of theirs: against their mean,
 *  Hollis's white beard had Bertram's red one read as burnt), and the most of its middle that may be blown (a share of
 *  its pixels with a channel at `BLOWN` or over) */
export const PORTRAIT_LOOK_MOST = { saturation: 1.35, blown: 0.05 };
/** a channel this near white is blown (of 1) */
const BLOWN = 0.97;
/** the share of the picture's width and height read round its middle: his face */
const MIDDLE = 0.5;
/** the darkest a pixel read for its saturation may be (of 1): the dark backdrop's are any colour */
const LIT = 0.12;

/** A portrait's colour over its middle. */
export interface PortraitLook { saturation: number; blown: number; light: number }

/** Each of `folk`'s portraits made, read and pictured; `burnt`: the canary's, one picture's colours burnt first. */
export async function portraitsSeen(
  lab: Lab,
  folk: ReadonlyArray<readonly [FolkId, string]>,
  burnt: FolkId | null = null
): Promise<{ lines: string[]; problems: string[]; moment: Pictured }> {
  const looks = new Map<FolkId, PortraitLook>(),
    tiles: Tile[] = [];
  for (const [id] of folk) {
    await portraitWaited(lab, id);
    const picture = await portrait(id);
    if (!picture) continue;
    const seen = id === burnt ? burntCopy(picture) : picture;
    looks.set(id, lookOf(seen));
    tiles.push({ view: id, png: seen.toDataURL('image/png'), width: seen.width, height: seen.height });
  }
  const lines: string[] = [], problems: string[] = [];
  for (const [id, name] of folk) {
    const look = looks.get(id);
    if (!look) {
      problems.push(`${name}'s portrait was never made`);
      continue;
    }
    const usual = Math.max(0, ...[...looks].filter(([other]) => other !== id).map(([, seen]) => seen.saturation));
    const times = usual ? look.saturation / usual : 1;
    lines.push(`${name}'s portrait: saturation ${look.saturation.toFixed(2)} (${times.toFixed(2)}x the others'), `
      + `${(look.blown * 100).toFixed(1)}% blown, light ${look.light.toFixed(2)}`);
    if (times > PORTRAIT_LOOK_MOST.saturation) {
      problems.push(
        `${name}'s portrait is ${times.toFixed(2)}x as saturated as the others' (at most ` +
        `${PORTRAIT_LOOK_MOST.saturation})`
      );
    }
    if (look.blown > PORTRAIT_LOOK_MOST.blown) {
      problems.push(
        `${name}'s portrait is ${(look.blown * 100).toFixed(1)}% blown (at most ${PORTRAIT_LOOK_MOST.blown * 100}%)`
      );
    }
  }
  const moment = { label: 'talk-folk-portraits', tiles, notes: ['the folk\'s portraits as their cards show them'] };
  return { lines, problems, moment };
}

/** `picture`'s middle read: its lit pixels' mean saturation (HSV's), the share blown, the mean light */
function lookOf(picture: HTMLCanvasElement): PortraitLook {
  const width = Math.round(picture.width * MIDDLE), height = Math.round(picture.height * MIDDLE);
  const left = Math.round((picture.width - width) / 2), top = Math.round((picture.height - height) / 2);
  const data = picture.getContext('2d')!.getImageData(left, top, width, height).data;
  let saturation = 0, lit = 0, blown = 0, light = 0;
  const count = width * height;
  for (let i = 0; i < data.length; i += 4) {
    const most = Math.max(data[i], data[i + 1], data[i + 2]) / 255;
    const least = Math.min(data[i], data[i + 1], data[i + 2]) / 255;
    light += most;
    if (most >= BLOWN) blown++;
    if (most < LIT) continue;
    saturation += (most - least) / most;
    lit++;
  }
  return { saturation: lit ? saturation / lit : 0, blown: blown / count, light: light / count };
}

/** the canary's: a copy of `picture` with its colours pushed and brightened, as a burnt picture is */
function burntCopy(picture: HTMLCanvasElement): HTMLCanvasElement {
  const copy = document.createElement('canvas');
  copy.width = picture.width;
  copy.height = picture.height;
  const context = copy.getContext('2d')!;
  context.filter = 'saturate(2.2) brightness(1.5)';
  context.drawImage(picture, 0, 0);
  return copy;
}
