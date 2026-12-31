// `lab resolution`: the pause menu's Resolution draws what it says at every quality level. From the owner, after the
// levels took the share of the screen's pixels over (#1256) and players said resolution and quality didn't work as
// meant: "lets bring back resolution slider we removed yesterday.... but have an Auto option, which will be the
// default, but they could tweak if they want". Each choice of the row (Auto, 100%, 75%, 50%, 25%) is pressed, then
// each level of Graphics, both by the menu's own buttons, and the engine's scene is read once it's sized: Auto must
// draw the level's own share (`sceneShare` in data/quality.ts), a fixed choice its share at every level, and the
// row must say what's drawn (its lit button, Auto's share beside it). Auto's steps go by the level alone
// (`useQuality`, as they do), never through the menu: a choice must hold through them too (#1241's review found a
// cap that silently lowered a player's 100%). A Resolution kept from before #1256 (a cookie of a fixed share the
// player may not know of) must be let go at the next boot. `--canary` lowers the scene to the level's share after
// every switch, as a cap would: each fixed choice off the level's share must be caught.
import type { Lab, Report } from './lab';
import { QUALITY, QUALITY_ORDER, type QualityLevel } from '../../../src/data/quality';
import * as quality from '../../../src/core/quality';
import { setResolutionShare } from '../../../src/core/renderer';
import { rustSceneSize } from '../../../src/engine';
import { PIPELINES } from '../../../src/engine/pipelinesAside';
import { G } from '../../../src/state';
import { AdditiveBlending, BackSide, Mesh, shapes, UnlitMaterial } from './sceneApi.ts';
import { readCookie, writeCookie } from '../../../src/core/cookies';

/** Resolution settings to verify against the drawn frame. */
export interface ResolutionOptions {
  /** the scene lowered to the level's share after every switch, a choice overridden as a cap would: caught */
  canary?: boolean;
}

/** the row's choices as its buttons name them (`data-r`) */
const CHOICES = ['auto', '1', '0.75', '0.5', '0.25'] as const;
type Choice = (typeof CHOICES)[number];

/** the most frames a switch may take for the engine to draw the scene at its new size */
const SIZED_WITHIN = 30;
/** the cookies the Resolution was kept in before #1256 and since this PR */
const OLD_COOKIE = 'last-stand-resolution';
const COOKIE = 'last-stand-scene-resolution';

/** What a commit's core/quality.ts has of the Resolution: none on one from #1256 to this PR. */
interface ResolutionApi {
  resolutionSetting: () => 'auto' | number;
  setResolution: (choice: 'auto' | number) => void;
  initQuality: () => void;
}
const api = (): ResolutionApi | null => {
  const own = quality as Partial<ResolutionApi>;
  return own.resolutionSetting && own.setResolution ? own as ResolutionApi : null;
};

/** The screen's pixels across: what the scene's width is a share of. */
const screenWidth = (): number => Math.floor(innerWidth * (devicePixelRatio || 1));

/** The scene's width at `share` of the screen's pixels each way, as `sceneSize` in core/renderer.ts sizes it. */
const widthAt = (share: number): number => Math.floor(innerWidth * ((devicePixelRatio || 1) * share));

/** The share a choice must draw at `level`. */
const shareOf = (choice: Choice, level: QualityLevel): number =>
  choice === 'auto' ? QUALITY[level].sceneShare ?? 1 : Number(choice);

const percent = (share: number): string => `${Math.round(share * 100)}%`;

/** A button of the pause menu pressed as the player presses it, if it's there. */
function press(selector: string): boolean {
  const button = document.querySelector<HTMLElement>(selector);
  button?.click();
  return Boolean(button);
}

/** What the Resolution row says is drawn: the share its lit button names, or Auto's own beside it. */
function rowSays(): { lit: string | null; share: number | null } {
  const lit = document.querySelector<HTMLElement>('#opt-resolution button.active');
  if (!lit) return { lit: null, share: null };
  const choice = lit.dataset.r ?? '';
  if (choice !== 'auto') return { lit: choice, share: Number(choice) };
  const said = /(\d+)%/.exec(lit.querySelector('small')?.textContent ?? '');
  return { lit: choice, share: said ? Number(said[1]) / 100 : null };
}

/** Frames until the engine draws the scene `width` across; how many it took (Infinity: never within the limit). */
async function sizedTo(lab: Lab, width: number): Promise<number> {
  for (let frame = 1; frame <= SIZED_WITHIN; frame++) {
    await lab.step(1);
    if (Math.abs(rustSceneSize().width - width) <= 1) return frame;
  }
  return Infinity;
}

