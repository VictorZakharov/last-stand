// tools/lab readme: the README's pictures and the home page's (docs/screenshots), each a moment of the game posed.
// Here: the shots with the page's UI up (the village by its fountain, the hall of heroes, a fight in the Thornwood, a
// party of four in the Crypt), and the order all are taken in; the places are readmePhotos.ts's, Bertram and the chess
// readmeTables.ts's, the three bosses readmeFights.ts's, the crossbow readmeCrossbow.ts's, Versus readmeVersus.ts's.
// The lobby's shots come first, on the page as it booted; a fight's sets its run up itself. The partners of a party are
// heroes built as a room builds them (net/session.ts `makePlayer`) and stood where the shot wants them: one page, no
// room, so nothing here says anything of the link. A picture is for showing, not a measure: each shot says what it
// posed, and throws where its moment never came.
import { Vec3 } from './sceneApi.ts';
import { G } from '../../../src/state';
import * as renderer from '../../../src/core/renderer';
import type { BiomeId } from '../../../src/data/biomes';
import { CLASSES } from '../../../src/data/classes';
import type { HeroColourId } from '../../../src/data/heroColours';
import { SLOTS } from '../../../src/data/items';
import { START_SPOTS } from '../../../src/data/village';
import { Player } from '../../../src/entities/player';
import { holdHour } from '../../../src/game/clock';
import { isTwoHanded, makeItem } from '../../../src/loot/items';
import { role } from '../../../src/net/role';
import { session } from '../../../src/net/session';
import type { Item, RarityId, Slot } from '../../../src/types';
import { groundHeight } from '../../../src/world/arena';
import { foesAhead, pressing, skillNamed } from './cast';
import type { Lab, Pictured, Report } from './lab';
import { lookAlong, standIn } from './light';
import { crossbow } from './readmeCrossbow';
import * as fights from './readmeFights';
import { armoury, castle, dusk, gallery, home, keep, kitchen, library, shop } from './readmePhotos';
import * as tables from './readmeTables';
import { versus } from './readmeVersus';
import { closeHeroes, openHeroes } from './uiHeroes';

/** The shots, in the order they're taken: the lobby's first, then the fights', and the chess (its table is never
 *  left). */
export const SHOTS = [
  'village', 'hall', 'dusk', 'castle', 'keep', 'kitchen', 'armoury', 'gallery', 'home', 'library', 'shop', 'bertram',
  'forest', 'party', 'stag', 'twins', 'crossbow', 'versus', 'deep', 'chess',
] as const;
/** Named screenshot used in the README or on the home page. */
export type ShotName = (typeof SHOTS)[number];

/** `lab readme`'s options. */
export interface ReadmeOptions {
  /** the shots taken (all by default, the crossbow's only as the Ranger) */
  shots?: ShotName[];
  /** frames from a fight's skill let go to its picture, in place of the shot's own (to choose a moment) */
  after?: number;
}

/** frames for the hero, the camera and the cloth to come to rest after he's placed */
const SETTLE = 90;
/** the hour the village is pictured at by its fountain: late afternoon's long light */
const DUSK = 17.5;
/** the level of the gear the shots roll */
const ITEM_LEVEL = 24;

/** A partner of the party: its class, name tag, colour and its gear's rarity. */
interface Partner {
  cls: string;
  tag: string;
  colour: HeroColourId;
  rarity: RarityId;
}

/** the local hero's tag and colour in a party, and his three partners */
const OWN = { tag: 'Asha', colour: 'red' as HeroColourId };
const PARTNERS: Partner[] = [
  { cls: 'warrior', tag: 'Brandt', colour: 'blue', rarity: 'legendary' },
  { cls: 'ranger', tag: 'Corin', colour: 'green', rarity: 'epic' },
  { cls: 'mage', tag: 'Dunya', colour: 'gold', rarity: 'ascendant' },
];

/** what is no part of the game as a player in it meets it: the dev build's tab, and the close
 *  views' hint to click, which a player looking round has clicked away */
const NOT_SHOWN = '#dev-tab, #look-hint { display: none !important; }';

/** `NOT_SHOWN` kept off the page from here on. The dev tab is drawn by the engine in its element's place
 *  (`src/dev/devSheet.ts`), which no page style hides: it's hidden by its sheet's rule for `.hidden`. */
function hideWhatPlayersDontSee(): void {
  const style = document.createElement('style');
  style.textContent = NOT_SHOWN;
  document.head.appendChild(style);
  document.getElementById('dev-tab')?.classList.add('hidden');
}

/** The lobby seen over the shoulder, the camera looking `facing`'s way. */
async function overTheShoulder(lab: Lab, facing: number): Promise<void> {
  for (let press = 0; press < 3 && renderer.viewMode() !== 'third'; press++) {
    await lab.step(1, () => ({ keys: ['v'] }));
    await lab.step(1);
  }
  if (renderer.viewMode() !== 'third') throw new Error('lab: readme: V never gave the view over the shoulder');
  await lookAlong(lab, facing);
}

