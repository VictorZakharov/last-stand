// Odo leading the hero from his shop to the hall's ladder and up it (his quest: game/atticQuest.ts). He is waiting by
// his door as the hero comes out of it, walks ahead at the hero's pace and stops for one who lags (game/odoWalk.ts),
// says his piece at the ladder's foot and climbs it first; the hero climbs under him. He is only ever put somewhere
// while the scene he's put in isn't on the screen yet.
import { G } from '../state';
import { Vec3 } from '../engine/api/index.ts';
import { houseDoor, roomAt } from '../data/houses';
import { HALL } from '../data/village';
import { HATCH, HALL_LADDER } from '../data/ladders';
import { onErrand, setGuiding } from '../chess/villagers';
import { atticLadder, climbing } from './ladderClimb';
import { reducedMotion } from '../core/reducedMotion';
import { viewMode } from '../core/renderer';
import { OdoAbroad } from './odoWalk';
import { SceneCamera } from './sceneCamera';
import { flash, type LightSlot } from '../fx/lights';
import { showCaption } from '../ui/sceneCaption';
import type { Mood } from '../data/moods';
import type { Player } from '../entities/player';

/** Where he waits by his shop (out from its door and beside it), where he stands at the ladder (off its foot, on
 *  the hall's side of it: toward the door he stood in its wall), how near
 *  a hero comes before he speaks there, and how far over a climbing hero he keeps (m along the ladder). */
export const LEAD = { out: 1.5, beside: 1.05, foot: [1.05, 0.15] as const, hears: 4.6, over: 2.3, letter: 0.055, least: 2.2 };

export interface Line { text: string; mood: Mood }
/** What he says on the way, by where they are. */
export const LEAD_LINES = {
  off: { text: 'Shop’s shut. That hasn’t happened in forty years. This way, it’s the Hall we want.', mood: 'warm' },
  lags: { text: 'No hurry. It’s waited this long.', mood: 'warm' },
  hatch: { text: 'It’s up there. Forty years, and it’s one ladder. I’ll go first. Mind the third rung.', mood: 'thoughtful' },
  dark: { text: 'Can’t see my own hands. There’s shutters on that round window. Get them open, would you?', mood: 'thoughtful' },
  chalk: { text: 'Look at that. My chalk. I drew the way, so I’d find it again. Follow the arrows.', mood: 'surprised' },
  wardrobe: { text: 'I crawled in under that. I was smaller. Put your shoulder to it, I’ll take this side.', mood: 'wry' },
  den: { text: 'My blanket. My knight. Two nights I sat here. It’s under the cloth, on Dad’s chest.', mood: 'wistful' },
} as const satisfies Record<string, Line>;

type Leg = 'way' | 'speaks' | 'climbs' | 'up' | 'gate' | 'home';

let odo: OdoAbroad | null = null;
let making = false;
/** the walk he's wanted for (each `lead` a new one: a rig made for one given up is thrown away) */
let walk = 0;
let leg: Leg = 'way';
let place: 'village' | 'attic' = 'village';
let said: { until: number } | null = null, lagged = false, wait = 0;
const _hero = new Vec3(), _hatch = new Vec3();

/** Odo as he walks abroad, none while he keeps his shop (a harness, the quest's scenes). */
export const odoOut = (): OdoAbroad | null => odo;
export const odoLeg = (): Leg => leg;
/** Whether he's out, or being made to be. */
export const odoComing = (): boolean => !!odo || making;

/** A line of his as he's out, over the screen's foot (the attic's search: game/atticSearch.ts). */
export const odoSays = (line: Line): void => say(line);
/** Whether he's still saying something. */
export const odoSpeaking = (): boolean => said !== null;

function say(line: Line): void {
  showCaption(`Odo: ${line.text}`);
  if (odo) odo.mood = line.mood;
  said = { until: G.time + Math.max(LEAD.least, line.text.length * LEAD.letter) };
}

const footOf = (): [number, number] => [HALL_LADDER.x - LEAD.foot[0], HALL_LADDER.z + LEAD.foot[1]];

/** He is wanted out: made (his rig's a second's work, in slices) and stood by his door, or at the ladder's foot
 *  (`atLadder`: a game taken up again there). Out fetching his swords (swordPickup.ts), he's back from that first, and
 *  goes on no such errand while he leads: there were two of him about the village. */
