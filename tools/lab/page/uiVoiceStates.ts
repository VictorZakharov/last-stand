// `lab ui`'s `voiceStates` and `voiceStatesTouch`: party voice in the run's party frames (`src/ui/voiceControls.ts`),
// planted in every way it can stand: not joined, someone in it, asking for the microphone, blocked, live, talking,
// muted by the player and by themselves, cut off. Each state must read without its colour (a mark or a caption no
// other state of that cell has), stand inside its card with every card as large as in every other state, keep clear of
// the rest of the screen, and on touch give a finger its room; an open mic must show with the frames out of sight.
// Its canary says every state by colour alone.
import { CLASSES } from '../../../src/data/classes';
import type { VoicePartner, VoiceState, VoiceTrouble } from '../../../src/net/voice';
import { perfClock } from '../../../src/ui/perfHud';
import { frameProbe } from '../../../src/ui/kit/kitCounts';
import type { Found } from './uiKit';
import type { Clip, Lab, Pictured } from './lab';
import { boxOf } from './lab';
import { touchMode } from './uiTouch';

/** The controls and the frames as the commit has them (none on one before them). */
interface Controls { VOICE_SHOWN: { state: VoiceState | null; colourAlone: boolean } }
interface Frames { partyCardsDrawn(): { card: Box | null; voice?: Box | null; name: Box | null }[] }
type Box = { x: number; y: number; w: number; h: number };
const VOICE = Object.values(import.meta.glob<Controls>('../../../src/ui/voiceControls.ts', { eager: true }))[0];
const PARTY = Object.values(import.meta.glob<Frames>('../../../src/ui/partyPanel.ts', { eager: true }))[0];

const NAMES = ['Ava', 'Ben', 'Wilhelmina Grove'];
const CLASS_IDS = ['ranger', 'mage', 'warrior', 'mage'];
/** frames for the page's frames to reach the drawn ones, and for a state planted to be laid out */
const FOLLOW_FRAMES = 4;
/** the least side a finger presses (css px, a rounding's pixel off 44) */
const FINGER = 43;
/** the frames a cost is read over, and the most the talking lights may add to one (ms) */
const COST_FRAMES = 60;
const COST_MOST = 0.3;
/** the room round the frames in a picture (css px) */
const PICTURE_PAD = 12;
/** what the controls must stand clear of */
const OTHERS = ['#minimap-wrap', '#btn-pause', '#btn-full', '#btn-view', '#btn-scores', '#btn-chat', '#wavebadge'];
/** the problem the canary must raise */
export const VOICE_CANARY = { name: 'by its colour alone', what: 'every state said by its colour alone' };

/** A partner as planted: in voice and heard, unless said otherwise. */
function partner(at: number, change: Partial<VoicePartner> = {}): VoicePartner {
  return { id: `lab-${at}`, tag: NAMES[at], state: 'on', muted: false, quiet: false, talking: false, ...change };
}
const outs = (): VoicePartner[] => NAMES.map((_, at) => partner(at, { state: 'out' }));

/** Voice not on, `trouble` why. */
function off(trouble: VoiceTrouble | null, partners = outs()): VoiceState {
  return { phase: 'off', trouble, open: false, talking: false, partners };
}
/** Voice on. */
function live(open: boolean, talking: boolean, partners: VoicePartner[]): VoiceState {
  return { phase: 'live', trouble: null, open, talking, partners };
}

/** Every state planted, by the name its picture takes. */
const ROUNDS: [string, VoiceState][] = [
  ['not-joined', off(null)],
  ['someone-in', off(null, [partner(0), partner(1, { state: 'out' }), partner(2, { state: 'out' })])],
  ['connecting', { ...off(null), phase: 'connecting' }],
  ['asking', { ...off(null), phase: 'asking' }],
  ['blocked', off('blocked')],
  ['no-mic', off('nomic')],
  ['newcomer', off('party')],
  ['lost', off('lost')],
  ['alone', live(true, false, outs())],
  ['live', live(true, false, [partner(0, { talking: true }), partner(1), partner(2, { state: 'connecting' })])],
  ['talking', live(true, true, [partner(0), partner(1, { muted: true }), partner(2, { quiet: true })])],
  ['muted', live(false, false, [partner(0), partner(1, { state: 'lost' }), partner(2, { state: 'out' })])],
];
/** the round left showing while the state is pictured */
const SHOWN = ROUNDS[9][1];

const party = (): HTMLElement => document.querySelector<HTMLElement>('#party')!;