/** One stop read: the scene's share drawn against what it must be, and what the row says. */
interface Read {
  drawn: number;
  wanted: number;
  frames: number;
  says: { lit: string | null; share: number | null } | null;
}

/** The stop's reading in a cell: the share drawn, starred where it's wrong. */
const cellOf = (read: Read): string => `${percent(read.drawn)}${read.frames === Infinity ? '!' : ''}`;

/** The level's switch, then the canary's cap if planted, then the scene read once it's sized. */
async function readStop(lab: Lab, choice: Choice, level: QualityLevel, canary: boolean, menu: boolean): Promise<Read> {
  if (canary) setResolutionShare(QUALITY[level].sceneShare ?? 1);
  const wanted = shareOf(choice, level);
  const frames = await sizedTo(lab, widthAt(wanted));
  const drawn = rustSceneSize().width / screenWidth();
  return { drawn, wanted, frames, says: menu ? rowSays() : null };
}

/** The problems of a stop: not drawn at its share, or the row saying another. */
function problemsOf(read: Read, where: string, choice: Choice): string[] {
  const problems: string[] = [];
  if (read.frames === Infinity) {
    problems.push(`${where}: the scene is drawn at ${percent(read.drawn)}, the setting's is ${percent(read.wanted)}`);
  }
  if (!read.says) return problems;
  if (read.says.lit !== choice) problems.push(`${where}: the row lights ${read.says.lit ?? 'nothing'}, not ${choice}`);
  else if (read.says.share === null || Math.abs(read.says.share - read.drawn) > 0.006) {
    const said = read.says.share === null ? 'no share' : percent(read.says.share);
    problems.push(`${where}: the row says ${said}, the scene is drawn at ${percent(read.drawn)}`);
  }
  return problems;
}

/** the frames a Resolution's switch is watched for, after its scene is sized: a pipeline asked late, a draw left out */
const SWITCH_WATCH = 20;

/** What the switches of the Resolution asked of the engine in play, at one level. */
interface Asked {
  late: number;
  leftOut: number;
}

/** The switches' canary: a box of a blending, side and depth writing none else has, before the hero, whose pipeline
 *  is first asked for as the switches begin, as a switch that made one would. */
function plantedBox(): Mesh {
  const material = new UnlitMaterial({ color: 0xff00ff, blending: AdditiveBlending, side: BackSide, depthWrite: true });
  const box = new Mesh(shapes.box(0.5, 0.5, 0.5), material);
  box.position.set(G.player.pos.x, 1, G.player.pos.z);
  return box;
}

/** Each choice pressed in turn at `level`, from the last: the pipelines first asked for in play
 *  (`PIPELINES.late`) and the draws left out for one compiling (`PIPELINES.unready`) over its frames; with
 *  `plant`, the canary's box shown as they begin. */
async function switchesAsk(lab: Lab, level: QualityLevel, plant = false): Promise<Asked> {
  press(`#opt-quality [data-q="${level}"]`);
  await sizedTo(lab, widthAt(shareOf('auto', level)));
  await lab.step(SWITCH_WATCH);
  const lateBefore = PIPELINES.late;
  let leftOut = 0;
  const box = plant ? plantedBox() : null;
  if (box) G.scene.add(box);
  for (const choice of [...CHOICES.slice(1), 'auto'] as const) {
    press(`#opt-resolution [data-r="${choice}"]`);
    for (let frame = 0; frame < SIZED_WITHIN + SWITCH_WATCH; frame++) {
      PIPELINES.unready = 0;
      await lab.step(1);
      leftOut += PIPELINES.unready;
    }
  }
  if (box) {
    G.scene.remove(box);
    (box.material as UnlitMaterial).dispose();
  }
  return { late: PIPELINES.late - lateBefore, leftOut };
}

