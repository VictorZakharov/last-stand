import { CRIES, type WagonCry } from '../data/wagonSpeech.ts';

/** One warning per encounter. Keep the pause after each shout, even when
 * two looters land blows together. Only actual defeat interrupts a line. */
export class WagonAlarm {
  private warned = false;
  private pleaded = false;
  private urgent = false;
  private quiet = 0;
  alarm?: WagonCry;
  elapsed = 0;
  hero = { x: 0, z: 0 };
  private initial: number;
  constructor(initial: number) { this.initial = initial; }

  /** A scout can trigger the next band before the last shout has ended. */
  nextRaid(health: number) {
    this.initial = health;
    this.warned = this.pleaded = this.urgent = false;
  }

  step(dt: number, health: number, threat: number, archer: boolean, failed: boolean, fighting = true) {
    this.elapsed += dt;
    this.quiet -= dt;
    if (failed) {
      if (this.alarm !== 'lost') this.call('lost');
      return;
    }
    if (this.alarm && this.elapsed >= CRIES[this.alarm].end) this.alarm = undefined;
    if (!fighting || this.quiet > 0) return;
    if (!this.warned && threat < 16) {
      this.warned = true;
      this.call(archer ? 'archers' : 'bandits');
    } else if (health < this.initial && health <= 32 && !this.urgent) {
      this.urgent = this.pleaded = true;
      this.call('hold');
    } else if (health < this.initial && !this.pleaded) {
      this.pleaded = true;
      this.call('please');
    }
  }

  private call(line: WagonCry) {
    this.alarm = line;
    this.elapsed = 0;
    this.quiet = CRIES[line].end + 1.55;
  }
}
