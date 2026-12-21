// `lab trialtunnel`: the dark round the Trials' tunnel while he's in it (`eyeInTunnel` in `src/world/trials/tunnel.ts`,
// the room's `cutAway`; from Kenneth: "just remove this roof thing around, it does not work. What should be around if
// if you can acombish it, is just darkness around it, no matter where you look outside the tunnel"). He's stood at
// stands all along it, from where he arrives to its mouth, and at each the camera is tried every way round, in every
// view: from above zoomed as far out as the wheel takes it, over the shoulder with the boom at its longest and the view
// pitched to its lowest and its highest, through the eyes. Where the eye stands is read against the tunnel's rock as a
// body meets it (`TUNNEL_BOUNDS`: boxes a little inside the rock as drawn), its floor and its roof's top, never
// against the game's own test: an eye in the rock, under the floor or over the roof is outside the passage. For each
// such eye the frame is drawn as the player sees it, then with him hidden, then with the tunnel alone shown: the
// second may show nothing more than the third (nothing of the cavern, its crystals, its rocks), and the first must
// show him (nothing between the eye and him). (The body's bounds stand 0.2 m inside the walls as drawn and the mouth
// flares, so an eye "in the rock" there may still be inside the passage: its walls hide all round it, and it reads
// dark the same.) Out of the mouth, in the chamber, the camera is as it was: the boom left at its longest there reaches out.
// The worst views are pictured.
//
// What each place opens onto (`TUNNEL_SPACES`, Kenneth: "You should be able to see things if you are standing in front
// of them... Figure a system to make it all work, seamlessly"): at a stand from which the chamber is seen through the
// mouth (`chamberSeenFrom`), the eye over it must see the chamber, as much of the frame lit past the tunnel alone as
// `SEEN_SHARE`; at every other stand, nothing. From above, the walls' caps must stand over the cut walls, and the
// chamber's lights must be out wherever the chamber isn't seen (their glow in the air stood as blobs of light in the
// dark, Kenneth's 363). Its canaries, each of which must be caught (`--canary room|chamber|caps|lights`): the room's
// every part shown again round the tunnel, as it stood before the dark; the chamber kept hidden from the stands that
// open onto it; the caps hidden; the chamber's lights left lit.
import type { Lab, Pictured, Report } from './lab';
import { Vec3 } from './sceneApi.ts';
import { stand, viewAs, DOOR_FRAMES } from './houses';
import { holdThroughDoor } from './housesDoor';
import { portalWalk } from './trialsTunnel';
import { shroudWalks } from './trialShroud';
import { toVillage } from './village';
import { drawFrame, wholeFrame, type Canvas, type CanvasBox } from './light';
import {
  framesAt, judged, outsideOf, stands, eyeLine, walkFromOneTime, LeastSeen, PITCH, REVEAL_FRAMES, RULES, TRIES,
  TURN_FRAMES, YAWS, ZOOM_OUT,
  type Along, type Eye, type Stand, type Try, type TunnelCanary,
} from './trialTunnelRules';
import { G } from '../../../src/state';
import { villageObject } from '../../../src/game/village';
import { leaveRoom } from '../../../src/game/rooms';
import { faceCamera, lookBy, settleCamera, zoomBy } from '../../../src/core/renderer';
import { acceptTrials, openRuins, trialsOf, wakeChamber } from '../../../src/game/trialsQuest';
import { goAsLoadedWith } from '../../../src/game/pr1286Go';
import { CRACK, TRIALS_WAVE } from '../../../src/data/sunkenTrials';
import { TUNNEL } from '../../../src/world/trials/shape';
import * as shape from '../../../src/world/trials/shape';
import type { Room } from '../../../src/world/rooms';
import { builtRoom } from './roomFrame';
import { cutAtOnce, holdCutFades } from './trialFades';
import { withoutPrompt } from './trialPrompt';
import { fogGlides, playRoomFog } from './trialFogGlide';
import { fogHides, fogLine, fogRead, fogWrong } from './trialFog';
import { unseenLine, unseenLit, unseenWrong } from './trialUnseen';
import { wallsLine, wallsShown, wallsWrong } from './trialWallsShown';

