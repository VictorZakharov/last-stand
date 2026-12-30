// The workers built a few at a time. Vite bundles each worker as a build of its own, and all the game's (39, several with
// the village's or the castle's builders in them) at once: at their peak they held 3.4 GB, and a PR's preview, whose
// build may take 3 GB on our host, was killed or not by luck. A plugin of each worker's build takes a turn as its config
// is resolved, which Vite waits for, and gives it back as its bundle closes.
import type { Plugin } from 'vite';

/** Turns for `most` at a time: `take` resolves when there's one, `give` hands it to the next in line. */
export function turns(most: number) {
  const waiting: (() => void)[] = [];
  let taken = 0;
  return {
    async take(): Promise<void> {
      if (taken < most) taken++;
      else await new Promise<void>((resolve) => waiting.push(resolve));
    },
    give(): void {
      const next = waiting.shift();
      if (next) next();
      else taken--;
    },
  };
}

/** The plugin each worker's build is given (`worker.plugins`), at most `most` of them built at a time. */
export function workerTurns(most: number): () => Plugin {
  const line = turns(most);
  return () => {
    let mine = false;
    return {
      name: 'worker-turns',
      apply: 'build',
      async configResolved(config) {
        // (a worker's own worker is built while its owner's build waits for it: in line behind it, neither would end)
        const { bundleChain = [] } = config as { bundleChain?: string[] };
        if (bundleChain.length > 1) return;
        await line.take();
        mine = true;
      },
      closeBundle() {
        if (mine) line.give();
        mine = false;
      },
    };
  };
}
