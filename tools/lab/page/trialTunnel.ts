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
import { toVillage } from './village';
import { drawFrame, type Canvas, type CanvasBox } from './light';
import {
  framesAt, judged, outsideOf, stands, walkFromOneTime, LeastSeen, PITCH, REVEAL_FRAMES, TRIES, TURN_FRAMES, YAWS,
  ZOOM_OUT,
  type Along, type Eye, type Stand, type Try, type TunnelCanary,
} from './trialTunnelRules';
import { G } from '../../../src/state';
import { villageObject } from '../../../src/game/village';
import { faceCamera, lookBy, settleCamera, zoomBy } from '../../../src/core/renderer';
import { acceptTrials, openRuins, trialsOf, wakeChamber } from '../../../src/game/trialsQuest';
import { goAsLoadedWith } from '../../../src/game/pr1286Go';
import { CRACK, TRIALS_WAVE } from '../../../src/data/sunkenTrials';
import { TUNNEL } from '../../../src/world/trials/shape';
import * as shape from '../../../src/world/trials/shape';
import type { Room } from '../../../src/world/rooms';
import { builtRoom } from './roomFrame';

export type { TunnelCanary };

/** `lab trialtunnel`'s options: the canary planted, if any; the portal's walks alone; the eyes from above alone
 *  (`above`: the part the lab's headless host runs too, `tools/lab/headless`). */
export interface TrialTunnelOptions { canary: TunnelCanary | null; portal: boolean; above?: boolean }

/** a stand in the chamber, before the mouth, facing into it: the boom there reaches out as the chamber's own */
const CHAMBER_STAND: Stand = { name: 'in the chamber before the mouth', at: [0, TUNNEL.mouth - 3], facing: 0, opens: 1 };
/** how long the boom must be there at the least (m) */
const CHAMBER_BOOM = 3;
/** a frame read only to be drawn: the engine shows a mesh's `visible` a frame late */
const UNREAD: CanvasBox = { left: 0, bottom: 0, width: 1, height: 1 };

/** The frame after one drawn and left unread: drawn as the engine shows what's hidden or shown now. */
function settledFrame(lab: Lab): Canvas {
  drawFrame(lab, UNREAD);
  return drawFrame(lab);
}

/** Down the crack into the chamber, the quest taken up for it. */
export async function intoChamber(lab: Lab): Promise<void> {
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
  settleCamera(G.player.pos);
  zoomBy(ZOOM_OUT);
  lookBy(0, tried.pitch);
  await lab.step(TURN_FRAMES);
  return G.camera.position.clone();
}

/** Every stand tried each of `tries`, each eye outside the passage read by its frames. */
async function eyesAlong(lab: Lab, room: Room, canary: TunnelCanary | null, tries: readonly Try[],
  least: LeastSeen): Promise<Along> {
  const outside: Eye[] = [];
  let read = 0;
  const draw = async (): Promise<Canvas> => settledFrame(lab);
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
        const looked = { stand: at.name, tried: tried.name, yaw, at: eye, outside: why, opens: at.opens, ...framed };
        outside.push(looked);
        least.offer(looked, frames);
      }
    }
  }
  return { outside, read };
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

/** The dark round the tunnel read from every way along it; the chamber's boom past the mouth. */
export async function trialTunnel(lab: Lab, options: TrialTunnelOptions): Promise<Report> {
  await toVillage(lab);
  const room: Room | undefined = builtRoom('trials');
  if (!room) return { text: 'no stone chamber in this tree', problems: ['no trials room built'] };
  const lines: string[] = [];
  const problems: string[] = [];
  const moments: Pictured[] = [];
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
    if (!options.canary && !options.above) await portalWalk(lab, lines, problems, moments);
    if (options.portal && !options.canary) return { text: lines.join('\n'), problems, moments };
    const tries = options.above ? TRIES.filter((tried) => tried.view === 'top') : TRIES;
    const least = new LeastSeen();
    judged(await eyesAlong(lab, room, options.canary, tries, least), options.canary, tries, lines, problems);
    lines.push(...least.firstGrids());
    if (options.above) moments.push(...leastPictured(least));
    if (options.above) return { text: lines.join('\n'), problems, moments };
    const boom = await chamberBoom(lab);
    lines.push(`in the chamber before the mouth the boom reaches ${boom.toFixed(2)} m (the chamber's own)`);
    if (boom < CHAMBER_BOOM) problems.push(`in the chamber the boom reached ${boom.toFixed(2)} m, under ${CHAMBER_BOOM}`);
    if (options.canary === null) moments.push(...(await pictured(lab)));
  } finally {
    await toVillage(lab);
  }
  return { text: lines.join('\n'), problems, moments };
}
