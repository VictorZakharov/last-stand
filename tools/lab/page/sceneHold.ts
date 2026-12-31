// Check the rendered Trials-style control, including the track's actual fill.
import type { Lab } from './lab';
import { drawFrame } from './light';
import { SKIP_HOLD, type holdToSkip } from '../../../src/ui/holdToSkip';

type Prompt = ReturnType<typeof holdToSkip>;

/** Check the rendered prompt and its progress track. */
export function checkPrompt(prompt: Prompt | undefined, text: DOMRect, problems: string[]): void {
  const box = prompt?.root.rect();
  if (!prompt?.root.seen || !box || box.w < 40 || box.h < 20 || box.x < innerWidth / 2 - box.w / 2 ||
      box.y < innerHeight / 2 || box.x + box.w > innerWidth + 1 || box.y + box.h > innerHeight + 1) {
    problems.push(`Skip prompt missing or outside the bottom right of ${innerWidth}×${innerHeight}`);
  } else if (text.right > box.x && text.left < box.x + box.w && text.bottom > box.y && text.top < box.y + box.h) {
    problems.push('Skip prompt overlaps the caption');
  }
}

/** A partial hold, release, and fresh hold. Both paths must take the same time. */
export async function skipByHold(lab: Lab, prompt: () => Prompt | undefined, touch: boolean, problems: string[]) {
  const frames = Math.round(SKIP_HOLD * 60);
  const down = () => touch ? lab.touchDown({ x: innerWidth / 2, y: innerHeight / 3 }) : lab.keyDown('KeyE');
  const up = () => touch ? lab.touchUp() : lab.keyUp('KeyE');
  const keys = touch ? undefined : () => ({ keys: ['e'] });
  function check(expected: number) {
    drawFrame(lab);
    const bar = prompt()?.fill, track = bar?.parent?.rect();
    const share = track?.w ? (bar?.rect()?.w ?? 0) / track.w : -1;
    if (Math.abs(share - expected) > 0.07) problems.push(`Skip fill ${share.toFixed(2)}, expected ${expected}`);
  }
  await down();
  try {
    await lab.step(Math.round(frames / 2), keys);
    check(0.5);
  } finally { await up(); }
  await lab.step(2);
  check(0);
  await down();
  try {
    await lab.step(frames - 2, keys);
    if (!prompt()) problems.push('Released hold carried over to next press');
    await lab.step(4, keys);
    if (prompt()) problems.push('Skip still visible after a full hold');
  } finally { await up(); }
}
