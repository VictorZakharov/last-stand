// From an order to the other catalogue and back. Hidden pages must not give the four cards a scroll range.
import { SHOP_SPOTS } from '../../../../src/data/decor';
import { holdShopClock, stockShop } from '../../../../src/game/decorShop';
import { scrollMore, scrollToEnd } from '../../../../src/ui/kit/drawn';
import { SCREENS } from '../decorMenuText';
import { picturesCome } from '../decorPictures';
import { waitCards } from '../furniture/uiFurnitureKit';
import { boxOf, elementUnder } from '../lab';
import { mouseBack } from '../uiTouch';
import { caught, type Steps } from '../uiKit';
import { closeDecorState, openDecorState } from '../uiScreens';

const el = (s: string) => document.querySelector<HTMLElement>(s)!;
const STATE: Steps = {
  order: 203,
  async open(lab) {
    await openDecorState(lab);
    holdShopClock(Date.UTC(2026, 11, 20, 1, 32));
    stockShop();
    await lab.clickOn(el('.mc-tab[data-tab="furniture"]'));
    await lab.step(8);
    scrollToEnd(el('.mc-box'));
    scrollToEnd(el('.mc-pages'));
    await lab.step(8);
    await lab.clickOn(el('.mc-tab[data-tab="curios"]'));
    const drawing = lab.drawing;
    lab.drawing = true;
    try { await waitCards(lab); } finally { lab.drawing = drawing; }
    const card = boxOf(el('.db-card:nth-child(2)'));
    await lab.mouseTo({ x: card.left + card.width / 2, y: card.top + card.height / 2 });
    await lab.step(15);
  },
  async check(canary, lab) {
    const problems: string[] = [], lines: string[] = [];
    const images = [...document.querySelectorAll<HTMLImageElement>('.db-card img')];
    if (images.length !== SHOP_SPOTS) problems.push('Wrong number of curios');
    await picturesCome(lab, { lines, problems, moments: [] }, canary, images);
    const original = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio };
    const sizes = [
      { screen: { width: 3840, height: 2160, ratio: 1 }, touch: false },
      { screen: { width: 1280, height: 720, ratio: 3 }, touch: false },
      ...SCREENS,
      { screen: { width: 384, height: 832, ratio: 2 }, touch: true },
      { screen: { width: 360, height: 740, ratio: 2 }, touch: true },
    ];
    try {
      for (const { screen, touch } of sizes) {
        await lab.showOn(screen);
        // Tap the margin, never the card under the usual touch-mode tap.
        if (touch && !document.body.classList.contains('touch')) await lab.tap({ x: 2, y: 2 });
        await lab.step(6);
        const frame = boxOf(el('.mc-box')), head = boxOf(el('.mc-who')), done = boxOf(el('.db-list-close'));
        const scroll = scrollMore(el('.mc-box')) + scrollMore(el('.mc-pages'));
        const label = screen.width + 'x' + screen.height + '@' + screen.ratio;
        lines.push(label + ' scroll ' + scroll.toFixed(1) + ' px');
        if (scroll > 1 || head.top < frame.top || done.bottom > frame.bottom || !done.width) {
          problems.push('Curios scroll or leave the frame at ' + label);
        }
        if (elementUnder(done.left + done.width / 2, done.top + done.height / 2) !== el('.db-list-close')) {
          problems.push('Done is blocked at ' + label);
        }
      }
    } finally {
      await mouseBack(lab);
      await lab.showOn(original);
      await lab.step(6);
    }
    return { lines, problems };
  },
  close: closeDecorState,
  canary: caught({ name: 'with a blank picture', what: 'a card without its portrait' }),
};
export default STATE;