/** The hero put at (x, z) on the village's ground, still, seen over the shoulder looking `look`'s way. */
export async function standInVillage(
  lab: Lab, [x, z]: readonly number[], facing: number, look = facing,
): Promise<void> {
  G.player.walkTo = null;
  G.player.place(new Vec3(x, groundHeight(x, z), z), facing);
  await overTheShoulder(lab, look);
  await lab.step(SETTLE);
}

/** A full set of `cls`'s gear of `rarity`, by slot: no off-hand beside a two-handed weapon, as the game has it. */
function gearOf(cls: string, rarity: RarityId): Partial<Record<Slot, Item>> {
  const def = CLASSES[cls];
  const slots = SLOTS.filter((slot) => !def.excludeSlots?.includes(slot));
  const items = slots.map((slot) => [slot, makeItem({ slot, rarity, ilvl: ITEM_LEVEL, cls: def })]);
  const gear: Partial<Record<Slot, Item>> = Object.fromEntries(items);
  if (isTwoHanded(gear.weapon, def)) delete gear.offhand;
  return gear;
}

/** The party's partners built as a room builds them, each in a slot, tag and colour of its own. */
function joinParty(): Player[] {
  role.current = 'host';
  session.tag = OWN.tag;
  G.player.setColour(OWN.colour);
  return PARTNERS.map((partner, index) => {
    const hero = new Player(partner.cls, gearOf(partner.cls, partner.rarity) as never, false);
    hero.slot = index + 1;
    hero.tag = partner.tag;
    hero.setColour(partner.colour);
    G.players.push(hero);
    hero.reset();
    return hero;
  });
}

/** The partners gone, the game solo again. */
function leaveParty(partners: Player[]): void {
  for (const hero of partners) {
    hero.dispose();
    G.players.splice(G.players.indexOf(hero), 1);
  }
  role.current = 'solo';
  session.tag = '';
  G.player.setColour(null);
}

/** A partner stood at (x, z), facing `facing`, as its game's reports would have it. */
function standPartner(hero: Player, x: number, z: number, facing: number): void {
  Object.assign(hero.remote, { x, z, vx: 0, vz: 0, f: facing });
}

/** The village at dusk: the hero before the fountain, the hall beyond it. */
async function village(lab: Lab): Promise<Pictured> {
  holdHour(DUSK);
  const spot = START_SPOTS[0];
  await standInVillage(lab, spot.at, spot.facing);
  return lab.screen('village', [`the village at ${DUSK} h, over the shoulder: ${spot.name}`]);
}

/** The hall of heroes, the hero selection screen over it. */
async function hall(lab: Lab): Promise<Pictured> {
  holdHour(DUSK);
  await openHeroes(lab);
  const pictured = await lab.screen('hall', ['the hall of heroes, the lobby\'s own hero in focus']);
  await closeHeroes(lab);
  return pictured;
}

/** A fight's scene: where, how seen, the skill cast and how long after its press it's pictured. */
export interface Fight {
  biome: BiomeId;
  view: renderer.ViewMode;
  skill: string;
  foes: number;
  /** frames the skill's key is held from its press, and frames from letting it go to the picture */
  held: number;
  after: number;
  wave: number;
  /** where the hero stands and the way he faces (deg), and the top view's zoom (the game's own by default) */
  at?: [number, number];
  facing?: number;
  zoom?: number;
}

/** The way the hero faces, as a step of 1 m. */
const ahead = (): Vec3 => new Vec3(Math.sin(G.player.facing), 0, Math.cos(G.player.facing));

/** The local hero's skill pressed and held for `held` frames, aimed `reach` m ahead of him, then let go for `after`
 *  more (a skill aimed by holding casts as it's let go). */
export async function castAhead(lab: Lab, skill: string, held: number, after: number, reach: number): Promise<void> {
  const hero = G.player;
  const { key } = skillNamed(skill);
  const aim = hero.pos.clone().add(ahead().multiplyScalar(reach));
  hero.cooldowns.clear();
  hero.energy = hero.stats.maxEnergy;
  await lab.step(held, () => pressing(key, aim, true));
  await lab.step(after, () => ({ aim }));
}

/** how far ahead of the hero a fight's skill is aimed (m: where `foesAhead` raises its foes) */
export const AIM_AHEAD = 7;

/** The hero in `fight`'s battleground, its foes risen ahead of him and the wave fought as a run fights it. */
export async function fightScene(lab: Lab, fight: Fight): Promise<void> {
  G.arena.restoreProps();
  const { biome, view, at, zoom, facing = 0 } = fight;
  await standIn(lab, { biome, view, at, zoom, facing, rarity: 'legendary' });
  const run = G.run!;
  run.wave = fight.wave;
  await foesAhead(lab, fight.biome, fight.foes);
  // (the wave as a fight has it: its foes these, none more to come)
  lab.letWavesCome();
  run.queue = [];
  run.phase = 'fighting';
}

