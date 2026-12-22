// Painted skill icons (`skillArt/<impl>.webp`, 384 px square: the largest slot, a tablet's touch attack button, is
// 125 css px, a phone's 93 at three to three and a half device pixels each). A skill without a picture shows its
// glyph (`SkillDef.icon`) instead. Every picture is fetched and decoded at boot, so a class switch shows them at once.
import type { SkillDef } from '../types';

const ART: Record<string, string> = {};
for (const [path, url] of Object.entries(import.meta.glob<string>('./skillArt/*.webp', { eager: true, query: '?url', import: 'default' }))) {
  ART[path.slice(path.lastIndexOf('/') + 1, -'.webp'.length)] = url;
}
const PICTURES = new Map<string, HTMLImageElement>();
/** Pre-scaled CPU canvases (`128x128`, `willReadFrequently: true`) baked as each `.webp` finishes loading under the
 *  loading screen: drawing a `384x384` `HTMLImageElement` onto `AtlasRows`'s CPU canvas for the first time forced a
 *  software decode+resample of ~1.6 ms per icon (9.6 ms across 6 Warrior slots on a first style switch). */
export const BAKED_ART_PX = 128;
const BAKED = new Map<string, HTMLCanvasElement>();

function bakeArt(url: string, im: HTMLImageElement): void {
  if (BAKED.has(url) || !im.naturalWidth || !im.naturalHeight) return;
  const canvas = document.createElement('canvas');
  canvas.width = BAKED_ART_PX;
  canvas.height = BAKED_ART_PX;
  const c = canvas.getContext('2d', { willReadFrequently: true });
  if (!c) return;
  const fit = Math.max(BAKED_ART_PX / im.naturalWidth, BAKED_ART_PX / im.naturalHeight);
  const w = im.naturalWidth * fit;
  const h = im.naturalHeight * fit;
  c.drawImage(im, (BAKED_ART_PX - w) / 2, (BAKED_ART_PX - h) / 2, w, h);
  BAKED.set(url, canvas);
}

for (const url of Object.values(ART)) {
  const im = new Image();
  im.decoding = 'async';
  im.addEventListener('load', () => bakeArt(url, im), { once: true });
  im.src = url;
  // (kick off off-thread decode at boot so icons are ready before the first style swap)
  if (typeof im.decode === 'function') void im.decode().then(() => bakeArt(url, im), () => {});
  PICTURES.set(url, im);
}

/** The picture fetched at boot for the art at `url` (the engine's skill bar paints it: ui/slotFace.ts). */
export const artPicture = (url: string): HTMLImageElement | undefined => PICTURES.get(url);

/** Pre-scaled CPU canvas for `url` (ready once loaded during boot; used up to `BAKED_ART_PX` px). */
export const artBaked = (url: string): HTMLCanvasElement | undefined => BAKED.get(url);

/** the skill's painted icon, if it has one */
export const skillArt = (def: SkillDef): string | undefined =>
  ART[def.impl === 'nockShot' && def.burn ? 'emberArrow' : def.impl];

/** A skill's icon as an inline element: its picture, else its glyph in its colour (the key and mouse diagrams). */
export function skillIconHTML(def: SkillDef): string {
  const art = skillArt(def);
  return art ? `<i class="art" style="background-image:url('${art}')"></i>` : `<i>${def.icon.glyph}</i>`;
}