export function lead(atLadder = false): void {
  if (odo || making || onErrand('odo')) return;
  making = true;
  setGuiding('odo', true);
  const mine = ++walk;
  void OdoAbroad.make().then((made) => {
    making = false;
    if (mine !== walk) return made.dispose();
    odo = made;
    // (off to the forge as a partner's game had it, before it heard of this)
    if (onErrand('odo')) return leadOver();
    G.scene.add(made.root);
    settle(atLadder);
  }, (error: unknown) => {
    making = false;
    setGuiding('odo', false);
    console.error(error);
  });
}

function settle(atLadder: boolean): void {
  if (!odo) return;
  const door = houseDoor('merchant'), out = Math.sin(door.facing), ahead = Math.cos(door.facing);
  const [fx, fz] = footOf();
  if (atLadder) odo.put(fx, fz, -1.1);
  else {
    odo.put(door.x + out * LEAD.out + ahead * LEAD.beside, door.z + ahead * LEAD.out - out * LEAD.beside, door.facing);
    say(LEAD_LINES.off);
  }
  odo.goTo(fx, fz, -1.1);
  leg = 'way';
  place = 'village';
  lagged = false;
  wait = 0;
  // (made while the hero is up there already: he's there with him)
  if (atLadder && G.arena.room === 'attic') {
    leadIntoAttic();
    leg = 'up';
  }
}

/** Sent home: put away with whatever he was saying. */
export function leadOver(): void {
  walk++;
  setGuiding('odo', false);
  wordOver();
  if (said) showCaption(null);
  said = null;
  odo?.dispose();
  odo = null;
}

/** How far up the ladder the hero may go: under Odo's boots while he's on it. */
export const underOdo = (): number => {
  const up = odo?.climbedTo;
  return up === null || up === undefined ? Infinity : up - LEAD.over;
};

/** Whether Odo has gone up the ladder far enough for a hero to take hold under him. */
export const ladderFree = (): boolean => !odo || leg === 'up' || (leg === 'climbs' && (odo.climbedTo ?? 9) > LEAD.over + 0.3);

/** The hero went into the attic: he's there already, or still on the same ladder over him. */
export function leadIntoAttic(): void {
  if (!odo || place === 'attic') return;
  place = 'attic';
  if (odo.onLadder) odo.climbOnto(atticLadder());
  else odo.put(UP.x, roomAt('attic') + UP.z, UP.facing);
}

/** Under the gate with the hero, the horn hung over it (game/hornScene.ts), the frame dark as he's put there. */
export function odoToGate(x: number, z: number, facing: number): void {
  if (!odo) return;
  place = 'village';
  leg = 'gate';
  odo.root.visible = true;
  odo.put(x, z, facing);
}
/** where he waits in the attic (its frame), off the hatch and out of the climb's view, and the way he faces: to the hatch */
const UP = { x: HATCH.x - 1.6, z: HATCH.z - 3.5, facing: 0.43 };

/** His word at the ladder, seen from inside the hall: the two of them, and the look going up the ladder with his hand to
 *  the hatch. (Over the hero's shoulder the hall's front wall stood between.) The hero hears him out. (Little of
 *  the doorway in it: the day outside darkened the corner he points up.) */
const WORD = { from: new Vec3(-2.75, 1.7, -1.7), look: new Vec3(0, 1.45, -0.2), hatch: new Vec3(0, 2.6, -0.2), fov: 52, after: 2.8 };
let word: SceneCamera | null = null;
/** a torch's warmth on the ladder while he speaks of it (off its foot into the hall, m): the hall's torches stand on its
 *  columns, and the ladder was lost in the dark behind him */
const GLOW = { at: new Vec3(-0.9, 2.9, -1.5), color: 0xffc98a, intensity: 23, distance: 9 };
let glow: LightSlot | null = null;
/** the hero held to hear it, let go with it (a co-op host may start the run in the middle of it) */
let held: Player | null = null;
const _from = new Vec3(), _look = new Vec3();
function wordShot(dt: number, up: boolean): void {
  if (!word) {
    if (viewMode() !== 'third') return;
    word = new SceneCamera();
    word.begin();
    const { at, ...light } = GLOW, { x, y, z } = HALL_LADDER;
    glow = flash({ ...light, life: 0.9, hold: Infinity, pos: { x: x + at.x, y: y + at.y, z: z + at.z } });
  }
  const { x, y, z } = HALL_LADDER;
  _from.set(x, y, z).add(WORD.from);
  _look.set(x, y, z).add(up && !reducedMotion() ? WORD.hatch : WORD.look);
  word.follow(0, _from, _look, WORD.fov, dt);
}
function wordOver(): void {
  word?.end(0.9);
  word = null;
  // (out as the camera glides back, not at a stroke with him still in the frame)
  if (glow) glow.hold = 0;
  glow = null;
  if (held && !climbing()) held.seizedUntil = -1;
  held = null;
}

