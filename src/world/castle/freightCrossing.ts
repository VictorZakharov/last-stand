// The pump to trough trip crosses a straight part of the road on the
// approach and the entire turning circle on the return. Give the first
// walker through the whole crossing, including the pause at the corner.
const stops = [26, 344] as const;
const clears = [46, 374] as const;

/** Reserve enough time for an uninterrupted round before each stop line.
 * A full yoke turns on the apron before coming clear of the cart. */
export function reserved(time: number, well: boolean): boolean {
  const lead = well ? 19 : 22;
  return time >= stops[0] - lead && time < clears[0] || time >= stops[1] - lead && time < clears[1];
}

/** The carrier can be held up by a visitor long after leaving the well.
 * The train yields outside his route. Neither waits for the other to move
 * first once he has reached either end. */
export class WaterCrossing {
  private occupied = false;
  private ramp = false;
  private pace = 1;
  private last = -1;

  observe(x: number, z: number, crossing: boolean, ramp = false): void {
    this.ramp = ramp;
    this.occupied = crossing && x < -19.6 && z < -7.5 && z > -22.5;
  }

  private slow = (shown: number, dt: number): number => {
    if (shown < this.last || shown > this.last + 1) this.pace = 1;
    this.last = shown;
    // A long run to the stable shares the entire incline. Stop the train
    // before it reaches the lower ward and release it on the empty return.
    const stop = this.ramp && shown <= 1 ? 1 : shown <= stops[0] ? stops[0] : stops[1];
    const left = stop - shown;
    if ((this.occupied || this.ramp) && left >= 0) {
      // Limit the speed to what can be stopped in the remaining distance.
      // A long frame must not coast through the stop line.
      this.pace = Math.min(1, Math.sqrt(2 * left), left / dt);
      if (left < 1e-6) this.pace = 0;
    } else this.pace = Math.min(1, this.pace + dt);
    return this.pace;
  };

  // A room switch freezes the worker on the road, even while indoor
  // deliveries advance. Only these two empty stretches of the schedule
  // require a stop. Never delay a receipt or meal that already happened.
  readonly brake = Object.assign(this.slow, {
    rejoin: (time: number) => {
      this.pace = 1;
      if (this.ramp && time >= 1 && time < clears[0]) {
        this.pace = 0;
        return this.last = 1;
      }
      if (this.occupied || this.ramp) for (let i = 0; i < stops.length; i++) {
        if (time < stops[i] || time >= clears[i]) continue;
        this.pace = 0;
        return this.last = stops[i];
      }
      return time;
    },
  });
}
