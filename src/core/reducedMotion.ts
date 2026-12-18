// Whether the player asked for reduced motion (the system's `prefers-reduced-motion`): the kit's animations go
// straight to where they end (`ui/kit/motion.ts`), and a hero's decorative moves are stilled (the ranger's leap). A
// worker has no `matchMedia`, so one that poses the heroes is told the page's answer (`holdReducedMotion`).

const asked = typeof matchMedia !== 'undefined' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
/** the answer a worker was told, null where the page's own is read */
let held: boolean | null = null;

/** Whether the player asked for reduced motion. */
export const reducedMotion = (): boolean => held ?? !!asked?.matches;

/** The answer read from now on, as the page told it (a worker's), or null for the system's own. */
export function holdReducedMotion(on: boolean | null): void {
  held = on;
}
