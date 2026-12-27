// The foes' painted cards (`foeCards/foe-card-<foe>.webp`, 256 by 208: `npm run foes:cards`), as a Versus mob player
// picks them by (screens/warband). Each is fetched as a card first asks for it, never at boot: most games never play
// Versus (the worker leaves `foe-` files out of its install too, scripts/pwa.ts).
import type { EnemyId } from '../data/enemies';

const URLS = import.meta.glob<string>('./foeCards/*.webp', { eager: true, query: '?url&no-inline', import: 'default' });
const urlOf = (id: EnemyId): string | undefined => URLS[`./foeCards/foe-card-${id}.webp`];
const asked = new Map<EnemyId, HTMLImageElement>();

/** Foe `id`'s painting, asked for the first time it's wanted (null until it's here, or where it never comes). */
export function foeCard(id: EnemyId): HTMLImageElement | null {
  let picture = asked.get(id);
  if (!picture) {
    picture = new Image();
    picture.decoding = 'async';
    const url = urlOf(id);
    if (url) picture.src = url;
    asked.set(id, picture);
  }
  return picture.complete && picture.naturalWidth > 0 ? picture : null;
}
