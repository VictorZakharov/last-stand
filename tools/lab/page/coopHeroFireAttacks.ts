// `lab coop --scenarios hero-fire`'s default attacks (node/coopHeroFire.mjs drives it): each way the hero can hold his
// weapons, the attack its left button casts (a staff's school's spell, a blade's cut, his fists, the bow's shot) cast
// at his partner from behind (a raised shield takes a blow from his front), as a player casts it, its key held a
// moment and let go, aimed at where the partner stands. From play: "lightning taps have no friendly fire, pls check
// all default attacks for this - should be in lab": Stormcall's taps snapped to foes alone and landed past him.
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import { on } from '../../../src/events';
import { weaponStyle } from '../../../src/loot/loadout';
import { basesHeld } from './gearHeld';
import type { Gear, HeldStyle, WeaponStyle } from '../../../src/types';
import type { Player } from '../../../src/entities/player';
import type { Enemy } from '../../../src/entities/enemy';
import type { Lab } from './lab';

/** how far behind his partner the hero stands to strike him (m): inside a fist's and a blade's reach, and for a
 *  channel a beam's start (Void Lance's portal opens ahead of the hand, and his partner at 1.5 m stood behind it) */
const BEHIND = 1.5;
const CHANNEL_BEHIND = 4;
/** the frames the left button is held: a tap (past a bow's least draw, 0.24 s), and a channel's long enough for its
 *  beam to come (Void Lance's portal opens first); and those after it for the hit to land */
const TAP_FRAMES = 20;
const CHANNEL_FRAMES = 90;
const AFTER_FRAMES = 60;
/** how high up his body the cursor rests on him (a share of his height): a player points at the body, not at its
 *  feet, and top-down the ground under that point lies past him */
const POINTED_AT = 0.6;
/** the ways of holding weapons a class may have, tried in this order */
const STYLES: WeaponStyle[] = ['oneHanded', 'twoHanded', 'dual', 'shield'];
/** nothing in either hand */
const EMPTY_HANDS = { weapon: null, twoHanded: false, shield: false, offWeapon: null } as Gear;

/** The ways this game's hero can hold his weapons, each with a left button of its own: a staff's schools but the
 *  healing one (it heals), the styles of a class whose skills go by the gear, both hands empty where that's a way of
 *  its own; none (as he is) for a class of one loadout. */
export function coopHeroFireStyles(): string[] {
  const cls = G.player.cls;
  if (cls.schools) return [...cls.schools.roll.filter((school) => school !== 'healing'), 'bare'];
  const styles: string[] = STYLES.filter((style) => basesHeld(cls, style).length > 0);
  if (weaponStyle(cls, EMPTY_HANDS) === 'bare') styles.push('bare');
  return styles.length > 1 ? styles : [''];
}

/** The partner's stand-in among this game's foes, or null. */
function standInHere(): Enemy | null {
  return G.enemies.find((foe) => foe.ally && foe.alive) ?? null;
}

/** What the stand-in is dealt on this game's own screen while `during` runs: the hits it meets, whatever his game
 *  takes of them (told apart, a hit that missed here from one his game dropped). */
async function dealtDuring(standIn: Enemy, during: () => Promise<void>): Promise<number> {
  let dealt = 0;
  const own = Object.getOwnPropertyDescriptor(standIn, 'takeDamage');
  const through = standIn.takeDamage.bind(standIn);
  standIn.takeDamage = (amount, info) => {
    const took = through(amount, info);
    dealt += took;
    return took;
  };
  try {
    await during();
  } finally {
    if (own) Object.defineProperty(standIn, 'takeDamage', own);
    else delete (standIn as { takeDamage?: unknown }).takeDamage;
  }
  return dealt;
}

/** This game's hero holding his weapons `style`'s way stands behind his partner and casts his left button at him:
 *  the skills it cast (by their behaviour), and whether there was a partner to strike. */
export async function coopHeroFireAttack(lab: Lab, { style }: { style: string }): Promise<Attacked> {
  const standIn = standInHere();
  const partner = (standIn as { player?: Player } | null)?.player;
  if (!standIn || !partner) return { struck: false, cast: [], dealt: 0 };
  if (style) lab.wield({ gear: style as HeldStyle });
  const hero = G.player;
  const skill = hero.skillAt('mouse0');
  const channel = !!skill && 'tick' in skill.impl;
  const back = new Vec3(-Math.sin(partner.facing), 0, -Math.cos(partner.facing))
    .multiplyScalar(channel ? CHANNEL_BEHIND : BEHIND);
  hero.pos.set(partner.pos.x + back.x, hero.pos.y, partner.pos.z + back.z);
  hero.obj.position.x = hero.pos.x;
  hero.obj.position.z = hero.pos.z;
  hero.cooldowns.clear();
  hero.energy = hero.stats.maxEnergy;
  const cast: string[] = [];
  const off = on('skillUsed', (impl) => cast.push(impl));
  const aim = (): Vec3 => {
    return new Vec3(partner.pos.x, partner.obj.position.y + partner.model.height * POINTED_AT, partner.pos.z);
  };
  const held = channel ? CHANNEL_FRAMES : TAP_FRAMES;
  const dealt = await dealtDuring(standIn, async () => {
    await lab.step(held, () => ({ m0: true, aim: aim() }));
    await lab.step(AFTER_FRAMES, () => ({ aim: aim() }));
  });
  off();
  return { struck: true, cast: [...new Set(cast)], dealt };
}

/** This game's hero made whole again, so the next attack meets him standing. */
export function coopHeroFireWhole(): void {
  G.player.life = G.player.stats.maxLife;
}

/** What an attack did on its caster's game. */
export interface Attacked {
  struck: boolean;
  cast: string[];
  /** what the partner's stand-in was dealt on this game's screen */
  dealt: number;
}