export type { TunnelCanary };

/** `lab trialtunnel`'s options: the canary planted, if any. */
export interface TrialTunnelOptions {
  canary: TunnelCanary | null;
  /** the walks to the portal's pillars alone (`--portal`) */
  portal: boolean;
  /** the fog alone, the eyes along the tunnel, the boom and the portal's walks left out (`--fog`) */
  fogOnly?: boolean;
  /** the eyes along the tunnel and the boom alone, the portal's walks and the fog left out (`--eyes`) */
  eyesOnly?: boolean;
  /** with `fogOnly`: the switches of views at the tunnel's other stands left out, `glidesOnly`'s (`--fog-head`) */
  headOnly?: boolean;
  /** the switches of views at the tunnel's stands past the steps' head alone (`--glides`) */
  glidesOnly?: boolean;
  /** the eyes from above alone (`--above`: the part the lab's headless host runs too, `tools/lab/headless`) */
  above?: boolean;
}

/** Which of the fog's reads a run makes: the steps' head's (its fog, its switches of views), the other stands'
 *  switches, or both. */
interface FogParts { head: boolean; others: boolean }

/** a stand in the chamber, before the mouth, facing into it: the boom there reaches out as the chamber's own */
const CHAMBER_STAND: Stand = { name: 'in the chamber before the mouth', at: [0, TUNNEL.mouth - 3], facing: 0, opens: 1 };
/** how long the boom must be there at the least (m) */
const CHAMBER_BOOM = 3;
/** a frame read only to be drawn: the engine shows a mesh's `visible` a frame late */
const UNREAD: CanvasBox = { left: 0, bottom: 0, width: 1, height: 1 };

/** The frame after one drawn and left unread: drawn as the engine shows what's hidden or shown now, and whole, no
 *  draw of it left out for a pipeline still compiling (`wholeFrame`). */
function settledFrame(lab: Lab): Promise<Canvas> {
  drawFrame(lab, UNREAD);
  return wholeFrame(lab);
}

/** Down the crack into the chamber, the quest taken up for it. */
export async function intoChamber(lab: Lab): Promise<void> {
  // (out of it first where a part before this one on a check's kept page left him there: the village's way out of a
  // run leaves him in his room, and the crack's door was never near)
  if (G.arena.room === 'trials') {
    leaveRoom();
    await lab.until(() => G.arena.room !== 'trials', DOOR_FRAMES, 'he never left the chamber');
  }
  G.profile.records.bestWave = TRIALS_WAVE;
  Object.assign(trialsOf(), { started: false, found: false, touched: false, done: false, key: false, open: false });
  acceptTrials();
  // (the Sunken Key turned without its cutscene, lab ruinswake's: round 20)
  openRuins();
  wakeChamber(); // (the chamber awake: its waking is `lab chamberwake`'s)
  const crack = villageObject('crack');
  if (!crack) throw new Error('lab: trialtunnel: the village has no crack');
  await stand(lab, crack.stand, CRACK.facing + Math.PI);
  await holdThroughDoor(lab, crack, [], null);
  await lab.until(() => G.arena.room === 'trials', DOOR_FRAMES, 'the crack never took him down');
}

/** The camera at a stand tried one way, turned to `yaw` about him: where its eye settled. */
async function triedAt(lab: Lab, tried: Try, yaw: number): Promise<Vec3> {
  faceCamera(yaw);
  zoomBy(ZOOM_OUT);
  lookBy(0, tried.pitch);
  settleCamera(G.player.pos);
  await lab.step(TURN_FRAMES);
  return G.camera.position.clone();
}

/** What every stand tried every way found (`Along`), and the first eye that broke each rule pictured. */
interface AlongPictured extends Along { shots: Pictured[] }

