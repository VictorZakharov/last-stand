// Litres in a rectangular trough. The sloping stream has a finite flight
// time. Only count what actually lands, including the final falling tail.
export const PAIL_LITRES = 11.8;
export function landed(phase: number) {
  return Math.max(0, Math.min(1, (phase - 0.333) / 0.325));
}

export class WaterLevel {
  litres: number;
  private previous = [0, 0];
  readonly capacity: number;
  readonly use: number;
  constructor(capacity: number, use: number, initial: number) {
    this.capacity = capacity;
    this.use = use;
    this.litres = initial;
  }

  draw(dt: number) {
    this.litres = Math.max(0, this.litres - Math.max(0, dt) * this.use);
  }

  pour(side: number, phase: number) {
    const k = side > 0 ? 1 : 0;
    const now = landed(phase);
    const added = PAIL_LITRES * Math.max(0, now - this.previous[k]);
    this.previous[k] = now;
    this.litres = Math.min(this.capacity, this.litres + added);
  }
}
