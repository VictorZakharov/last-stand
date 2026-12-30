// The skills an AI hero can cast: each class's, with a weapon in his hand (`playsHere`). The rest are the bare-handed
// warrior's and a few no loadout starts with, and their code is left out of the upload. A hero knows them, as the game
// makes him know all of his class's, and never has one on a key.
import type { SkillImpl } from '../../src/combat/skills/types';
import type * as Registry from '../../src/combat/skills/index';
import { CLASSES } from '../../src/data/classes/index';
import arrowRain from '../../src/combat/skills/arrowRain';
import blink from '../../src/combat/skills/blink';
import bullRush from '../../src/combat/skills/bullRush';
import cinderburst from '../../src/combat/skills/cinderburst';
import cleave from '../../src/combat/skills/cleave';
import crescent from '../../src/combat/skills/crescent';
import glacialNova from '../../src/combat/skills/glacialNova';
import ironBellow from '../../src/combat/skills/ironBellow';
import lifethread from '../../src/combat/skills/lifethread';
import maelstrom from '../../src/combat/skills/maelstrom';
import potion from '../../src/combat/skills/potion';
import powderhead from '../../src/combat/skills/powderhead';
import powerStrike from '../../src/combat/skills/powerStrike';
import raiseShield from '../../src/combat/skills/raiseShield';
import { bowShot, piercingShot } from '../../src/combat/skills/ranger';
import rattlebox from '../../src/combat/skills/rattlebox';
import snarebloom from '../../src/combat/skills/snarebloom';
import splinterBolt from '../../src/combat/skills/splinterBolt';
import starfall from '../../src/combat/skills/starfall';
import stormcall from '../../src/combat/skills/stormcall';
import strawman from '../../src/combat/skills/strawman';
import tempest from '../../src/combat/skills/tempest';
import turnabout from '../../src/combat/skills/turnabout';
import twinFangs from '../../src/combat/skills/twinFangs';
import voidLance from '../../src/combat/skills/voidLance';

/** A skill whose code isn't here. */
const absent: SkillImpl = { anim: null, cast(_hero, def) { throw new Error(`Patch plays no ${def.impl}`); } };

const PLAYED: Record<string, SkillImpl> = {
  arrowRain, blink, bullRush, cinderburst, cleave, crescent, fanShot: bowShot, glacialNova, ironBellow, lifethread,
  maelstrom, nockShot: bowShot, piercingShot, potion, powderhead, powerStrike, raiseShield, rattlebox, snarebloom, splinterBolt, starfall,
  stormcall, strawman, tempest, turnabout, twinFangs, voidLance,
};

export const SKILL_IMPLS: typeof Registry.SKILL_IMPLS = Object.fromEntries(
  Object.values(CLASSES).flatMap((cls) => cls.skills.map(({ impl }) => [impl, PLAYED[impl] ?? absent])),
);

/** Whether a hero with these skills on his keys can be played here. */
export const playsHere = (skills: Iterable<string | null>): boolean => [...skills].every((id) => !id || id in PLAYED);
