// The sealed Sunken Door's say (round 23, Kenneth: "When this happens, you should get the labels (same labels for
// Hollis's house and where he is above him) for the parchments quest, here if you have passed the requirements (for
// waves), it will show label for where/how to speak to him. If did not reach wave, should say in text there in the
// same way, just should show a bit long that you need to first beat the __ wave"). The door tried without the quest
// (`trialsLock` in game/trialsQuest.ts) says so over the door itself, in the gold of Hollis's hand-in marker
// (ui/houseMarks.ts), not as a floating word over the hero: with the wave reached, where and how to speak to him, and
// the markers over the library's door and over Hollis light up till the quest is taken up (`hollisAwaits`); without,
// the wave still to beat, from the quest's own data (`TRIALS_WAVE`). Either is shown `SEALED_SAY.held` s, then fades.
import { G } from '../state';
import { RUINS_KEY, TRIALS_WAVE } from '../data/trials';
import { discovered } from '../game/discovered';
import { labelPoint, villageObject } from '../game/village';
import { anchorLabel, textArt } from './floaters';
import { reducedMotion } from './kit/motion';
import { OUTLINE } from './overlay/paint';
import { ORDER, type Label } from './overlay/layer';

/** How the say shows: held at full for `held` s, then faded over `fade` s (cut at its end under reduced motion), stood
 *  `over` m above the stair's own prompt (its name's point), so the two never meet. Exported for a harness (`lab
 *  sealeddoor`). */
export const SEALED_SAY = { held: 5, fade: 1.2, over: 0.55 };

/** which say: the wave reached (go to Hollis) or not yet */
export type SealedSay = 'hollis' | 'wave';

/** The say's two lines for `kind`: its title in the hand-in marker's gold, and what to do under it. Once the ruins
 *  are discovered they show awake to every hero (round 25), so the title then names the way down as sealed to him,
 *  never a door that stands open. */
export function sealedLines(kind: SealedSay): { title: string; line: string } {
  const title = discovered('ruins') ? `${RUINS_KEY.way} · ${RUINS_KEY.sealedToYou}` : `${RUINS_KEY.door} · sealed`;
  return { title, line: kind === 'hollis' ? RUINS_KEY.askHollis : RUINS_KEY.notYet(TRIALS_WAVE) };
}

/** what shows now, and since when (s, the game's clock) */
let shown: { kind: SealedSay; at: number } | null = null;
/** the door tried with the wave reached, and the quest not yet taken up: Hollis's markers lit */
let pointed = false;
let label: Label | null = null;

/** the say's title, in the hand-in marker's gold, and the line under it */
const TITLE = { face: 'display', size: 20, weight: 700, spacing: 0.5, color: '#ffc85a', shadows: OUTLINE } as const;
const UNDER = { face: 'display', size: 15, weight: 700, spacing: 0.3, color: '#f3e6c8', shadows: OUTLINE } as const;

/** The gold title and the smaller pale line under it, centred, one art. */
function twoLines(title: string, line: string): ReturnType<typeof textArt> {
  const top = textArt(title, TITLE);
  const under = textArt(line, UNDER);
  const w = Math.max(top.w, under.w), gap = -4;
  const paint = (c: CanvasRenderingContext2D, scale: number): void => {
    c.save();
    c.translate((w - top.w) / 2, 0);
    top.paint(c, scale);
    c.restore();
    c.save();
    c.translate((w - under.w) / 2, top.h + gap);
    under.paint(c, scale);
    c.restore();
  };
  return { w, h: top.h + gap + under.h, paint };
}

/** Where the say stands: over the stair's prompt while it shows and he's in the village outside. */
function sayAt(): { x: number; y: number; z: number } | null {
  if (!shown || G.mode !== 'menu' || G.arena?.place !== 'village' || G.arena.room || G.arena.hallShown) return null;
  const stair = villageObject('crack');
  if (!stair) return null;
  const at = labelPoint(stair);
  return { x: at.x, y: at.y + SEALED_SAY.over, z: at.z };
}

/** The sealed door tried: says `kind` over it from now (again from its start if it already shows). */
export function saySealed(kind: SealedSay): void {
  shown = { kind, at: G.time };
  if (kind === 'hollis') pointed = true;
  label ??= anchorLabel(ORDER.marker, sayAt, true);
  const { title, line } = sealedLines(kind);
  label.show(twoLines(title, line));
  label.alpha = 1;
}

/** Whether Hollis's markers are lit by the door (the door tried with the wave reached), till `taken` says the quest
 *  is taken up. */
export const hollisAwaits = (taken: boolean): boolean => {
  if (taken) pointed = false;
  return pointed;
};

/** Every frame: the say held, then faded, then gone. */
export function updateSealedDoorMark(): void {
  if (!shown || !label) return;
  const t = G.time - shown.at, end = SEALED_SAY.held + (reducedMotion() ? 0 : SEALED_SAY.fade);
  if (t >= end) { shown = null; label.alpha = 0; return; }
  label.alpha = t <= SEALED_SAY.held ? 1 : 1 - (t - SEALED_SAY.held) / SEALED_SAY.fade;
}

/** The say as drawn: which it is, its words and how long it has shown (s) (`lab sealeddoor`). */
export const sealedDoorSay = (): { label: Label; kind: SealedSay; says: string; since: number } | undefined => {
  if (!shown || !label) return undefined;
  const { title, line } = sealedLines(shown.kind);
  return { label, kind: shown.kind, says: `${title} ${line}`, since: G.time - shown.at };
};