/** Every stand tried each of `tries`, each eye outside the passage read by its frames. */
async function eyesAlong(lab: Lab, room: Room, canary: TunnelCanary | null, tries: readonly Try[],
  least: LeastSeen): Promise<AlongPictured> {
  const draw = (): Promise<Canvas> => settledFrame(lab);
  const outside: Eye[] = [];
  const pictured = new Set<string>();
  const shots: Pictured[] = [];
  let read = 0;
  walkFromOneTime();
  for (const tried of tries) {
    await viewAs(lab, tried.view);
    for (const at of stands()) {
      await stand(lab, at.at, at.facing);
      // (the chamber eases in or out as he comes to a stand)
      await lab.step(REVEAL_FRAMES);
      for (let k = 0; k < YAWS; k++) {
        const yaw = at.facing + (k / YAWS) * Math.PI * 2;
        const eye = await triedAt(lab, tried, yaw);
        read++;
        const why = outsideOf(eye);
        if (!why) continue;
        const { frames, ...framed } = await framesAt(room, canary, at.opens, draw, G.player.model.root);
        const found: Eye = {
          stand: at.name, tried: tried.name, yaw, at: eye, outside: why, opens: at.opens, ...framed,
        };
        outside.push(found);
        least.offer(found, frames);
        if (canary === null) await pictureBroken(lab, found, pictured, shots);
      }
    }
  }
  return { outside, read, shots };
}

/** The first eye that breaks each rule pictured as the player sees it there: a count alone said nothing of whether
 *  he was hidden or only small and dim (the west leg from above, zoomed out). */
async function pictureBroken(lab: Lab, eye: Eye, pictured: Set<string>, shots: Pictured[]): Promise<void> {
  for (const rule of RULES) {
    if (pictured.has(rule.name) || !rule.broken(eye)) continue;
    pictured.add(rule.name);
    const name = `trialtunnel-broken-${RULES.indexOf(rule)}`;
    shots.push(await lab.screen(name, [`${rule.name}: ${eyeLine(eye)}`]));
  }
}

/** The boom over his shoulder in the chamber before the mouth, at its longest, looking back at the tunnel's front:
 *  how far the eye stands from his shoulder (m). */
async function chamberBoom(lab: Lab): Promise<number> {
  await viewAs(lab, 'third');
  await stand(lab, CHAMBER_STAND.at, CHAMBER_STAND.facing);
  const eye = await triedAt(lab, { view: 'third', pitch: 0, name: '' }, Math.PI);
  const p = G.player.pos;
  return Math.hypot(eye.x - p.x, eye.z - p.z);
}

/** The least of the chamber seen pictured, as `lab tunnelabove` pictures it headless: its frame as played, the tunnel
 *  alone, and the pixels counted lit (`LeastSeen`). */
function leastPictured(least: LeastSeen): Pictured[] {
  return least.pictures().map(({ name, bytes, width, height }) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    canvas.getContext('2d')?.putImageData(new ImageData(bytes, width, height), 0, 0);
    const tile = { view: 'screen', png: canvas.toDataURL('image/png'), width, height };
    const kept = name.startsWith('least') ? least.least : least.first;
    return { label: name, tiles: [tile], notes: [kept ? `${kept.eye.stand}, ${kept.eye.tried}` : ''] };
  });
}

/** The views Kenneth's pictures showed, pictured: over the shoulder pitched lowest, turned square across the passage
 *  at the steps and the bend; and from above zoomed out, across the steps and along them behind him. */
