// The Trials' scenes' captions (the key scene's, the victory's): each scene lists its lines, each from when to when
// (s on the scene's clock), and `captionAt` says the one to show. The line is drawn by `ui/sceneCaption.ts`, in the
// village tour's lettering, over the skip prompt's layer; a scene puts it away as it ends.
import { showCaption } from '../ui/sceneCaption';

/** A line said from `at` to `until` (s). */
export interface Caption { at: number; until: number; text: string }

/** The line to show at `t`, or null between lines. */
export const captionAt = (lines: readonly Caption[], t: number): string | null =>
  lines.find((c) => t >= c.at && t < c.until)?.text ?? null;

/** The line for `t` shown (a scene's frame). */
export function showCaptions(lines: readonly Caption[], t: number): void {
  showCaption(captionAt(lines, t));
}

/** Put away (a scene's end or skip). */
export const hideCaptions = (): void => showCaption(null);
