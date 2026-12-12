// How long a swing's trail stays on screen after the strike that left it (tools/lab `trailend`; from the owner's
// screenshot of Staveswipe's white streak hanging in the air by the fence). The ranger's model lists the bow as swung
// (`Model.swung`) only while the lash plays and nothing afterwards, and the trails' updater skipped a model with no
// list, so the last trail's mesh was never hidden and stayed on screen until the next swipe.
// Each skill is cast and followed for `FOLLOW` s; the first and last frames the
// trail's mesh is visible are caught, and the trail must be gone within `LEAST_AFTER` s of the cast's end.
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { swingTrailsOf } from '../../../src/fx/swingTrail';
import { pressing, skillNamed } from './cast';
import type { Lab, Report } from './lab';

export interface TrailEndOptions {
  /** the skills cast, by key, behaviour or name (Staveswipe by default) */
  skills: string[];
  /** the trail's life made a minute long (`swingTrail.life`): a trail left on screen must be caught */
  canary: boolean;
}

/** how long each cast is followed after its press (s) */
const FOLLOW = 4;
/** how long past the end of the cast the trail may still be seen (s): its own life is a tenth of a second */
const LEAST_AFTER = 0.25;
/** with --canary: how long a point of the trail lasts (s), where the game's is a tenth */
const CANARY_LIFE = 60;
/** how far ahead of the hero the aim is held (m) */
const AIM_AHEAD = 3;

/** One skill's reading: when the trail was first and last on screen and when the cast ended (s from the press). */
interface Reading {
  first: number;
  last: number;
  castEnd: number;
  visibleFrames: number;
}

/** Casts `skill` and follows its trail's mesh. */
async function followTrail(lab: Lab, skill: string): Promise<Reading> {
  const bound = skillNamed(skill);
  const hero = G.player;
  const aim = new Vec3(hero.pos.x, 0, hero.pos.z + AIM_AHEAD);
  const start = G.time;
  const reading: Reading = { first: -1, last: -1, castEnd: -1, visibleFrames: 0 };
  for (let f = 0; G.time - start < FOLLOW; f++) {
    await lab.step(1, () => (f < 3 ? pressing(bound.key, aim, true) : { aim }));
    const t = G.time - start;
    if (f > 3 && reading.castEnd < 0 && !hero.casting) reading.castEnd = t;
    if (swingTrailsOf(hero.model).some((mesh) => mesh.visible)) {
      if (reading.first < 0) reading.first = t;
      reading.last = t;
      reading.visibleFrames++;
    }
  }
  return reading;
}

/** Each skill's trail must appear and be gone soon after the cast. */
export async function trailEnd(lab: Lab, options: TrailEndOptions): Promise<Report> {
  const lines: string[] = [];
  const problems: string[] = [];
  for (const skill of options.skills) {
    // (afresh for each skill, the hero off the dais, in the open, over the shoulder)
    await lab.setup({ view: 'third', tune: options.canary ? { 'swingTrail.life': [CANARY_LIFE] } : undefined });
    const hero = G.player;
    const known = [...hero.known.values()].find((k) => [k.def.impl, k.def.name].some((n) => n.toLowerCase() === skill.toLowerCase()));
    // (a skill the loadout leaves off its key is put on it, as the player binds it from the book)
    if (known && hero.skillAt(known.def.key)?.def.impl !== known.def.impl) hero.bind(known.def.key, known.def.impl as never);
    const reading = await followTrail(lab, skill);
    const { first, last, castEnd } = reading;
    const seen = first >= 0;
    const after = seen ? last - castEnd : 0;
    lines.push(`${skill}: ${seen
      ? `trail on screen from ${first.toFixed(2)} s to ${last.toFixed(2)} s (${reading.visibleFrames} frames), `
        + `${after.toFixed(2)} s past the cast's end at ${castEnd.toFixed(2)} s`
      : 'no trail seen'}`);
    if (!seen) problems.push(`${skill}: no trail was ever on screen: nothing measured`);
    else if (after > LEAST_AFTER) {
      problems.push(`${skill}: its trail stayed on screen ${after.toFixed(2)} s past the end of the cast (at most ${LEAST_AFTER} s)`);
    }
  }
  return { text: lines.join('\n'), problems };
}
