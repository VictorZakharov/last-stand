/** A frame can include layout, callbacks and other work. Match the duration of the message handler itself. */
export function isPlanted(frame: string, ms: number): boolean {
  const task = /the longest (\d+(?:\.\d+)?): MessagePort\.onmessage(?:\s|$)/.exec(frame);
  return !!task && Math.abs(Number(task[1]) - ms) < ms / 4;
}
