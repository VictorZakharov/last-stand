// Only plain pipeline hints may run late. An actual draw always asks for its pipeline
// itself. Uploads, variant switches, retained passes and explicit barriers are ordered.
import type { Message } from './operations';

export class Preparation {
  private readonly hints = new Map<number, Message>();
  private deadline = 0;
  private cost = 1;
  private missed = 0;
  private spent = false;

  frame(until: number) {
    this.deadline = until;
    this.spent = false;
    if (this.hints.size) this.missed++;
    else this.missed = 0;
  }

  accept(message: Message, apply: (hint: Message) => void): boolean {
    const { op, args } = message;
    if (op === 'ready_material') {
      const key = Number(args[0]) * 4 + (args[1] ? 2 : 0) + (args[2] ? 1 : 0);
      this.hints.set(key, message);
      return true;
    }
    // A variant may inspect which kinds were requested previously for this material.
    if (op === 'drop_material' || op === 'replace_material' || op === 'ready_material_apart') {
      const first = Number(args[0]) * 4;
      for (let i = 0; i < 4; i++) {
        const hint = this.hints.get(first + i);
        if (!hint) continue;
        this.hints.delete(first + i);
        if (op === 'ready_material_apart') apply(hint);
      }
    }
    return false;
  }

  // A required transfer stays in order. Shorten the chunk at a presentation boundary
  // and leave indivisible uploads intact. A queued frame finishes its own uploads first.
  yieldUploads(elapsed: number, now: number) {
    return elapsed >= 4 || (this.deadline !== 0 && now >= this.deadline - 1 && elapsed >= 1);
  }

  get size() { return this.hints.size; }

  // Yield to messages between slices. With no frames the host drains on a readiness
  // barrier, or in idle turns when the page has stopped drawing.
  run(apply: (m: Message) => void, clock: () => number, force = false) {
    const start = clock();
    while (this.hints.size) {
      const before = clock();
      if (!force && this.deadline && before < this.deadline + 50 &&
          (before + this.cost >= this.deadline || this.spent) && this.missed < 8) return;
      const entry = this.hints.entries().next().value!;
      this.hints.delete(entry[0]);
      apply(entry[1]);
      this.missed = 0;
      const after = clock();
      // Driver calls cannot be preempted. Keep a decaying high-water mark for admission.
      this.cost = Math.max(0.25, this.cost * 0.875, after - before);
      if (!force && after - start >= 2) {
        this.spent = true;
        return;
      }
    }
  }
}
