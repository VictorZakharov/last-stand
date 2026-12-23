// A material's maps told apart by the pictures their ids name, not by their ids alone: a map painted after it was
// handed over is handed over again and its old picture dropped, and the engine gives the new one the first free id,
// often the old one's (`Maps.handedGen`). A material made with the old picture draws with it till it's made again.
import type { Maps } from './maps';

/** The generations of a list of map ids as a material was sent with them. */
export class HandedAs {
  private gens: Uint32Array;
  /** how many pictures had been handed over in all as the list was last found as sent (`Maps.handedOver`) */
  private over = -1;

  /** `ids`: the entry's own list, written in place as it's sent again; `volumeAt`: its place that's a volume's id,
   *  no map's */
  constructor(private ids: Uint32Array, maps: Maps, private volumeAt = -1) {
    this.gens = new Uint32Array(ids.length);
    this.keep(maps);
  }

  /** The list as it stands now is what the material is sent with. */
  keep(maps: Maps): void {
    for (let i = 0; i < this.ids.length; i++) this.gens[i] = this.genOf(this.ids[i], i, maps);
    this.over = maps.handedOver;
  }

  /** Whether `now` names the pictures the material was sent with. */
  same(now: Uint32Array, maps: Maps): boolean {
    for (let i = 0; i < this.ids.length; i++) if (now[i] !== this.ids[i]) return false;
    // (nothing handed over since: a fight's foes come through here by the thousand a frame)
    if (this.over === maps.handedOver) return true;
    for (let i = 0; i < this.ids.length; i++) if (this.genOf(now[i], i, maps) !== this.gens[i]) return false;
    this.over = maps.handedOver;
    return true;
  }

  private genOf(id: number, at: number, maps: Maps): number { return at === this.volumeAt ? 0 : maps.handedGen(id); }
}
