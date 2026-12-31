// What a hero carries, never out of sight as he sits (from the owner: "gear should not disappear at all"), but on a
// high-backed chair, where none of it is drawn ("for high back chair weapons would just disappear").
import type { Model } from '../../../src/types';
import type { Seat } from '../../../src/world/seats';
import { Mesh, Vec3, type Node } from './sceneApi.ts';
import type { Lab } from './lab';

/** Whether `node` is drawn: itself and all it hangs from. */
function isDrawn(node: Node): boolean {
  for (let at: Node | null = node; at; at = at.parent) if (!at.visible) return false;
  return true;
}

/** The meshes of `pieces` drawn now. */
export function meshesDrawn(pieces: readonly Node[]): Mesh[] {
  const meshes: Mesh[] = [];
  for (const piece of pieces) {
    piece.traverse((node) => {
      if (node instanceof Mesh && isDrawn(node)) meshes.push(node);
    });
  }
  return meshes;
}

/** Whether he goes through a sit by a motion, in which he puts by what he carries. */
export const putsBy = (lab: Lab): boolean => !!lab.player.sitting.pose?.motion;

/** Whether `node` is out of his hand on purpose now: on the ground, on his back, or leaned (`userData.hung`). */
export function isHung(node: Node): boolean {
  for (let at: Node | null = node; at; at = at.parent) if (at.userData.hung) return true;
  return false;
}

/** Whether `seat` is a chair with a high back, which what he carries would go through (`highBacked` in world/seats.ts,
 *  which a commit from before it hasn't). */
export const isHighBacked = (seat: Seat): boolean => seat.entry?.rail !== undefined;

/** Whether he's on his way down into a chair, sat in it or on his way up:
 * it's drawn out and in with him on his feet. */
function inChair(lab: Lab): boolean {
  const { phase } = lab.player.sitting as unknown as { phase: string | null };
  return phase === 'down' || phase === 'sat' || phase === 'up';
}

/** how long it may stay out of sight once he's up from one, as his arms go back to how he carries it (frames) */
const COMES_BACK = 30;

/** What `model` has in his hands and slung on his back (the ranger's quiver, `userData.wornOnStrap`). */
export function carriedBy(model: Model): Node[] {
  const pieces = (model.stows?.() ?? []).map(({ node }) => node);
  model.root.traverse((node) => { if (node.userData.wornOnStrap) pieces.push(node); });
  return pieces;
}

/** how far a short weapon may hang from the middle of its hook as he sits (cm) */
const IN_HOOK = 1.5;

/** What a model has in his hands, as it lists them. */
export type Held = ReturnType<NonNullable<Model['stows']>>;

/** Whether each short weapon of `held` hangs in its hook on `model`'s belt, the hook drawn; none for one who holds
 *  anything that doesn't hang there but a shield. (`held` is read before he sits: once it's put by, his model says his
 *  hands are empty.) */
export function hangsOnBelt(model: Model, held: Held): boolean[] {
  const pieces = held.filter(({ node }) => node.name !== 'shield');
  if (pieces.some(({ belt }) => !belt)) return [];
  model.root.updateMatrixWorld(true);
  return pieces.map(({ node, belt }) => {
    const hangsBy = node.localToWorld(new Vec3(0, belt!.at, 0));
    const off = hangsBy.distanceTo(belt!.ring.getWorldPosition(new Vec3())) * 100;
    return off <= IN_HOOK && isDrawn(belt!.ring);
  });
}

/** The canary of `hangsOnBelt`: whether the first weapon it reads, taken a hand's length out of its hook, is missed. */
export function missedOffBelt(model: Model, held: Held): boolean {
  const piece = held.find(({ belt }) => belt)?.node;
  if (!piece || !hangsOnBelt(model, held).length) return false;
  const { x } = piece.position;
  piece.position.x += 0.1;
  const missed = hangsOnBelt(model, held).every(Boolean);
  piece.position.x = x;
  model.root.updateMatrixWorld(true);
  return missed;
}

/** The pieces he held as the sit began (on a high-backed chair, those on his back too), seen on every frame of it: all
 *  of them drawn, or, on a high-backed chair, none from when he begins to go down until he's up, and all of them before
 *  and, `COMES_BACK` later, after. */
export class GearSeen {
  private readonly meshes: Mesh[];
  private readonly pieces: Node[];
  /** the frames any of it was out of sight and none should be, and those any was drawn over the chair's back */
  private gone = 0;
  private goneAt = '';
  private shown = 0;
  private shownAt = '';
  /** the frames he was seated in, of which all have it hidden on a high-backed chair */
  private hidden = 0;
  /** the frames since he was last in it */
  private upFor = Infinity;

  constructor(private readonly lab: Lab, private readonly highBacked: boolean) {
    this.pieces = highBacked ? carriedBy(lab.model) : (lab.model.stows?.() ?? []).map((each) => each.node);
    this.meshes = meshesDrawn(this.pieces);
  }

  observe(frame: string): void {
    if (this.highBacked && inChair(this.lab)) {
      this.hidden++;
      this.upFor = 0;
      if (!this.meshes.some(isDrawn)) return;
      this.shown++;
      this.shownAt ||= frame;
      return;
    }
    this.upFor++;
    if (!this.meshes.some((mesh) => !isDrawn(mesh)) || this.upFor <= COMES_BACK) return;
    this.gone++;
    this.goneAt ||= frame;
  }

  summary(): string {
    const carried = `what he carries (${this.pieces.length} pieces, ${this.meshes.length} meshes)`;
    if (!this.highBacked) return `${carried} out of sight on ${this.gone} frames`;
    return `${carried} drawn on ${this.shown} of the ${this.hidden} frames he's in the chair, `
      + `and out of sight on ${this.gone} others`;
  }

  problems(): string[] {
    const problems: string[] = [];
    if (this.gone) {
      problems.push(`what he carries vanished on ${this.gone} frames (from ${this.goneAt})`);
    }
    if (this.shown) {
      problems.push(`what he carries drawn over the chair's back on ${this.shown} frames (from ${this.shownAt})`);
    }
    if (this.highBacked && !this.hidden)
      problems.push('never seen in the chair, so what he carries there was not read');
    return problems;
  }

  /** The canary: a piece hidden for a frame is caught, or in a high-backed chair one shown, and is as it was after.
   *  True for a hero with nothing. (In the chair his model lists nothing in his hands: the pieces are `before`'s.) */
  static caught(lab: Lab, before: GearSeen): boolean {
    const seen = new GearSeen(lab, before.highBacked);
    const piece = before.pieces[0];
    if (!piece) return true;
    if (before.highBacked) return seen.showing(piece);
    seen.meshes.push(...meshesDrawn([piece]));
    const was = piece.visible;
    piece.visible = false;
    seen.observe('canary');
    piece.visible = was;
    return seen.gone === 1;
  }

  /** Whether `piece`, shown for a frame, is caught. */
  private showing(piece: Node): boolean {
    withShown(piece, () => {
      this.meshes.push(...meshesDrawn([piece]));
      this.observe('canary');
    });
    return this.shown === 1;
  }
}

/** `read` with `piece` shown, all of it and all it hangs from, and hidden again after as it was. */
export function withShown<T>(piece: Node, read: () => T): T {
  const hidden: Node[] = [];
  for (let at: Node | null = piece; at; at = at.parent) if (!at.visible) hidden.push(at);
  piece.traverse((part) => { if (!part.visible) hidden.push(part); });
  for (const part of hidden) part.visible = true;
  try {
    return read();
  } finally {
    for (const part of hidden) part.visible = false;
  }
}
