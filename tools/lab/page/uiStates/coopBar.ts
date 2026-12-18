// The page sizes the room badge, but only the kit's text can wrap past the bevel.
import { drawnAt, wordsCut } from '../../../../src/ui/kit/press';
import { uiScales } from '../../../../src/ui/scale';
import { realWait, type Lab } from '../lab';
import { caught, type Steps } from '../uiKit';

const badge = () => document.getElementById('coop-bar')!;
let original: Node[];
let hidden: boolean;

// The kit fits on resize. The page updates its zoom only after the resize has stopped.
async function settle(lab: Lab) {
  const inSync = () => Number(document.documentElement.style.getPropertyValue('--ui')) === uiScales.ui;
  for (let i = 0; i < 6 && !inSync(); i++) {
    await lab.step(12);
    await realWait(50);
  }
  if (!inSync()) throw Error('Room badge measured before the page caught up with the kit');
  await lab.step(5);
}

const STATE: Steps = {
  order: 186,
  async open(lab) {
    const bar = badge();
    original = [...bar.childNodes];
    hidden = bar.classList.contains('hidden');
    bar.innerHTML = '<span class="cb-room">Room <b>2AP9G</b></span><span class="cb-who">Waiting for a friend…</span>';
    bar.classList.remove('hidden');
    await settle(lab);
  },
  async check(canary, lab) {
    const bar = badge(), room = bar.querySelector('.cb-room')!, who = bar.querySelector('.cb-who')!;
    const lines: string[] = [], problems: string[] = [];
    const was = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio };
    const sizes = [{ width: 2880, height: 1620, ratio: 1 }, { width: 1920, height: 1080, ratio: 1 },
      { width: 1024, height: 700, ratio: 1 },
      { width: 1180, height: 820, ratio: 2 }, { width: 820, height: 1180, ratio: 2 },
      { width: 844, height: 390, ratio: 3 }, { width: 384, height: 832, ratio: 3 }, { width: 360, height: 740, ratio: 3 }];
    if (!sizes.some(s => s.width === was.width && s.height === was.height && s.ratio === was.ratio)) sizes.unshift(was);
    if (canary) bar.style.height = '12px';
    try {
      for (const size of sizes) {
        await lab.showOn(size);
        await settle(lab);
        const frame = bar.getBoundingClientRect(), code = drawnAt(room), status = drawnAt(who);
        const label = size.width + 'x' + size.height;
        if (!code?.w || !status?.w || !frame.width) throw Error('Missing room badge at ' + label);
        if (code.x < frame.left - 1 || code.x + code.w > status.x || status.x + status.w > frame.right + 1 ||
            Math.min(code.y, status.y) < frame.top + 1 || Math.max(code.y + code.h, status.y + status.h) > frame.bottom - 1 ||
            wordsCut(who) || wordsCut(room.querySelector('b')!)) problems.push('Room badge overflow at ' + label);
        lines.push(label + ' status ' + Math.round(status.w) + '×' + Math.round(status.h) + ' in ' + Math.round(frame.width) + '×' + Math.round(frame.height));
      }
    } finally {
      if (canary) bar.style.removeProperty('height');
      await lab.showOn(was);
      await settle(lab);
    }
    return { lines, problems };
  },
  canary: caught({ name: 'Room badge overflow', what: 'a room badge too short for the status' }),
  close() {
    badge().replaceChildren(...original);
    badge().classList.toggle('hidden', hidden);
  },
};
export default STATE;