/** The party's four frames as `tagFor` writes them. */
function plantFrames(): void {
  for (const [at, classId] of CLASS_IDS.entries()) {
    const frame = document.createElement('div');
    frame.className = at ? 'pf lab-voice' : 'pf self lab-voice';
    frame.style.setProperty('--class-colour', CLASSES[classId].accent);
    frame.dataset.cls = classId;
    if (at) frame.dataset.peer = `lab-${at - 1}`;
    const life = 90 - at * 20;
    frame.innerHTML = `<span class="pf-portrait" hidden></span><div class="pf-content"><div class="pf-heading">`
      + `<span class="pf-name">${at ? NAMES[at - 1] : 'Ken'}</span><span class="pf-class">${classId}</span></div>`
      + `<div class="pf-bar"><div class="pf-fill" style="width:${life}%"></div>`
      + `<div class="pf-mend"></div></div>`
      + `<div class="pf-state"></div></div><div class="pf-plus">+</div>`;
    party().appendChild(frame);
  }
}

/** The frames planted with voice live, in touch mode where asked. */
export async function openVoiceStates(lab: Lab, touch: boolean): Promise<void> {
  if (touch) await touchMode(lab);
  plantFrames();
  if (VOICE) VOICE.VOICE_SHOWN.state = SHOWN;
  await lab.step(FOLLOW_FRAMES);
}

/** The planted frames and state taken away. */
export function closeVoiceStates(): void {
  for (const frame of party().querySelectorAll('.lab-voice')) frame.remove();
  party().style.display = '';
  if (VOICE) Object.assign(VOICE.VOICE_SHOWN, { state: null, colourAlone: false });
}

/** An element's box as the kit draws it, none where it isn't shown. */
function drawnBox(selector: string): Box | null {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) return null;
  const box = boxOf(element);
  return box.width > 1 && box.height > 1 ? { x: box.left, y: box.top, w: box.width, h: box.height } : null;
}

/** Whether `inner` lies within `outer`, to a pixel. */
function inside(inner: Box, outer: Box): boolean {
  return inner.x >= outer.x - 1 && inner.y >= outer.y - 1
    && inner.x + inner.w <= outer.x + outer.w + 1 && inner.y + inner.h <= outer.y + outer.h + 1;
}
/** Whether two boxes share more than a pixel's edge. */
function meet(one: Box, other: Box): boolean {
  return one.x + one.w > other.x + 1 && other.x + other.w > one.x + 1
    && one.y + one.h > other.y + 1 && other.y + other.h > one.y + 1;
}

const buttons = (key: string): HTMLButtonElement[] =>
  [...document.querySelectorAll<HTMLButtonElement>(`#voice [data-voice="${key}"]:not([hidden])`)];

/** What one state must hold; `sizes` the cards' in the first, `says` what each way of standing was said by. */
function roundChecked(name: string, sizes: { first?: string }, says: Map<string, string>, found: Found): void {
  const touch = document.body.classList.contains('touch');
  const problem = (what: string): void => { found.problems.push(`voiceStates ${name}: ${what}`); };
  const cards = PARTY!.partyCardsDrawn();
  const boxes = cards.flatMap((drawn) => (drawn.card ? [drawn.card] : []));
  const size = boxes.map((box) => [box.x, box.y, box.w, box.h].map(Math.round).join(',')).join(' ');
  sizes.first ??= size;
  if (boxes.length !== CLASS_IDS.length) problem(`${boxes.length} cards drawn`);
  if (size !== sizes.first) problem(`the cards moved: ${size}, not ${sizes.first}`);
  cards.forEach(({ card, voice, name: title }, at) => {
    if (!voice || !card) return;
    if (!inside(voice, card)) problem(`card ${at}'s voice runs past it`);
    if (title && meet(title, voice)) problem(`card ${at}'s name lies over its voice`);
    if (touch && Math.min(voice.w, voice.h) < Math.min(FINGER, voice.w + 5)) {
      problem(`card ${at}'s voice is ${Math.round(voice.w)}x${Math.round(voice.h)} px, too small for a finger`);
    }
  });
  if (!cards[0]?.voice) problem("the player's own card has no mic");
  const extras = [
    drawnBox('#voice [data-voice="leave"]:not([hidden])'),
    drawnBox('#voice [role="status"]'),
  ];
  for (const extra of extras) {
    if (!extra) continue;
    if (!inside(extra, { x: 0, y: 0, w: innerWidth, h: innerHeight })) problem('part of it is off the screen');
    if (boxes.some((box) => meet(extra, box))) problem('part of it lies over a card');
    for (const other of OTHERS) {
      const box = drawnBox(other);
      if (box && meet(extra, box)) problem(`part of it lies over ${other}`);
    }
  }
  buttons('cell').forEach((button, at) => {
    const label = button.getAttribute('aria-label') ?? '';
    if (!label) problem('a control has no name');
    // (what it does, its name aside: two ways of standing must never look alike)
    const pressed = button.getAttribute('aria-pressed') ?? '';
    const means = NAMES.reduce((text, tag) => text.replaceAll(tag, '*'), label) + pressed;
    const look = `${at ? 'partner' : 'own'} ${button.dataset.mark} ${button.dataset.caption}`;
    const other = says.get(look);
    if (!button.dataset.caption || (other !== undefined && other !== means)) {
      problem(`"${label}" is told from "${other ?? 'the rest'}" by its colour alone`);
    }
    says.set(look, means);
  });
  const words = document.querySelector('#voice [role="status"]')?.textContent;
  found.lines.push(`  ${name}: ${buttons('cell').map((b) => b.dataset.caption || '?').join(', ')}; "${words}"`);
}

