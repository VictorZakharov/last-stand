// `lab hushed`: a charge's sound let go when its cast is cut off by the effects being cleared (a room walked into,
// a fight begun, the hall of heroes), as it is when the cast is let go. Kenneth's round 15: "sound from wizard ability
// is not stopping to play, just keeps playing on loop": Stormcall's gathering was hushed only by the effect watching
// its cast, whose dispose did nothing, so a clear left its loops playing for good. Each charge here is begun as the
// skill begins it (its `charging`, on a stand-in caster mid-cast), the effects then cleared, and the live voices held
// with no end counted before and after.
import { audioContext, heldVoices } from '../../../src/core/audio';
import { SKILL_IMPLS } from '../../../src/combat/skills';
import { clearEffects } from '../../../src/fx/effects';
import mage from '../../../src/data/classes/mage';
import ranger from '../../../src/data/classes/ranger';
import type { ClassDef, SkillDef } from '../../../src/types';
import { G } from '../../../src/state';
import { realWait, type Lab, type Report } from './lab';

/** the charges checked: each skill's impl and the class it's found in */
const CHARGES: readonly Charge[] = [
  { impl: 'stormcall', cls: mage },
  { impl: 'nockShot', cls: ranger },
];

/** a charged skill checked: its impl and the class whose skill it is */
interface Charge { impl: string; cls: ClassDef }

/** the voices held with no end a charge added, as it charged and after */
interface Held { during: number; after: number }

/** what a charge reads of its skill */
type Charging = { charging?: (player: unknown, def: SkillDef, k: number, dt: number) => void };

/** A charge begun, the effects cleared (or, the canary, the cast held on): the voices it held, before and after. */
async function charge(impl: string, cls: ClassDef, canary: boolean): Promise<Held | null> {
  const def = cls.skills.find((s: SkillDef) => s.impl === impl);
  const skill = SKILL_IMPLS[impl] as Charging;
  if (!def || !skill.charging) return null;
  const cast = { fired: false, drawT: 1 };
  // (a stand-in caster mid-cast: what a charge reads of its player)
  // (the hero himself underneath, his methods kept: a spread copy lost them)
  const caster = Object.assign(Object.create(G.player), { casting: cast, quiet: false, local: true });
  const before = heldVoices();
  skill.charging(caster, def, 0.5, 1 / 60);
  const during = heldVoices() - before;
  if (!canary) clearEffects();
  await realWait(300);
  const after = heldVoices() - before;
  if (canary) clearEffects();
  return { during, after };
}

/** Every charge begun and cut off by the effects cleared, each held voice let go; the canary keeps one held on. */
export async function checkHeldSounds(lab: Lab, canary: boolean): Promise<Report> {
  const ctx = audioContext();
  if (!ctx) throw new Error('lab: the game has no audio context');
  await lab.press('KeyJ');
  for (let attempt = 0; ctx.state !== 'running' && attempt < 20; attempt++) await realWait(50);
  if (ctx.state !== 'running') throw new Error('lab: live audio did not unlock');
  const lines: string[] = [];
  const problems: string[] = [];
  let caught = false;
  for (const { impl, cls } of CHARGES) {
    const read = await charge(impl, cls, canary);
    if (!read) {
      problems.push(`${impl}: no charge to begin (not the skill it was)`);
      continue;
    }
    const when = canary ? 'with the cast held on' : 'once the effects were cleared';
    lines.push(`${impl}: ${read.during} voice(s) held as it charged, ${read.after} still held ${when}`);
    if (read.during < 1) problems.push(`${impl}: its charge held no voice, so nothing here was measured`);
    if (!canary && read.after > 0)
      problems.push(`${impl}: ${read.after} voice(s) played on after the effects were cleared`);
    if (canary && read.after > 0) caught = true;
  }
  if (canary && !caught) problems.push('canary: a charge held on was not seen still playing');
  return { text: lines.join('\n'), problems };
}
