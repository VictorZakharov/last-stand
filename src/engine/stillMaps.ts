// A point light takes six faces of the atlas. Keep unneeded faces until another
// light actually needs their slot. Only a completed bake can be selected again.
export interface StillMap<T> {
  light: T;
  reach: number;
  key: string;
  slot: number;
  drawn: boolean;
  pending: boolean;
}

export class StillMaps<T> {
  private slots: StillMap<T>[] = [];
  private active: StillMap<T>[] = [];

  /** Reserve every hit before any eviction. The front of slots is the least
   *  recently used. Physical slot numbers stay fixed when the order changes. */
  select(requests: Pick<StillMap<T>, 'light' | 'reach' | 'key'>[], capacity: number): StillMap<T>[] {
    if (requests.length > capacity) throw new Error('too many static shadows');
    const idle = this.slots.slice();
    const matches = requests.map(({ light }) => {
      const i = idle.findIndex(map => map.light === light);
      return i < 0 ? undefined : idle.splice(i, 1)[0];
    });
    let size = this.slots.length;
    this.active = requests.map(({ light, reach, key }, i) => {
      const match = matches[i];
      const hit = !!match?.drawn && !match.pending && match.reach === reach && match.key === key;
      const slot = match?.slot ?? (size < capacity ? size++ : idle.shift()!.slot);
      // Keep the last map while refreshing a prop in the active scene. A map
      // reclaimed from another place must be current before it can be sampled.
      const drawn = hit || (!!match?.drawn && match.reach === reach && this.active.includes(match));
      return { light, reach, key, slot, drawn, pending: !hit };
    });
    this.slots = idle.concat(this.active);
    return this.active;
  }
}
