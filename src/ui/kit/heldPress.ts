// The press on the kit's panels (`press.ts`) and the pointer whose press it is: only that pointer's lift or cancel
// ends it. A finger's lift ended any press before, whichever finger it was: on a phone, the revive button held under
// one thumb (`Pressable.held`, `ui/downedPanels.ts`) was let go as the other thumb left the move stick or a skill's
// button, the raise stopped with the thumb still on it (#1140, "Revive in a party not working"); and a finger put
// down on the stick while it was held took its place unseen, so the revive's own lift let go of nothing and it was
// held on. Pure: unit-tested in `tools/lab/test/heldPress.test.mjs`.

/** One press on the panels at a time, kept by the pointer (the mouse, a finger) that made it. */
export class HeldPress<T> {
  /** the panel pressed now, if any */
  on: T | null = null;
  /** the pointer pressing it (`PointerEvent.pointerId`) */
  private by = NaN;

  /** Whether pointer `id`'s going down on `at` (null: on no panel), or its lift or cancel (`at` left out), leaves
   *  the press as it is: another pointer's press is held, and this one presses no panel of its own. */
  passes(id: number, at: T | null = null): boolean {
    return this.on !== null && id !== this.by && at === null;
  }

  /** Pointer `id` went down on `at` (null: on no panel): pressed now. Returns the press it took the place of, to be
   *  let go (null: none, or the same panel). */
  press(id: number, at: T | null): T | null {
    const before = this.on !== at ? this.on : null;
    this.on = at;
    this.by = id;
    return before;
  }

  /** The press ended (its pointer lifted or cancelled, or its panel taken away): returned, none held after. */
  release(): T | null {
    const was = this.on;
    this.on = null;
    this.by = NaN;
    return was;
  }
}
