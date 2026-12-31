// The ten challenges and the medallion all share the War Table card.
import { chooseWarTable, setWarChallenge, setWarMode, warChallenge, warMode } from '../../../../src/game/warTable';
import { CHALLENGES, CHALLENGE_IDS } from '../../../../src/data/challenges';
import { trialKey, type TrialRecords } from '../../../../src/data/trials';
import { backToWarTable, leaveRoom } from '../../../../src/game/rooms';
import { G } from '../../../../src/state';
import { seedTableRecords } from '../../../../src/dev/tableLink';
import { resetBadges } from '../../../../src/ui/warTableBadges';
import { drawnFor } from '../../../../src/ui/kit/press';
import { elementAt } from '../../../../src/ui/kit/forward';
import { finishMotion } from '../../../../src/ui/kit/motion';
import { boxOf, middleOf, scrollMoreOf } from '../lab';
import { mouseBack } from '../uiTouch';
import { renderLobbyOptions, selectTraining } from '../../../../src/ui/menus';
import { cardCanary, cardChecked, closeCard } from '../uiVillageCard';
import { asked, type Steps } from '../uiKit';

let previous: ReturnType<typeof warChallenge>;
let records: TrialRecords | undefined;
let before: ReturnType<typeof warMode>;

const emblems = [['.wr-icon', '.wr-pendant'], ['#war-feature', '.wf-crest']] as const;
const picture = (selector: string) => drawnFor(document.querySelector(selector)!)?.inside[0]?.said;
const centre = (selector: string) => middleOf(document.querySelector(selector)!);
const pin = (id: string) => document.getElementById(id)!.click();
const inView = (selector: string) =>
  boxOf(document.querySelector(selector)!).bottom <= boxOf(document.querySelector('.vc-window')!).bottom + 1;