/** `--after`, if it's given */
let afterAsked: number | undefined;

/** A fight pictured: `fight`'s scene as its skill lands. */
async function fought(lab: Lab, label: ShotName, fight: Fight): Promise<Pictured> {
  await fightScene(lab, fight);
  const after = afterAsked ?? fight.after;
  await castAhead(lab, fight.skill, fight.held, after, AIM_AHEAD);
  const cast = `${fight.skill} held ${fight.held} frames and let go for ${after}`;
  const what = `${cast}, at ${fight.foes} foes, wave ${fight.wave}`;
  return lab.screen(label, [`${fight.biome}, ${fight.view}: ${what}`]);
}

/** The skill a class's fight shows, by class. */
const SHOWN_SKILL: Record<string, string> = { mage: 'Starfall', warrior: 'Rending Cleave', ranger: 'Briarflight' };
/** Choose the showcase skill for the current class. */
export const shownSkill = (): string => SHOWN_SKILL[G.player.cls.id] ?? G.player.cls.skills[0].name;
/** how each is cast for its picture: frames held, and frames from letting go to the picture (Starfall's crystals
 *  landing, the cleave's blow struck, the fan in flight) */
const SHOWN_CAST: Record<string, { held: number; after: number }> = {
  mage: { held: 30, after: 51 },
  warrior: { held: 20, after: 0 },
  ranger: { held: 45, after: 6 },
};
/** Get the hold and follow-up frame counts for the showcase cast. */
export const shownCast = (): { held: number; after: number } => SHOWN_CAST[G.player.cls.id] ?? { held: 20, after: 0 };

/** The Thornwood over the shoulder. */
function forest(lab: Lab): Promise<Pictured> {
  // Catch the Warrior side-on, mid-spin.
  const cast = G.player.cls.id === 'warrior' ? { skill: 'Steel Tempest', held: 27, after: 0 }
    : { skill: shownSkill(), ...shownCast() };
  return fought(lab, 'forest', { biome: 'forest', view: 'third', foes: 7, wave: 3, ...cast });
}

/** where the crypt's fight stands, before the dais and facing it, and the top view brought in close (the game's own
 *  closer pitch) */
const CRYPT = { at: [0, 9.5] as [number, number], facing: 180, zoom: 0.42 };

/** where the partners stand from the local hero in a fight (m to his right, m ahead of him) */
const PARTY_PLACES = [[-2.6, 1.6], [2.4, 1.0], [1.2, -1.6]];

/** The party's fight set up: the local hero before the crypt's dais with its foes on him, his partners round him. */
async function partyScene(lab: Lab, foes: number, zoom: number): Promise<Player[]> {
  const uncast = { skill: shownSkill(), held: 0, after: 0 };
  await fightScene(lab, { biome: 'crypt', view: 'top', foes, wave: 6, ...uncast, ...CRYPT, zoom });
  const partners = joinParty();
  const hero = G.player;
  const forward = ahead();
  const right = new Vec3(-forward.z, 0, forward.x);
  partners.forEach((partner, index) => {
    const [across, along] = PARTY_PLACES[index];
    const at = hero.pos.clone().addScaledVector(right, across).addScaledVector(forward, along);
    standPartner(partner, at.x, at.z, hero.facing);
  });
  await lab.step(30);
  return partners;
}

/** A party of four in a fight, each in a colour and gear of its own. */
async function party(lab: Lab): Promise<Pictured> {
  const partners = await partyScene(lab, 9, CRYPT.zoom);
  const cast = shownCast();
  await castAhead(lab, shownSkill(), cast.held, afterAsked ?? cast.after, AIM_AHEAD);
  const pictured = await lab.screen('party', ['a party of four in the Crypt, its foes on it']);
  leaveParty(partners);
  return pictured;
}

/** the places photographed (`readmePhotos.ts`, whose own `taken` is no shot) */
const places = { dusk, castle, keep, kitchen, armoury, gallery, home, library, shop };

const TAKE: Record<ShotName, (lab: Lab) => Promise<Pictured>> = {
  village, hall, ...places, ...tables, forest, party, crossbow, versus, ...fights,
};

/** `lab readme`: each shot asked for, pictured in turn. */
export async function readme(lab: Lab, options: ReadmeOptions): Promise<Report> {
  // (all of them: the crossbow's with the Ranger alone, whose it is)
  const all = SHOTS.filter((shot) => shot !== 'crossbow' || G.player.cls.id === 'ranger');
  const asked = SHOTS.filter((shot) => (options.shots ?? all).includes(shot));
  afterAsked = options.after;
  hideWhatPlayersDontSee();
  const moments: Pictured[] = [];
  for (const shot of asked) moments.push(await TAKE[shot](lab));
  holdHour(null);
  const lines = moments.map((moment) => `${moment.label}: ${moment.notes.join('; ')}`);
  return { text: lines.join('\n'), problems: [], moments };
}
