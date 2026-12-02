// The Brass Hourglass (data/decor.ts): two brass discs held apart by three turned posts, the glass between them pinched
// to a neck, its sand all run through into a heap in the lower bulb.
import { Node } from '../../engine/api/index.ts';
import { fineMats, part, turned } from '../decorKit';
import type { Mats } from '../rooms';

/** the discs' radius and thickness, the frame's height, the posts' radius and how far out they stand (m) */
const DISC = { r: 0.045, h: 0.008 };
const HIGH = 0.15;
const POST = { r: 0.004, out: 0.037 };

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  const disc = turned([[0, 0], [DISC.r - 0.002, 0], [DISC.r, 0.002], [DISC.r, DISC.h - 0.002], [DISC.r - 0.002, DISC.h],
    [0, DISC.h]], 28);
  part(g, disc, F.brass);
  part(g, disc, F.brass, [0, HIGH - DISC.h, 0]);
  const post = turned([[POST.r, 0], [POST.r * 1.4, 0.012], [POST.r, 0.024], [POST.r * 0.8, HIGH / 2 - DISC.h],
    [POST.r, HIGH - DISC.h * 2 - 0.024], [POST.r * 1.4, HIGH - DISC.h * 2 - 0.012], [POST.r, HIGH - DISC.h * 2]], 10);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + Math.PI / 6;
    part(g, post, F.brass, [Math.sin(a) * POST.out, DISC.h, Math.cos(a) * POST.out]);
  }
  // (the sand's heap on the lower bulb's floor, drawn before the glass round it)
  part(g, turned([[0, DISC.h + 0.001], [0.024, DISC.h + 0.006], [0.028, 0.026], [0.018, 0.036], [0, 0.042]], 20), F.sand);
  part(g, turned([[0.003, DISC.h], [0.026, 0.016], [0.031, 0.034], [0.026, 0.056], [0.004, 0.075], [0.026, 0.094],
    [0.031, 0.116], [0.026, 0.134], [0.003, HIGH - DISC.h]], 24), F.glass);
}
