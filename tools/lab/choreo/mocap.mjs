// A motion-capture clip on the same joints, as the same frames, to hold a move against.
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

/** `file@from-to`: the clip's frames from one second to another, turned so he faces ahead at the first. */
export async function mocapFrames(load, figure, written, rate) {
  const found = /^(.+?)@([\d.]+)-([\d.]+)$/.exec(written);
  if (!found) throw new Error('lab: choreo: --beside <file.bvh>@<from s>-<to s>');
  const [, file, from, to] = found;
  const { clipOf, poseAt } = await load('/tools/lab/page/mocapClip.ts');
  const clip = clipOf(basename(file), readFileSync(file, 'utf8'));
  const frames = [];
  const count = Math.round((to - from) * rate);
  for (let i = 0; i <= count; i++) {
    figure.reset();
    poseAt(figure.joints, clip, Number(from) + i / rate, Number(from));
    frames.push({ ...figure.read(), time: i / rate });
  }
  return frames;
}
