// `resize`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Lab, Report } from '../lab';
import { setTunes } from '../tunes';
import type { ResizeOptions } from '../resize';

/** what `lab resize` is asked: the full screen's (`ResizeOptions`), or the HUD's watch, or the drag */
type ResizeCommand = ResizeOptions & {
  hud?: boolean;
  drag?: boolean;
  senders?: boolean;
  frames?: boolean;
  parts?: boolean;
  hand?: boolean;
  film?: boolean;
  bag?: boolean;
  tune?: Record<string, number[]>;
};

/** `lab resize`: what the window's change of size costs, as going full screen on a phone changes it. */
export async function resize(lab: Lab, command: ResizeCommand): Promise<Report> {
  setTunes(command.tune ?? {});
  if (command.hud) {
    const { resizeHud } = await import('../resizeHud');
    return resizeHud(lab, { canary: command.canary });
  }
  if (command.drag) {
    const { resizeDrag } = await import('../resizeDrag');
    const asked = {
      senders: !!command.senders,
      frames: !!command.frames,
      parts: !!command.parts,
      hand: !!command.hand,
      film: !!command.film,
      bag: !!command.bag,
    };
    return resizeDrag(lab, { canary: command.canary, ...asked });
  }
  const { resize: measure } = await import('../resize');
  return measure(lab, command);
}