async function pictured(lab: Lab): Promise<Pictured[]> {
  const shots: Pictured[] = [];
  const [, , bend, , steps, mouth] = stands();
  for (const [view, pitch, at, turn, name] of [
    ['third', -PITCH, steps, Math.PI / 2, 'over the shoulder, pitched lowest, across the steps'],
    ['third', -PITCH, bend, Math.PI / 2, 'over the shoulder, pitched lowest, at the bend'],
    ['third', PITCH, bend, Math.PI, 'over the shoulder, pitched highest, along the passage'],
    ['third', -PITCH, mouth, Math.PI * 1.25, 'over the shoulder, pitched lowest, at the mouth, out of it'],
    ['top', 0, steps, Math.PI / 2, 'from above, zoomed out, across the steps'],
    ['top', 0, steps, Math.PI, 'from above, zoomed out, along the steps behind him'],
  ] as const) {
    await viewAs(lab, view);
    await stand(lab, at.at, at.facing);
    await triedAt(lab, { view, pitch, name }, at.facing + turn);
    const where = `${at === bend ? 'bend' : at === mouth ? 'mouth' : 'steps'}${turn === Math.PI ? '-along' : ''}${pitch > 0 ? '-high' : ''}`;
    shots.push(await lab.screen(`trialtunnel-${view}-${where}`, [name]));
  }
  return shots;
}

/** The stand in the tunnel its fog is read from: where the player stood (the chamber's middle seen through the mouth,
 *  its sides not). */
const FOG_STANDS = ["the steps' head"];
/** the turns from the stand's own facing the floor he can't see is read at (the player's shot looked back up the
 *  steps, the chamber over the top of the screen) */
const UNSEEN_TURNS = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

/** The chamber's fog of what he can't see read from above at the steps' head: the mouth's floor seen, the waterfall
 *  and the side walls unseen and drawn black (`trialFog.ts`; its canary `fog`). */
async function fogAlong(
  lab: Lab, room: Room, canary: TunnelCanary | null, lines: string[], problems: string[], parts: FogParts,
) {
  await viewAs(lab, 'top');
  const wrongs: string[] = [];
  const glidesAt: string[] = [];
  const unseenAt: string[] = [];
  const wallsAt: string[] = [];
  playRoomFog(canary === 'glow' ? 'greys' : null);
  const heads = parts.head ? stands().filter((stand) => FOG_STANDS.includes(stand.name)) : [];
  for (const at of heads) {
    await stand(lab, at.at, at.facing);
    await triedAt(lab, { view: 'top', pitch: 0, name: '' }, at.facing);
    await lab.step(REVEAL_FRAMES);
    lines.push(`the fog from above at ${at.name}${fogHides() ? '' : ' (not hiding whole)'}:`);
    for (const turn of UNSEEN_TURNS) {
      await triedAt(lab, { view: 'top', pitch: 0, name: '' }, at.facing + turn);
      await lab.step(REVEAL_FRAMES);
      const unseen = unseenLit(lab, room);
      lines.push(`  turned ${Math.round((turn * 180) / Math.PI)}°, ${unseenLine(unseen)}`);
      const dark = unseenWrong(unseen);
      if (dark) unseenAt.push(`at ${at.name} turned ${Math.round((turn * 180) / Math.PI)}° the fog ${dark}`);
      // (the rock round him drawn: from play, "not sure why this hides half the wall in front of him")
      const walls = await wallsShown(lab, room, canary === 'walls');
      lines.push(`  turned ${Math.round((turn * 180) / Math.PI)}°, ${wallsLine(walls)}`);
      const black = wallsWrong(walls);
      if (black) wallsAt.push(`at ${at.name} turned ${Math.round((turn * 180) / Math.PI)}° the fog ${black}`);
    }
    await triedAt(lab, { view: 'top', pitch: 0, name: '' }, at.facing);
    await lab.step(REVEAL_FRAMES);
    for (const read of await fogRead(lab, room, canary === 'fog')) {
      lines.push(`  ${fogLine(read)}`);
      const wrong = fogWrong(read);
      if (wrong) wrongs.push(`at ${at.name} the fog ${wrong}`);
    }
    if (glidesJudged(canary)) glidesAt.push(...await glidesThere(lab, room, canary, lines));
  }
  // (and in the tunnel's other stands, from play: "some lights flicker in the fog of war when changing views", "In
  // the tunnel")
  const othersRead = parts.others && glidesJudged(canary);
  const others = othersRead ? stands().filter((stand) => !FOG_STANDS.includes(stand.name)) : [];
  for (const at of others) {
    await stand(lab, at.at, at.facing);
    await triedAt(lab, { view: 'top', pitch: 0, name: '' }, at.facing);
    await lab.step(REVEAL_FRAMES);
    lines.push(`the switches of views at ${at.name}:`);
    glidesAt.push(...(await glidesThere(lab, room, canary, lines)).map((wrong) => `at ${at.name}, ${wrong}`));
  }
  playRoomFog(null);
  if (canary === null) problems.push(...unseenAt);
  else if (canary === 'glow') {
    if (unseenAt.length) lines.push(`canary glow caught: ${unseenAt[0]}`);
    else problems.push('canary glow: what he can\'t see read dark with the fog greying it, not hiding it');
  }
  if (canary === null) problems.push(...wallsAt);
  else if (canary === 'walls') {
    if (wallsAt.length) lines.push(`canary walls caught: ${wallsAt[0]}`);
    else problems.push('canary walls: the walls read drawn with the fog\'s old lines through them');
  }
  if (canary === null) problems.push(...wrongs);
  else if (canary === 'fog') {
    if (wrongs.length) lines.push(`canary fog caught: ${wrongs[0]}`);
    else problems.push('canary fog: the fog read right with the room\'s sight taken away');
  }
  if (canary === null) problems.push(...glidesAt);
  else if (canary === 'glide' || canary === 'third') {
    if (glidesAt.length) lines.push(`canary ${canary} caught: ${glidesAt.join('; ')}`);
    else problems.push(`canary ${canary}: the fog read right through the switches as the canary played it`);
  }
}

