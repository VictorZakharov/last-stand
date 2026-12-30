// A worker asked one thing and then let go: what it answers, or none where it can't be made, fails, or takes too long.

/** What the worker `made` answers `ask` with, `handed` over with it; null for none in `longest` ms. */
export function askedOnce<Answer>(made: () => Worker, ask: unknown, longest: number, handed: Transferable[] = []): Promise<Answer | null> {
  return new Promise((resolve) => {
    let worker: Worker | null = null;
    const end = (answer: Answer | null): void => {
      clearTimeout(late);
      worker?.terminate();
      resolve(answer);
    };
    const late = setTimeout(() => end(null), longest);
    try {
      worker = made();
      worker.onmessage = ({ data }: MessageEvent<Answer>) => end(data);
      worker.onerror = () => end(null);
      worker.onmessageerror = () => end(null);
      worker.postMessage(ask, handed);
    } catch {
      end(null);
    }
  });
}
