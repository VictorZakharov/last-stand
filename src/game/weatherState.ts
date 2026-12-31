// One outdoor clock. Loading a room or crossing the gate never starts the shower over.
// Lights respond before drops arrive. Wet stone dries much more slowly than the sky clears.
const ease = (v: number) => v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v);
export class WeatherState {
  time = 0;
  rain = 0;
  gust = 0;
  flash = 0;
  wet = 0;
  cloud = 0;
  shelter = false;
  driving = false;
  private stormWet = 0;
  private next = 0;
  sample() { return { time: this.time, wet: this.stormWet, next: this.next }; }
  // The clock supplies ordinary showers. A passing squall can intensify
  // them, but only one layer draws the drops. Never feed a local preview
  // back into the synchronised wetting and drying cycle.
  forecast(sky: { rain: number; wet: number; cloud: number }, manual: boolean) {
    if (manual) {
      this.rain = sky.rain;
      this.wet = sky.wet;
      this.cloud = sky.cloud;
      this.shelter = sky.rain > 0.1;
      this.driving = false;
      this.gust = this.flash = 0;
      return;
    }
    this.driving = this.rain > sky.rain;
    this.rain = Math.max(sky.rain, this.rain);
    this.wet = Math.max(sky.wet, this.wet);
    this.cloud = Math.max(sky.cloud, this.cloud);
    this.shelter ||= sky.rain > 0.1;
  }
  restore(data: unknown) {
    const stamp = data as ReturnType<WeatherState['sample']>;
    if (!stamp || !Number.isFinite(stamp.time) || stamp.time < 0 ||
        !Number.isFinite(stamp.next) || !Number.isFinite(stamp.wet)) return;
    this.time = stamp.time;
    this.stormWet = Math.max(0, Math.min(1, stamp.wet));
    this.next = stamp.next;
    this.step(0, true);
  }
  step(dt: number, reduce: boolean) {
    const t = this.time += dt, cycle = Math.floor(t / 540);
    const heavy = cycle % 3 !== 1;
    const start = 155 + 35 * Math.sin(3.82 * cycle);
    const at = t % 540 - start, end = heavy ? 148 : 80;
    this.cloud = ease((at + 28) / 27) * ease((end + 26 - at) / 36);
    this.shelter = at >= -4 && at < end + 4;
    const squall = Math.sin(t * 0.71) * 0.19 + Math.sin(t * 1.49) * 0.11;
    this.gust = this.cloud * (0.5 + squall + 0.18 * Math.cos(t * 0.18)) * (cycle % 2 ? -1 : 1);
    this.rain = ease(at / 9) * ease((end - at) / 19) * (heavy ? 0.88 : 0.37) * (1 + squall * 0.43);
    this.stormWet += (Math.min(1, this.rain * 1.8) - this.stormWet) * (1 - Math.exp(-dt / (this.rain ? 12 : 54)));
    if (this.stormWet < 0.001 && !this.rain) this.stormWet = 0;
    this.wet = this.stormWet;
    this.driving = this.rain > 0;
    this.flash *= Math.exp(-dt * 6);
    if (reduce || this.flash < 0.001) this.flash = 0;
    if (!heavy || at < 11 || at >= end - 16 || t < this.next) return false;
    this.next = t + 12 + 7 * (1 + Math.sin(t * 0.89));
    if (!reduce) this.flash = 1;
    return true;
  }
}

export const weather = new WeatherState();