/** What the UI drawn by the engine costs a frame with `state` standing (ms of the page, the middle of the frames). */
async function costOf(lab: Lab, state: VoiceState): Promise<number> {
  const clock = perfClock.now;
  const prior = frameProbe.measure;
  let ms = 0;
  VOICE!.VOICE_SHOWN.state = state;
  await lab.step(FOLLOW_FRAMES);
  const frames: number[] = [];
  perfClock.now = () => window.__labClock.realNow();
  frameProbe.measure = (_, took) => { ms += took; };
  for (let at = 0; at < COST_FRAMES; at++) {
    ms = 0;
    await lab.step(1);
    frames.push(ms);
  }
  frameProbe.measure = prior;
  perfClock.now = clock;
  return frames.sort((a, b) => a - b)[COST_FRAMES >> 1];
}

/** The light round everyone talking weighed against nobody talking. */
async function costChecked(lab: Lab, found: Found): Promise<void> {
  const talking = NAMES.map((_, at) => partner(at, { talking: true }));
  const still = await costOf(lab, live(true, false, NAMES.map((_, at) => partner(at))));
  const all = await costOf(lab, live(true, true, talking));
  found.lines.push(`  the UI's page time a frame: ${still.toFixed(2)} ms with nobody talking, `
    + `${all.toFixed(2)} with everyone`);
  if (all - still > COST_MOST) found.problems.push(`voiceStates: talking costs ${(all - still).toFixed(2)} ms a frame`);
}

/** Every state planted and checked, then the frames put out of sight with the mic open. */
async function check(canary: boolean, lab: Lab): Promise<Found> {
  const found: Found = { lines: [], problems: [] };
  if (!VOICE || !PARTY) return { lines: [], problems: ['voiceStates: no voice in the frames to read'] };
  VOICE.VOICE_SHOWN.colourAlone = canary;
  const sizes: { first?: string } = {};
  const says = new Map<string, string>();
  for (const [name, state] of ROUNDS) {
    VOICE.VOICE_SHOWN.state = state;
    await lab.step(FOLLOW_FRAMES);
    roundChecked(name, sizes, says, found);
  }
  await costChecked(lab, found);
  VOICE.VOICE_SHOWN.state = SHOWN;
  party().style.display = 'none';
  await lab.step(FOLLOW_FRAMES);
  const pill = drawnBox('#voice [data-voice="pill"]:not([hidden])');
  found.lines.push(`  frames out of sight: the open mic's button ${pill ? 'shows' : 'missing'}`);
  if (!pill) found.problems.push('voiceStates: the mic is open and nothing shows it');
  party().style.display = '';
  VOICE.VOICE_SHOWN.colourAlone = false;
  await lab.step(FOLLOW_FRAMES);
  return found;
}

/** The corner of the screen the frames and what stands beside them take. */
function corner(): Clip {
  const boxes = PARTY!.partyCardsDrawn().flatMap((drawn) => (drawn.card ? [drawn.card] : []));
  const words = drawnBox('#voice [role="status"]');
  if (words) boxes.push(words);
  const right = Math.max(...boxes.map((box) => box.x + box.w));
  const bottom = Math.max(...boxes.map((box) => box.y + box.h));
  return {
    x: 0, y: 0,
    width: Math.min(innerWidth, right + PICTURE_PAD), height: Math.min(innerHeight, bottom + PICTURE_PAD),
  };
}

/** A picture of each state. */
async function pictures(lab: Lab): Promise<Pictured[]> {
  const shots: Pictured[] = [];
  if (!VOICE || !PARTY) return shots;
  const touch = document.body.classList.contains('touch') ? '-touch' : '';
  for (const [name, state] of ROUNDS) {
    VOICE.VOICE_SHOWN.state = state;
    await lab.step(FOLLOW_FRAMES);
    shots.push(await lab.screen(`voice${touch}-${name}`, [name], corner()));
  }
  VOICE.VOICE_SHOWN.state = SHOWN;
  await lab.step(FOLLOW_FRAMES);
  return shots;
}

/** The two states' check and pictures. */
export const VOICE_STATES = { check, pictures };
