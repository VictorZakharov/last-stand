// Read disjoint CPU intervals even when a frame has nested or repeated calls.
// The Chrome thread clock is in microseconds. An elapsed span cannot fill in for a missing clock.
export const SECTION = 'lab-cpu/';

/** Partition each frame by its innermost active section, validating the clock and nesting. */
export function splitCpu(marks) {
  const groups = new Map(), parts = new Map();
  for (const mark of marks) {
    const label = mark.name.split('/')[1];
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(mark);
  }
  for (const [label, steps] of groups) {
    steps.sort((a, b) => a.ts - b.ts);
    const first = steps[0], last = steps.at(-1);
    const bad = () => { throw new Error('invalid CPU sections for frame ' + label); };
    if (first.name !== 'lab-frame/' + label + '/start' || last.name !== 'lab-frame/' + label + '/end') bad();
    const stack = [], times = new Map();
    let previous = first.tts, gap = 'other';
    for (const step of steps.slice(1)) {
      const time = step.tts - previous;
      if (step.pid !== first.pid || step.tid !== first.tid || !Number.isFinite(time) || time < 0) bad();
      const current = stack.at(-1) ?? gap;
      times.set(current, (times.get(current) ?? 0) + time);
      previous = step.tts;
      if (step === last) break;
      const [, , part, edge] = step.name.split('/');
      if (edge === 'start') stack.push(part);
      else if (edge !== 'end' || stack.pop() !== part) bad();
      else if (part === 'bridge' && !stack.length) gap = 'after draw';
    }
    if (stack.length) bad();
    parts.set(label, { times, first, last });
  }
  return parts;
}

/** A V8 event is additional context inside a section. Never add its time to the frame. */
export function cpuParts({ times, first, last }, events) {
  const show = us => (us / 1000).toFixed(2);
  const words = [...times].sort((a, b) => b[1] - a[1]).map(([part, time]) => part + ' ' + show(time));
  const event = events.filter(e => e.pid === first.pid && e.tid === first.tid
    && e.ts >= first.ts && e.ts + e.dur <= last.ts).sort((a, b) => b.tdur - a.tdur)[0];
  const note = event ? ' (includes ' + event.name + ' ' + show(event.tdur) + ')' : '';
  return words.join(', ') + note;
}