/** Off home to his shop: he goes in at his door, and is behind his counter again. */
export function odoHome(): void {
  if (!odo || place !== 'village') return leadOver();
  const door = houseDoor('merchant');
  odo.gaze = null;
  odo.goTo(door.x + Math.sin(door.facing) * 0.5, door.z + Math.cos(door.facing) * 0.5, null);
  leg = 'home';
}
export const odoGoingHome = (): boolean => leg === 'home' && !!odo;

/** A frame of him. */
export function updateLead(dt: number): void {
  if (said && G.time > said.until) {
    showCaption(null);
    said = null;
    if (odo) odo.mood = 'warm';
  }
  if (!odo) return;
  const here = G.arena.room === 'attic' ? 'attic' : G.arena.room === null ? 'village' : null;
  // (in another house, or up while he's not: he's where the hero left him, out of the scene shown)
  odo.root.visible = here === place && !(place === 'village' && leg === 'up');
  if (here !== place) {
    wordOver();
    if (leg === 'home') leadOver();
    return;
  }
  if (dt <= 0) return;
  if (leg === 'home' && odo.arrived) return leadOver();
  _hero.copy(G.player.pos);
  _hero.y = G.player.obj.position.y + 1.45;
  const near = Math.hypot(_hero.x - odo.root.position.x, _hero.z - odo.root.position.z);
  if (place === 'village' && leg === 'way') {
    odo.gaze = odo.waits || (near < 2.6 && !!said) ? _hero : null;
    odo.gesture = odo.waits ? 'beckon' : 'rest';
    if (odo.waits && !lagged && !said) {
      lagged = true;
      say(LEAD_LINES.lags);
    }
    if (odo.arrived) {
      odo.gaze = _hero;
      // (the hero in at the door: heard from the porch, the corner he points up was dark against the day outside)
      if (near < LEAD.hears && _hero.z < HALL.inFront + 0.05 && !said) {
        leg = 'speaks';
        wait = 0;
        say(LEAD_LINES.hatch);
        // (round to the ladder he's speaking of: he pointed at the door)
        odo.goTo(...footOf(), 1.7);
        G.player.walkTo = null;
        if (viewMode() === 'third' && G.player.seize(said!.until - G.time)) held = G.player;
      }
    }
  } else if (leg === 'speaks') {
    wait += dt;
    // (at the hero first, then up at the hatch as he says where it is)
    const up = wait > 0.5 && wait < 2.6;
    odo.gaze = up ? _hatch.set(HALL_LADDER.x, HALL_LADDER.y + 5.6, HALL_LADDER.z - 0.6) : _hero;
    odo.gesture = up ? 'pointUp' : 'rest';
    wordShot(dt, up);
    if (!said) {
      leg = 'climbs';
      wait = 0;
      odo.gaze = null;
      odo.gesture = 'rest';
      odo.climb(HALL_LADDER, 1);
      held = null;
    }
  } else if (leg === 'climbs' && !odo.onLadder) {
    leg = 'up';
    wordOver();
    // (off the boards he came up on, so the hero after him has them)
    if (place === 'attic') odo.goTo(UP.x, roomAt('attic') + UP.z, UP.facing);
  } else if (leg === 'up' && !odo.bears) odo.gaze = odo.arrived ? _hero : null;
  // (and his first rungs seen from there)
  if (word && leg === 'climbs') {
    wait += dt;
    if (wait > WORD.after || climbing() || G.player.vel.length() > 0.5) wordOver();
    else wordShot(dt, true);
  }
  odo.step(dt, leg === 'way' ? _hero : null);
  // (up through the hatch, he's out of the hall: he stood a moment on its floor, under the hero on the ladder)
  if (place === 'village' && (leg === 'up' || (leg === 'climbs' && !odo.onLadder))) odo.root.visible = false;
}

/** The first thing he says in the dark up there. */
export function saysDark(): void { say(LEAD_LINES.dark); }