/** Whether the switches of views are judged in a run with `canary`: the fog's and the glow's canaries read the
 *  settled view alone, and the switches at seven stands took them past 15 minutes. */
const glidesJudged = (canary: TunnelCanary | null): boolean =>
  canary === null || canary === 'glide' || canary === 'third';

/** the switches' frames with a glow where he can't see, pictured for the run's moments */
const glideShots: Pictured[] = [];

/** the frames a view is given to settle before a switch is read from it */
const VIEW_SETTLE = 60;

/**
 * Where he stands, the fog read through a switch of views up to above and back, the cut's fades let go as the game
 * eases them (`trialFogGlide.ts`), its lines added; what's wrong in it.
 */
async function glidesThere(lab: Lab, room: Room, canary: TunnelCanary | null, lines: string[]): Promise<string[]> {
  await lab.useView('third');
  holdCutFades(false);
  try {
    await lab.step(VIEW_SETTLE);
    const played = canary === 'glide' ? 'eased' : canary === 'third' ? 'always' : null;
    const glides = await fogGlides(lab, room, played);
    lines.push(...glides.lines.map((line) => `  ${line}`));
    glideShots.push(...glides.shots);
    return glides.wrongs;
  } finally {
    holdCutFades(true);
    await lab.useView('top');
    await lab.step(VIEW_SETTLE);
  }
}

/** The dark round the tunnel from every eye along it, and the chamber's boom past the mouth, read into `lines`. */
async function eyesAndBoom(
  lab: Lab, room: Room, canary: TunnelCanary | null, lines: string[], problems: string[], above: boolean,
): Promise<Pictured[]> {
  const tries = above ? TRIES.filter((tried) => tried.view === 'top') : TRIES;
  const least = new LeastSeen();
  const along = await eyesAlong(lab, room, canary, tries, least);
  judged(along, canary, tries, lines, problems);
  lines.push(...least.firstGrids());
  if (above) return [...along.shots, ...leastPictured(least)];
  const boom = await chamberBoom(lab);
  lines.push(`in the chamber before the mouth the boom reaches ${boom.toFixed(2)} m (the chamber's own)`);
  if (boom < CHAMBER_BOOM) problems.push(`in the chamber the boom reached ${boom.toFixed(2)} m, under ${CHAMBER_BOOM}`);
  return along.shots;
}

