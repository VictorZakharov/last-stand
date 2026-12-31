// The Dev panel's Fine tune: the Warrior's kit's numbers on sliders, tried in play (`core/tuning.ts`'s tunables, by name). What
// was moved is kept across a reload, and Copy changes puts them on the clipboard as `name.field=value;...`, the form the lab's
// `--tune` and the pose studio's `--set` take, to be written into the code (docs/agents/warrior-kit.md says where each lives).
import { dialsOf, tune, tuned } from '../core/tuning';
import { copyText } from '../ui/clipboard';

/** A number on a slider: its tunable's path, what it's called, and its least, most and step. */
interface Dial { path: string; says: string; least: number; most: number; step: number }
interface Group { name: string; dials: Dial[] }

const dial = (path: string, says: string, least: number, most: number, step = 0.01): Dial => ({ path, says, least, most, step });

const GROUPS: Group[] = [
  { name: 'Power Strike', dials: [
    dial('brace.full', 'Strike at its strongest (s)', 0.2, 2, 0.01),
    dial('brace.peak', 'Power Strike (s)', 0.6, 3, 0.01),
    dial('powerStrike.overhead', 'Overhead damage ×', 0.2, 2, 0.05),
    dial('powerStrike.right', 'Right cut damage ×', 0.2, 2, 0.05),
    dial('powerStrike.left', 'Left cut damage ×', 0.2, 2, 0.05),
    dial('powerStrike.poke', 'Poke damage ×', 0.2, 2, 0.05),
    dial('powerStrike.under', 'Upswing damage ×', 0.2, 2, 0.05),
    dial('powerEach.back', 'In the back ×', 1, 3, 0.1),
    dial('powerEach.across', 'Side cut across (rad)', 1.5, 6.2, 0.05),
    dial('powerQuake.round', 'Quake reach (m)', 0, 6, 0.1),
    dial('powerQuake.share', 'Quake damage ×', 0, 1, 0.05),
    dial('powerQuake.after', 'Ground breaks after (s)', 0, 0.3, 0.01),
    dial('powerLane.far', 'Poke reach (m)', 2, 12, 0.25),
    dial('powerLane.half', 'Poke half width (m)', 0.2, 2, 0.05),
    dial('strikeGround.full', 'Aim on the ground, brightness', 0.2, 3, 0.05),
    dial('thrustLane.speed', 'Poke light speed (m/s)', 15, 120, 1),
    dial('thrustLane.wide', 'Poke light width (m)', 0.05, 1, 0.01),
    dial('thrustLane.burns', 'Poke lane burns (s)', 0.1, 1.5, 0.05),
    dial('powerEach.throws', 'Upswing throws near (m)', 0, 3, 0.1),
  ] },
  { name: 'Twin Fangs', dials: [
    dial('turnabout.grabs', 'Turnabout: seizes at (s)', 0.1, 0.5),
    dial('turnabout.stun', 'Turnabout: stuns for (s)', 0.3, 3),
    dial('turnabout.open', 'Turnabout: back open for (s)', 0.5, 4),
    dial('twinFangs.first', 'First cut at (s)', 0.08, 0.5),
    dial('twinFangs.apart', 'Second after (s)', 0.06, 0.4),
    dial('twinFangs.lunge', 'Lunge lasts (s)', 0.1, 0.6),
    dial('twinFangs.hold', 'Recovers for (s)', 0.1, 0.8),
    dial('fangs.over', 'Left ends higher (cm)', 0, 30, 1),
    dial('fangs.further', 'Left ends further (cm)', 0, 30, 1),
    dial('fangs.fades', 'Eases in over (s)', 0.02, 0.2),
  ] },
  { name: 'Rendering (High)', dials: [
    dial('rust.temporalAA', 'TAA · 0 off · 1 grass & hair · 2 all', 0, 2, 1),
  ] },
  { name: 'Steel Tempest', dials: [
    dial('spin.chestTrails', 'Chest behind hips (rad)', 0, 1),
    dial('spin.weaponTrails', 'Weapon behind chest (rad)', -0.3, 1),
    dial('spin.hangsOne', 'Leans away, one weapon', 0, 0.6),
    dial('spin.hangsPair', 'Leans away, two', 0, 0.6),
    dial('spin.dips', 'Weapon rises and dips (m)', 0, 0.5),
    dial('spin.sits', 'Crouch (m)', 0, 0.4),
    dial('spin.bobs', 'Bounce at each step (m)', 0, 0.12),
    dial('spin.folds', 'Bends forward (rad)', -0.2, 0.7),
    dial('spin.spots', 'Head stays on foe (rad)', 0, 1.5, 0.05),
    dial('spin.reach', 'Arm out (m)', 0.35, 0.75),
    dial('spin.high', 'Arm height (m)', -0.4, 0.3),
    dial('spin.wide', 'Feet apart (rad)', 0.1, 0.7),
    dial('spin.steps', 'Knees lift (rad)', 0, 1.2, 0.05),
  ] },
];

