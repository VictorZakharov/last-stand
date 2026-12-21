// The pools an effect's rings, discs and pillars are drawn from (fx/effects.ts), with nothing to draw: an effect takes
// its place in one, moves it and gives it back.
export class AdditivePool {
  constructor(_drawn: unknown) {}
  alloc(): { slot: number } { return { slot: 0 }; }
  set(): void {}
  free(): void {}
  flush(): void {}
  clear(): void {}
}