/** The eyes and the boom, the room's fog of what he can't see taken away for the `room` canary: from above it
 *  hides the room shown round the tunnel black too, and the canary went unseen by the dark's own rule. */
async function eyesAndBoomAlone(
  lab: Lab, room: Room, canary: TunnelCanary | null, lines: string[], problems: string[], above = false,
): Promise<Pictured[]> {
  const sight = room.sight;
  if (canary === 'room') room.sight = undefined;
  try {
    return await eyesAndBoom(lab, room, canary, lines, problems, above);
  } finally {
    room.sight = sight;
  }
}

/** `lab trialtunnel`, the room's cut read settled from each eye (`cutAtOnce`: its fades are `trialzoom`'s). */
export async function trialTunnel(lab: Lab, options: TrialTunnelOptions): Promise<Report> {
  return withoutPrompt(() => cutAtOnce(() => tunnelRead(lab, options)));
}

/** The dark round the tunnel read from every way along it; the chamber's boom past the mouth. */
async function tunnelRead(lab: Lab, options: TrialTunnelOptions): Promise<Report> {
  await toVillage(lab);
  const room: Room | undefined = builtRoom('trials');
  if (!room) return { text: 'no stone chamber in this tree', problems: ['no trials room built'] };
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
  glideShots.length = 0;
  try {
    // The main side of --ab predates the shared face and shortcut. Walk in there as before.
    if (options.portal && !options.canary && 'PORTAL_FACE' in shape) {
      const zStart = shape.PORTAL_FACE.z - 3;
      goAsLoadedWith('stairs');
      await lab.until(() => G.arena.room === 'trials' && Math.abs(G.player.pos.z - zStart) < 0.05,
        900, 'the stairs preview never reached the portal');
      await lab.step(15);
      const { x, z } = G.player.pos;
      lines.push(`?go=stairs at (${x.toFixed(2)}, ${z.toFixed(2)}), facing ${G.player.facing.toFixed(2)}`);
      if (Math.abs(x) > 0.05 || Math.abs(z - zStart) > 0.05 || Math.cos(G.player.facing) < 0.99)
        problems.push('stairs preview did not settle facing the opening');
      moments.push(await lab.screen('stairs-preview', ['Arrival from the preview link']));
    } else await intoChamber(lab);
    if (options.above) {
      moments.push(...await eyesAndBoomAlone(lab, room, options.canary, lines, problems, true));
      return { text: lines.join('\n'), problems, moments };
    }
    // (the walk through the portal goes with the fog's half: `lab check` runs the parts side by side)
    if (!options.canary && !options.eyesOnly && !options.glidesOnly) await portalWalk(lab, lines, problems, moments);
    if (options.portal && !options.canary) return { text: lines.join('\n'), problems, moments };
    if (options.glidesOnly) {
      await fogAlong(lab, room, options.canary, lines, problems, { head: false, others: true });
      return { text: lines.join('\n'), problems, moments: [...moments, ...glideShots] };
    }
    if (!options.fogOnly || options.canary === 'shroud') {
      lines.push('walked in at the mouth, over his shoulder and through the eyes:');
      problems.push(...await shroudWalks(lab, room, options.canary === 'shroud', lines));
    }
    if (options.canary === 'shroud') return { text: lines.join('\n'), problems, moments };
    if (!options.fogOnly) moments.push(...await eyesAndBoomAlone(lab, room, options.canary, lines, problems));
    const fogParts = { head: true, others: !options.headOnly };
    if (!options.eyesOnly) await fogAlong(lab, room, options.canary, lines, problems, fogParts);
    moments.push(...glideShots);
    if (options.canary === null && !options.fogOnly) moments.push(...(await pictured(lab)));
  } finally {
    await toVillage(lab);
  }
  return { text: lines.join('\n'), problems, moments };
}