/** A Resolution kept from before #1256 let go as the game boots, and the player's own kept: the lines said. */
function keptAcrossBoots(own: ResolutionApi, problems: string[]): string[] {
  const lines: string[] = [];
  writeCookie(OLD_COOKIE, '0.5');
  writeCookie(COOKIE, 'auto');
  own.initQuality();
  if (own.resolutionSetting() !== 'auto') {
    problems.push(`a Resolution of 50% kept from before #1256 booted at ${own.resolutionSetting()}, not Auto`);
  }
  if (readCookie(OLD_COOKIE)) problems.push('the Resolution kept from before #1256 is still kept after a boot');
  lines.push(`kept from before #1256 (50%): booted at ${own.resolutionSetting()}, the old cookie `
    + `${readCookie(OLD_COOKIE) ? 'kept' : 'let go'}`);
  writeCookie(COOKIE, '0.75');
  own.initQuality();
  if (own.resolutionSetting() !== 0.75) problems.push(`a Resolution of 75% kept booted at ${own.resolutionSetting()}`);
  lines.push(`the player's 75% kept: booted at ${own.resolutionSetting()}`);
  return lines;
}

/** Compare the selected resolution with the actual render size. */
export async function resolution(lab: Lab, options: ResolutionOptions): Promise<Report> {
  const problems: string[] = [];
  const lines: string[] = [];
  const counts: Record<string, number> = {};
  const own = api();
  const hasRow = document.querySelector('#opt-resolution') !== null;
  const canary = Boolean(options.canary);
  const setting = quality.qualitySetting();
  const drawing = lab.drawing;
  lab.drawing = true;
  let caught = 0;
  try {
    lines.push(`the screen ${screenWidth()} px across (${innerWidth}x${innerHeight} css px at ${devicePixelRatio})`);
    if (!own || !hasRow) problems.push('the pause menu has no Resolution with Auto (core/quality.ts setResolution)');
    if (own) lines.push(...keptAcrossBoots(own, problems));
    const choices = own && hasRow ? CHOICES : (['auto'] as const);
    lines.push(`${'Resolution'.padEnd(12)}${QUALITY_ORDER.map((level) => level.padStart(9)).join('')}  (by the menu)`);
    // (Auto's steps go by `useQuality`'s way alone, `apply`: the setting itself left as it is, or Auto would try the
    // level above on the lab's quick frames and switch under the reading)
    for (const via of ['menu', 'auto steps'] as const) {
      for (const choice of choices) {
        if (own && hasRow && !press(`#opt-resolution [data-r="${choice}"]`)) problems.push(`no ${choice} button`);
        const cells: string[] = [];
        for (const level of QUALITY_ORDER) {
          if (via === 'menu') press(`#opt-quality [data-q="${level}"]`);
          else quality.useQuality(level);
          const read = await readStop(lab, choice, level, canary, via === 'menu' && hasRow);
          const found = problemsOf(read, `${choice} at ${level} (${via})`, choice);
          counts[`${choice}@${level} ${via} drawn %`] = Math.round(read.drawn * 100);
          if (canary) caught += found.length;
          else problems.push(...found);
          cells.push(cellOf(read).padStart(9));
        }
        lines.push(`${choice.padEnd(12)}${cells.join('')}${via === 'menu' ? '' : '  (Auto\'s steps)'}`);
      }
    }
    // (switched live: each choice pressed at each level asks the engine for no pipeline and leaves no draw out)
    if (own && hasRow && !canary) {
      for (const level of QUALITY_ORDER) {
        const asked = await switchesAsk(lab, level);
        counts[`${level} switches late pipelines`] = asked.late;
        counts[`${level} switches draws left out`] = asked.leftOut;
        lines.push(`every choice in turn at ${level}: ${asked.late} pipelines first asked for in play, `
          + `${asked.leftOut} draws left out`);
        if (asked.late > 0 || asked.leftOut > 0) {
          problems.push(`a switch of the Resolution at ${level} asked for ${asked.late} pipelines in play and left `
            + `${asked.leftOut} draws out`);
        }
      }
    }
    if (own && hasRow && canary) {
      const asked = await switchesAsk(lab, 'high', true);
      lines.push(`the canary's box shown as the switches begin: ${asked.late} pipelines first asked for in play, `
        + `${asked.leftOut} draws left out`);
      if (asked.late === 0 && asked.leftOut === 0) {
        problems.push('the switches\' canary was missed: a box of a blending of its own asked for nothing in play');
      }
    }
    if (canary) {
      lines.push(`the canary: the scene lowered to the level's share after every switch, ${caught} stops caught`);
      if (caught === 0) problems.push('the canary was missed: a choice lowered to the level\'s share read as drawn');
    }
  } finally {
    if (own && hasRow) press('#opt-resolution [data-r="auto"]');
    quality.setQuality(setting);
    lab.drawing = drawing;
  }
  lines.push('(! : not drawn at the setting\'s share within the frames a switch may take)');
  return { text: lines.join('\n'), problems, counts };
}