const STATE: Steps = {
  order: 249,
  async open(lab) {
    backToWarTable(G.player.slot);
    await lab.until(() => G.arena.room === 'records', 900, 'War Table room did not open');
    await lab.step(12);
    before = warMode();
    previous = warChallenge();
    records = G.profile.records.trials;
    // Include the longest hints with a best time, and exercise both full and empty boards.
    G.profile.records.trials = { ...records };
    seedTableRecords();
    chooseWarTable(true);
    setWarMode('challenge');
    selectTraining(true);
    await lab.step(1, () => ({ keys: ['e'] }));
    await lab.until(() => document.getElementById('vcard')?.dataset.war === 'on', 60, 'E did not open the War Table');
    await lab.step(4);
  },
  async pictures(lab) {
    const pictures = [];
    resetBadges();
    pin('war-inspect');
    await lab.step(3);
    pictures.push(await lab.screen('warTable-map'));
    pin('war-inspect');
    await lab.step(3);
    pictures.push(await lab.screen('warTable-selected'));
    await lab.mouseTo(centre('#war-feature'));
    await lab.step(4);
    pictures.push(await lab.screen('warTable-choices'));
    await lab.mouseTo(centre('#war-record'));
    await lab.step(4);
    pictures.push(await lab.screen('warTable-records'));
    await lab.mouseTo(centre('.wr-icon'));
    await lab.step(4);
    pictures.push(await lab.screen('warTable-reward'));
    await lab.mouseTo(centre('#war-modes'));
    await lab.mouseTo(centre('.war-mode[data-m="custom"]'));
    await lab.step(4);
    pictures.push(await lab.screen('warTable-tab'));
    await lab.mouseTo(centre('#war-modes'));
    for (const mode of ['survival', 'gauntlet', 'custom', 'challenge']) {
      document.querySelector<HTMLButtonElement>(`.war-mode[data-m="${mode}"]`)!.click();
      await lab.step(5);
      if (mode !== 'challenge') pictures.push(await lab.screen(`warTable-${mode}`));
    }
    await lab.reduceMotion(false);
    try {
      for (const [panel, art] of emblems) {
        if (!inView(panel)) continue;
        await lab.mouseTo(centre(panel));
        // Catch the scenery at both extremes of its 5.6 s pan, where a seam would show.
        const panorama = panel === '#war-feature';
        if (panorama) {
          await lab.step(28);
          pictures.push(await lab.screenNow('warTable-seal-shine', [], panel));
        }
        await lab.step(panorama ? 56 : 20);
        pictures.push(await lab.screenNow(`warTable-hover-${art.slice(4)}`, [], panel));
        if (panorama) {
          await lab.step(168);
          pictures.push(await lab.screenNow('warTable-crest-left', [], panel));
        }
        await lab.mouseTo(centre('#war-modes'));
      }
    } finally {
      await lab.reduceMotion(true);
      pin('war-feature');
      pin('war-record');
      await lab.step(2);
    }
    return pictures;
  },
  close() {
    G.profile.records.trials = records;
    chooseWarTable(false);
    setWarMode(before);
    setWarChallenge(previous);
    closeCard();
    leaveRoom(true);
  },
  async check(canary, lab) {
    const found = await cardChecked(lab, 'warTable', canary);
    if (canary) return found;
    const begin = document.querySelector<HTMLButtonElement>('#btn-start')!;
    const empty = () => !warChallenge() && begin.disabled && begin.textContent === 'Select a challenge'
      && document.querySelector('#war-feature.needs-choice') && !document.querySelector('.war-chal.on')
      && !boxOf(document.querySelector('#war-board')!).width && !boxOf(document.querySelector('#war-chals')!).width;
    if (!empty()) found.problems.push('Expected a closed, unselected Challenges badge and disabled Begin');
    // Only the rules below the board should travel. Check every frame through
    // the reveal and return, including the first frame where a gap used to jump.
    const checkBoardHover = async (label: string, emptyBoard: boolean, animated = false) => {
      const rows = document.querySelector('#war-rows')!;
      if (rows.classList.contains('empty') !== emptyBoard) found.problems.push(label + ' wrong test board');
      const anchors = ['#war-record', '#war-laurels', '#war-best', '#btn-start'];
      const rules = () => boxOf(document.querySelector('.war-how')!);
      const start = rules().top;
      const bounds = () => anchors.flatMap(selector => {
        const b = boxOf(document.querySelector(selector)!);
        return [b.left, b.top, b.right, b.bottom];
      });
      const before = bounds();
      let shift = 0, moved = '', travel = 0, largest = 0, last = start;
      for (const open of [true, false]) {
        await lab.mouseTo(centre(open ? '#war-best' : '#war-modes'));
        for (let i = 0; i < (animated ? 19 : 3); i++) {
          await lab.step(1);
          const y = rules().top;
          largest = Math.max(largest, Math.abs(y - last));
          travel = Math.max(travel, y - start);
          last = y;
          bounds().forEach((x, j) => {
            const delta = Math.abs(x - before[j]);
            if (delta > shift) {
              shift = delta;
              moved = anchors[Math.floor(j / 4)];
            }
          });
        }
        if ((boxOf(rows).width > 0) !== open) found.problems.push(label + ' hover did not toggle records');
        if (open && warMode() === 'challenge' && (boxOf(rows).bottom > rules().top + 0.5 || !inView('#war-lines'))) {
          found.problems.push(label + ' records overlap or displace the rules off screen');
        }
      }
      if (Math.abs(last - start) > 0.5) found.problems.push(label + ' rules did not return');
      if (animated) {
        found.lines.push(`Rule travel ${travel.toFixed(1)} px, biggest step ${largest.toFixed(1)} px`);
        if (travel < 20 || largest > travel * 0.3) found.problems.push('Rules jumped instead of sliding');
      }
      const line = `${label} record hover moved ${moved || 'anchors'} ${shift.toFixed(1)} px`;
      found.lines.push(line);
      if (shift > 0.5) found.problems.push(line);
    };
    document.querySelector<HTMLButtonElement>('.war-mode[data-m="gauntlet"]')!.click();
    await lab.step(3);
    await checkBoardHover('Gauntlet', true);
    await lab.tap(centre('#war-changes'));
    await lab.step(3);
    const changes = document.getElementById('war-lines')!.textContent ?? '';
    if (!['3.5s', '20%', '50%', '25s'].every(value => changes.includes(value))) {
      found.problems.push('Wave changes did not show the timed rules on tap');
    }
    await mouseBack(lab);
    await lab.click(centre('#war-rules-title button'));
    await lab.step(3);
    if (document.getElementById('war-lines')!.textContent === changes) found.problems.push('Rules did not return');
    pin('war-feature');
    await lab.step(3);
    if (begin.disabled) found.problems.push('Empty challenge blocked Gauntlet');
    document.querySelector<HTMLButtonElement>('.war-mode[data-m="challenge"]')!.click();
    await lab.step(3);
    if (!empty()) found.problems.push('Challenges inherited a pinned badge or a selection');
    pin('war-feature');
    await lab.step(3);
    if (!begin.disabled || warChallenge()) found.problems.push('Browsing alone started a challenge');
    document.querySelector<HTMLButtonElement>('.war-chal[data-c="weak"]')!.click();
    resetBadges();
    await lab.step(3);
    await lab.reduceMotion(false);
    try {
      finishMotion();
      await lab.step(2);
      await checkBoardHover('No time yet', true, true);
    } finally {
      await lab.reduceMotion(true);
    }
    pin('war-feature');
    document.querySelector<HTMLButtonElement>('.war-chal[data-c="armoured"]')!.click();
    resetBadges();
    await lab.step(3);
    if (begin.disabled || warChallenge() !== 'armoured')
      found.problems.push('Choosing a challenge did not enable Begin');
    await checkBoardHover('Best time', false);
    const rulesShown = () => {
      const rules = boxOf(document.querySelector('#war-lines')!);
      return rules.width > 0 && rules.height > 0 && inView('#war-lines');
    };
    if (!rulesShown()) found.problems.push('Challenge rules hidden with the badges closed');
    await lab.mouseTo(centre('.war-mode[data-m="custom"]'));
    await lab.step(2);
    if (!document.querySelector('.war-mode.lit[data-m="custom"]')) found.problems.push('No feedback on tab hover');
    await lab.mouseTo(centre('#war-modes'));
    await lab.step(2);
    for (const id of ['war-feature', 'war-record']) {
      const badge = document.getElementById(id)!;
      const frame = boxOf(badge);
      const art = boxOf(badge.querySelector('.wf-icon, #war-laurels')!);
      const title = boxOf(badge.querySelector('.wf-name, #war-best')!);
      const note = boxOf(badge.querySelector('.wf-line, #war-best')!);
      const gutter = frame.width * 0.12;
      if (
        title.top < frame.top + frame.height * 0.14 ||
        note.bottom > frame.bottom - frame.height * 0.14 ||
        (id === 'war-feature' && title.bottom > note.top) ||
        Math.abs(title.left - note.left) > 1 ||
        title.left <= art.right ||
        Math.max(title.right, note.right) > frame.right - gutter
      )
        found.problems.push(id + ' text outside the badge inset');
    }
    for (const [id, list] of [
      ['war-feature', '#war-chals'],
      ['war-record', '#war-rows'],
      ['war-reward', '.wr-details'],
    ]) {
      const visible = () => boxOf(document.querySelector(list)!).width > 0;
      await lab.mouseTo(centre('#' + id));
      await lab.step(4);
      if (!visible()) found.problems.push(id + ' never expanded');
      await lab.mouseTo(centre(list));
      await lab.step(3);
      if (!visible()) found.problems.push(id + ' folded before reaching its list');
      await lab.mouseTo(centre('#war-modes'));
      await lab.step(3);
      if (visible()) found.problems.push(id + ' did not fold on leaving');
    }
    // Use the drawn markers with real pointer events. A rail or a full-screen
    // overlay in front of a marker must not silently swallow its press.
    const original = G.arena.biome;
    for (const id of [original === 'crypt' ? 'forest' : 'crypt', original]) {
      const selector = `#opt-biome [data-b="${id}"]`;
      const at = centre(selector);
      if (!elementAt(at.x, at.y)?.closest(selector)) found.problems.push(`Covered marker for ${id}`);
      if (id === original) await lab.tap(at);
      else await lab.click(at);
      await lab.step(4);
      if (G.arena.biome !== id || !document.querySelector(selector + '.active'))
        found.problems.push(`Cannot select ${id} on map`);
    }
    // (the tap left the page in touch mode, where the rules' two buttons are a finger tall: measured so, the first
    // challenge's rules stood 6.7 px off every later one's, the mouse having taken the page out of it meanwhile)
    await mouseBack(lab);
    pin('war-feature');
    pin('war-record');
    await lab.step(3);
    // Stress the longest name with an hour-long record after taking the preview picture.
    const key = trialKey('unseen', G.arena.biome);
    const trialsBefore = G.profile.records.trials!;
    G.profile.records.trials = { ...trialsBefore, [key]: [{ ...trialsBefore[key][0], t: 3714.7 }] };
    if (seedTableRecords() || G.profile.records.trials[key][0].t !== 3714.7)
      found.problems.push('War Table seed replaced a time');
    for (const mode of ['survival', 'gauntlet', 'custom', 'challenge'] as const) {
      document.querySelector<HTMLButtonElement>(`.war-mode[data-m="${mode}"]`)!.click();
      await lab.step(3);
      if (mode !== 'custom' && !rulesShown()) found.problems.push(mode + ' rules hidden before hover');
      if (mode === 'challenge') pin('war-feature');
      if (mode !== 'custom') pin('war-record');
      await lab.step(4);
      if (warMode() !== mode) found.problems.push(`War Table never switched to ${mode}`);
      if (mode === 'custom') {
        const body = boxOf(document.querySelector('.vc-window')!);
        const rule = boxOf(document.querySelector('#opt-ghost')!);
        const count = document.querySelector('#war-roster-count')!.textContent;
        const total = document.querySelectorAll('.war-kind').length;
        if (!total || count !== `${total} / ${total}`) found.problems.push('War Table roster count is wrong');
        if (innerWidth / innerHeight >= 2 && rule.bottom > body.bottom + 0.5) {
          found.problems.push('War Table practice controls are below the fold');
        }
      }
      for (const issue of (await cardChecked(lab, 'warTable', false)).problems) found.problems.push(`${mode} ${issue}`);
    }
    // A longer rule used to push the entire bottom-anchored card up under the pointer.
    const first = warChallenge()!;
    const anchors = [
      '#vcard',
      '#war-chals',
      '#opt-biome',
      '#war-lines',
      '#war-lines .wh-line:last-child',
      '#btn-start',
    ];
    const top = (selector: string): number => boxOf(document.querySelector(selector)!).top;
    const initial = anchors.map(top);
    const shifts = anchors.map(() => 0);
    // (what stands over the rules on the board: a move is told by the part that grew, and at which challenge)
    const above = ['#war-record', '#war-board-head', '#war-rows', '#war-times .wf-stats', '#war-rules-title'];
    const tall = (selector: string): number => boxOf(document.querySelector(selector)!).height;
    const tallAtFirst = above.map(tall);
    const grown = new Set<string>();
    // The lab normally requests reduced motion. Verify both the moving selection and its still version.
    const activeOpacity = () => drawnFor(document.querySelector<HTMLElement>('.war-chal.on')!)?.opacity;
    if (activeOpacity() !== 1) found.problems.push('War Table animated with reduced motion');
    const controls = () => drawnFor(document.querySelector('#war-modes')!)?.opacity ?? 0;
    pin('war-inspect');
    await lab.step(2);
    if (controls()) found.problems.push('View map animated with reduced motion');
    pin('war-inspect');
    await lab.step(2);
    if (controls() !== 1) found.problems.push('Show controls missed with reduced motion');
    for (const [panel, art] of emblems) {
      const initialPicture = picture(art);
      if (!inView(panel)) continue;
      await lab.mouseTo(centre(panel));
      await lab.step(2);
      if (!initialPicture || initialPicture !== picture(art))
        found.problems.push(`War Table ${art} not still with reduced motion`);
      await lab.mouseTo(centre('#war-modes'));
    }
    await lab.reduceMotion(false);
    try {
      await lab.step(2);
      const badge = centre('#war-feature');
      for (const target of [0, 1]) {
        pin('war-inspect');
        await lab.step(8);
        const mid = controls();
        await lab.step(14);
        if (mid <= 0 || mid >= 1 || controls() !== target)
          found.problems.push('Map controls did not fade to ' + target);
        const hit = elementAt(badge.x, badge.y);
        if (!target && hit?.closest('#war-feature')) found.problems.push('A faded badge caught the pointer');
      }
      for (const [panel, art] of emblems) {
        if (!inView(panel)) continue;
        const rest = picture(art);
        await lab.mouseTo(centre(panel));
        await lab.step(4);
        const moving = picture(art);
        await lab.mouseTo(centre('#war-modes'));
        await lab.step(3);
        if (!moving || moving === rest || moving === picture(art)) found.problems.push(`War Table ${art} never moved`);
        finishMotion();
        await lab.step(2);
        if (picture(art) !== rest) found.problems.push(`War Table ${art} never settled`);
      }
      document.querySelector<HTMLButtonElement>('.war-chal[data-c="weak"]')!.click();
      await lab.step(2);
      const during = activeOpacity();
      await lab.step(14);
      if (!during || during >= 1 || activeOpacity() !== 1)
        found.problems.push('War Table selection did not fade in and settle');
      const frame = () => boxOf(document.querySelector('#vcard')!);
      // A settled screen misses the work on a click and as a new panel fades in. Measure
      // those separately with the browser's clock, leaving the animation on the lab clock.
      const switchTo = async (mode: ReturnType<typeof warMode>) => {
        const sizes = [frame()], times: number[] = [];
        const button = document.querySelector<HTMLButtonElement>(`.war-mode[data-m="${mode}"]`)!;
        const now = window.__labClock.realNow;
        const start = now();
        button.click();
        const click = now() - start;
        for (let i = 0; i < 20; i++) {
          const began = now();
          await lab.step(1);
          times.push(now() - began);
          sizes.push(frame());
        }
        if (warMode() !== mode) found.problems.push(`War Table never switched to ${mode} with motion enabled`);
        if (asked.cost) {
          const first = times.shift()!;
          times.sort((a, b) => a - b);
          found.lines.push(`War Table to ${mode} (ms): click ${click.toFixed(1)}, first frame ${first.toFixed(1)}, `
            + `next 19 median ${times[9].toFixed(1)}, max ${times[18].toFixed(1)}`);
        }
        return sizes;
      };
      const start = frame();
      let movement = 0;
      for (const mode of ['survival', 'gauntlet', 'custom', 'challenge'] as const) {
        for (const box of await switchTo(mode)) {
          movement = Math.max(movement, Math.abs(box.width - start.width), Math.abs(box.height - start.height),
            Math.abs(box.left - start.left), Math.abs(box.top - start.top));
        }
      }
      const line = `War Table moved ${movement.toFixed(1)} px across all four modes`;
      found.lines.push(line);
      if (movement > 0.5) found.problems.push(line);
    } finally {
      await lab.reduceMotion(true);
      document.querySelector<HTMLButtonElement>('.war-mode[data-m="challenge"]')!.click();
      document.querySelector<HTMLButtonElement>(`.war-chal[data-c="${first}"]`)!.click();
      pin('war-feature');
      pin('war-record');
      await lab.step(4);
    }
    const board = document.querySelector('#war-rows')!;
    if (board.querySelectorAll('.wb-row').length !== 5 || scrollMoreOf(board) > 0.5) {
      found.problems.push(`War Table no longer fits five solo times (${scrollMoreOf(board)} px overflow)`);
    }
    for (const chip of document.querySelectorAll('.war-chal')) {
      const outer = boxOf(chip), words = boxOf(chip.querySelector('.wc-text')!);
      const icon = boxOf(chip.querySelector('.wc-icon')!), title = boxOf(chip.querySelector('.wc-name')!);
      const hint = boxOf(chip.querySelector('.wc-line')!);
      const time = boxOf(chip.querySelector('.wc-best')!);
      if (chip.classList.contains('done')) {
        const clock = boxOf(chip.querySelector('.wc-clock')!);
        if (
          !time.width ||
          title.height > icon.height * 1.5 ||
          hint.height > icon.height ||
          time.left <= Math.max(title.right, hint.right) ||
          time.right > outer.right ||
          clock.width < 1 ||
          clock.left <= time.left ||
          clock.right > time.right + 0.5 ||
          Math.abs(time.top + time.height / 2 - words.top - words.height / 2) > 1
        ) {
          found.problems.push(`War Table best time misplaced for ${chip.getAttribute('data-c')}`);
        }
      } else if (time.width) found.problems.push('War Table showed a time for an uncleared challenge');
      if (!hint.height || Math.abs(hint.left - title.left) > 1)
        found.problems.push('War Table lost or misaligned a challenge hint');
      if (Math.abs(icon.top + icon.height / 2 - title.top - title.height / 2) > 1) {
        found.problems.push('War Table challenge icon is off its title line');
      }
      if (words.top < outer.top - 0.5 || words.bottom > outer.bottom + 0.5) {
        found.problems.push(`${chip.getAttribute('data-c')} text overflows its challenge button`);
      }
    }
    for (const id of [...CHALLENGE_IDS.filter((c) => c !== first), first]) {
      document.querySelector<HTMLButtonElement>(`.war-chal[data-c="${id}"]`)!.click();
      await lab.step(3);
      if (warChallenge() !== id || !document.querySelector('#wf-rule')!.textContent?.includes(CHALLENGES[id].how[0])) {
        found.problems.push(`War Table never switched to ${id}`);
      }
      anchors.forEach((selector, i) => {
        shifts[i] = Math.max(shifts[i], Math.abs(top(selector) - initial[i]));
      });
      above.forEach((selector, i) => {
        const by = tall(selector) - tallAtFirst[i];
        if (Math.abs(by) > 0.5) grown.add(`${selector} by ${by.toFixed(1)} px at ${id}`);
      });
    }
    anchors.forEach((selector, i) => {
      const line = `${selector} moved ${shifts[i].toFixed(1)} px across ${CHALLENGE_IDS.length} challenges`;
      found.lines.push(line);
      if (shifts[i] > 0.5) found.problems.push([line, ...grown].join(', '));
    });
    // Change only the lab hero's in-memory boards, then return to the unclaimed three-stone view.
    const trials = trialsBefore, quest = G.profile.questChallenges;
    const sample = trials[trialKey('armoured', G.arena.biome)];
    try {
      for (const n of [0, 1, 5, CHALLENGE_IDS.length]) {
        G.profile.questChallenges = { done: n > 1 };
        G.profile.records.trials = Object.fromEntries(
          CHALLENGE_IDS.slice(0, n).map(id => [trialKey(id, G.arena.biome), sample])
        );
        renderLobbyOptions();
        await lab.step(4);
        const reward = document.getElementById('war-reward')!;
        const counter = reward.querySelector('.wr-count')!.textContent;
        const charge = reward.querySelector('.wr-line')!.textContent;
        const next = reward.querySelector('.wr-next')!.textContent;
        const expected = !n
          ? 'unlock'
          : n === 1
            ? 'Hollis'
            : n === CHALLENGE_IDS.length
              ? 'Fully charged'
              : 'new clear';
        if (
          counter !== `${n} / ${CHALLENGE_IDS.length}` ||
          !charge?.includes(`+${Math.max(1, n)}%`) ||
          !next?.includes(expected)
        ) {
          found.problems.push(`War Table reward is wrong at ${n} clears`);
        }
      }
    } finally {
      G.profile.records.trials = trials;
      G.profile.questChallenges = quest;
      renderLobbyOptions();
      await lab.step(4);
    }
    // A tap must work even if the finger leaves before the first drawn frame.
    await lab.reduceMotion(false);
    try {
      await lab.step(2);
      for (const [panel, art] of emblems) {
        if (!inView(panel)) continue;
        const at = centre(panel === '#war-feature' ? '.wf-name' : '.wr-icon');
        const target = elementAt(at.x, at.y);
        if (!target?.closest(panel))
          found.problems.push(`War Table ${panel} at ${at.x},${at.y} hit ${target?.id}.${target?.className}`);
        await lab.tap(at);
        await lab.step(4);
        const tapped = picture(art);
        await lab.step(3);
        if (!tapped || tapped === picture(art))
          found.problems.push(`War Table ${art} ignored a tap at ${at.x},${at.y}`);
        finishMotion();
        await lab.step(2);
      }
    } finally {
      await lab.reduceMotion(true);
      await mouseBack(lab);
    }
    resetBadges();
    await lab.step(3);
    return found;
  },
  canary: cardCanary,
};
export default STATE;
