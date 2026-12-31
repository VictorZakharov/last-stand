// A long list of recipients can outweigh a position report several times over.
// Keep one ordered list per sending socket. Wait for the relay's acknowledgement
// before relying on it, since the relay can drop a message over the rate limit.
const GROUP_RELAY = 6;
const MIN_SEATS = 8; // Short lists (including the seven nearest villagers) change often.

export class RelayTargets {
  version = 0;
  private ids: readonly string[] = [];
  private serial = 0;
  private ready = false;
  private waiting = 0;
  packed = false;

  get groups(): boolean { return this.version >= GROUP_RELAY; }

  reset(): void {
    this.ids = [];
    this.ready = this.packed = false;
  }

  saved(n: number | undefined, packed = false): void {
    if (n !== this.serial || !n || !this.ids.length) return;
    this.ready = true;
    this.packed = packed && this.version >= 7;
  }

  packet(ch: string, d: unknown, to?: string | readonly string[]) {
    if (to === undefined) return { ch, d };
    const world = ch === 'w' && this.version >= 7;
    if (!this.groups || typeof to === 'string' || to.length < (world ? 1 : MIN_SEATS)) return { ch, d, to };
    if (this.ids.length !== to.length || !this.ids.every((id, i) => id === to[i])) {
      this.ids = to.slice();
      this.ready = this.packed = false;
      this.waiting = 0;
      return { ch, d, to, saveTo: ++this.serial };
    }
    // Retry a dropped registration on an actual report. An outstanding ack stays valid.
    if (!this.ready && ++this.waiting === 20) {
      this.waiting = 0;
      return { ch, d, to, saveTo: this.serial };
    }
    // An explicit empty destination also reaches nobody on an older relay.
    return this.ready ? { ch, d, to: [], useTo: this.serial } : { ch, d, to };
  }
}
