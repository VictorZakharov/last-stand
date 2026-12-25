// A room's big picture kept on the GPU only while the room is shown (the library's chart and its bestiary plate, some
// 11 MB between them): let go of as the room is left, and handed over again as it's next shown.
import type { Texture } from '../engine/api/index.ts';

const gone = new WeakSet<Texture>();

/** `map` let go of on the GPU. Its version stands: moved here, the engine looked at its material on its next frame,
 *  shown or not (`Draws.frame` visits what's told changed), and handed the picture straight back (`lab knownlands`). */
export function letMapGo(map: Texture | null | undefined): void {
  if (!map) return;
  map.dispose();
  gone.add(map);
}

/** `map` handed over again as it's next drawn, if it was let go (a material asks for its map again only as the map's
 *  version moves: let go alone, the chart came back blank). */
export function mapAgain(map: Texture | null | undefined): void {
  if (map && gone.delete(map)) map.needsUpdate = true;
}