const KEPT = 'last-stand-dev-tune';
/** each dial's number as the code has it, read before any is moved */
const first = new Map<string, number>();
const places = (step: number): number => Math.max(0, Math.ceil(-Math.log10(step)));

/** The dials whose tunable is registered under that name and field. */
function dialled(group: Group): Dial[] {
  return group.dials.filter(({ path }) => path.split('.')[1] in dialsOf(path.split('.')[0]));
}

/** What was moved, as `name.field=value`, `;` between. */
export function changes(): string {
  return GROUPS.flatMap((group) => dialled(group))
    .filter(({ path, step }) => Math.abs(tuned(path)[0] - (first.get(path) ?? 0)) > step / 2)
    .map(({ path, step }) => `${path}=${tuned(path)[0].toFixed(places(step))}`).join(';');
}

function keep(): void {
  try { localStorage.setItem(KEPT, changes()); } catch { /* no storage: kept till the page goes */ }
}

/** What an earlier visit moved, set again. */
function setAgain(): void {
  let said = '';
  try { said = localStorage.getItem(KEPT) ?? ''; } catch { /* no storage */ }
  for (const one of said.split(';').filter(Boolean)) {
    const [path, value] = one.split('=');
    if (first.has(path) && Number.isFinite(Number(value))) tune(path, [Number(value)]);
  }
}

/** The section put into the panel's page before `before`. */
export function initTune(panel: HTMLElement, before: Element): void {
  for (const group of GROUPS) for (const { path } of dialled(group)) first.set(path, tuned(path)[0]);
  setAgain();
  const section = document.createElement('details');
  section.innerHTML = `<summary>Fine tune</summary>
    <div class="dv-row"><select data-tune="group">${GROUPS.map(({ name }, i) => `<option value="${i}">${name}</option>`).join('')}</select>
      <button data-tune="reset">Reset these</button><button data-tune="copy">Copy changes</button></div>
    <div class="dv-dials"></div><div class="dv-note dv-tune-note"></div>`;
  panel.insertBefore(section, before);
  const pick = section.querySelector<HTMLSelectElement>('[data-tune=group]')!, list = section.querySelector<HTMLElement>('.dv-dials')!;
  const note = section.querySelector<HTMLElement>('.dv-tune-note')!;
  const here = (): Dial[] => dialled(GROUPS[Number(pick.value)]);
  const show = (): void => {
    list.innerHTML = here().map(({ path, says, least, most, step }) => {
      const now = tuned(path)[0];
      return `<label class="dv-dial" title="${path}"><span class="dv-dial-name">${says}</span><input type="range" data-dial="${path}" min="${least}" max="${most}" step="${step}" value="${now}"><output>${now.toFixed(places(step))}</output></label>`;
    }).join('');
  };
  section.addEventListener('input', (e) => {
    const input = e.target as HTMLInputElement, path = input.dataset.dial;
    if (!path) return;
    tune(path, [Number(input.value)]);
    input.nextElementSibling!.textContent = Number(input.value).toFixed(places(Number(input.step)));
    keep();
  });
  pick.addEventListener('change', () => { note.textContent = ''; show(); });
  section.addEventListener('click', (e) => {
    const act = (e.target as HTMLElement).closest<HTMLElement>('button')?.dataset.tune;
    if (act === 'reset') {
      for (const { path } of here()) tune(path, [first.get(path)!]);
      keep();
      show();
      note.textContent = 'Back to the game\'s own.';
    } else if (act === 'copy') {
      const said = changes();
      void copyText(said).then((done) => { note.textContent = !said ? 'Nothing moved yet.' : done === false ? said : `Copied: ${said}`; });
    }
  });
  show();
}
