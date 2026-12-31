// No network or real player data in the lab. Exercise the actual editor, its
// local cache and the two labels in an unrated match.
import { G } from '../../../../src/state';
import { useOf } from '../../../../src/game/villageUses';
import { villageObject } from '../../../../src/game/village';
import { saveKey } from '../../../../src/loot/saveSlots';
import { myRating } from '../../../../src/net/chessMatch';
import { goInto, goOut, SETTLE, standAt } from '../decorStand';
import { realWait, type Pictured } from '../lab';
import { caught, type Steps } from '../uiKit';
import { SCREEN_CANARY, screenShown } from '../uiScreens';

const shots: Pictured[] = [];
const get = (selector: string) => document.querySelector<HTMLElement>('#chess ' + selector)!;
const STATE: Steps = {
  order: 202,
  async open(lab) {
    shots.length = 0;
    await goInto(lab, 'home');
    const board = villageObject('homeChess')!;
    await standAt(lab, ...board.stand, Math.PI);
    const key = saveKey('last-stand.chess-com.v1'), old = localStorage.getItem(key);
    const original = window.fetch, local = myRating().rating;
    window.fetch = async (url, options) => {
      if (!String(url).startsWith('https://api.chess.com/')) return original(url, options);
      if (String(url).endsWith('/missing/stats')) return new Response(null, { status: 404 });
      if (String(url).endsWith('/offline/stats')) throw new TypeError('Offline');
      if (!String(url).endsWith('/rook_42/stats')) return new Response(null, { status: 400 });
      return Response.json({ chess_rapid: { last: { rating: 1472 } } });
    };
    try {
      localStorage.removeItem(key);
      useOf('chess').use(board);
      await lab.step(SETTLE);
      get('.ch-ratings').click();
      const field = get('.ch-editor input') as HTMLInputElement;
      field.value = 'Rook_42';
      await lab.step(SETTLE);
      shots.push(await lab.screen('chess-rating-editor'));
      const settle = async () => {
        // Reading a Response body yields to the browser, outside the stepped clock.
        for (let i = 0; i < 25 && (get('.ch-save') as HTMLButtonElement).disabled; i++) await realWait(10);
        await lab.step(SETTLE);
      };
      get('.ch-save').click();
      await settle();
      if (!get('.ch-public').textContent?.includes('Rapid 1472') || !localStorage.getItem(key))
        throw new Error(
          'Rating missing: ' + get('.ch-profile').textContent + ' storage: ' + localStorage.getItem(key)
        );
      shots.push(await lab.screen('chess-rating-picker'));
      get('.ch-ratings').click();
      for (const [name, expected] of [['missing', 'not found'], ['offline', 'connection']]) {
        field.value = name;
        get('.ch-save').click();
        await settle();
        if (!get('.ch-feedback').textContent?.includes(expected) || !localStorage.getItem(key)?.includes('rook_42')) {
          throw new Error('Failed lookup replaced rating: ' + name);
        }
      }
      get('.ch-remove').click();
      if (localStorage.getItem(key) || get('.ch-public').textContent?.includes('1472'))
        throw new Error('Remove failed');
      get('.ch-ratings').click();
      field.value = 'rook_42';
      field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      await settle();
      get('.ch-ghost-play').click();
      await lab.until(() => G.player.sitting.sat, 1200, 'Practice chair was never taken');
      await lab.step(SETTLE);
      const bar = get('.ch-us').textContent ?? '';
      if (
        !bar.includes('Last Stand ' + local) ||
        !bar.includes('Chess.com Rapid 1472') ||
        get('.ch-them').textContent?.includes('Chess.com') ||
        myRating().rating !== local
      )
        throw new Error('Wrong ratings ' + bar);
    } finally {
      window.fetch = original;
      if (old === null) localStorage.removeItem(key);
      else localStorage.setItem(key, old);
    }
  },
  pictures: async () => shots,
  check: (canary, lab) => screenShown('chess', {
    named: 'Personal ratings', root: '#chess', box: '#chess .ch-box',
    // (the views are in the camera's menu, shut)
    controls: '#chess .ch-eye, #chess .ch-min, #chess .ch-row .btn', least: 5, also: ['#chess .ch-us'],
  }, canary, lab),
  canary: caught(SCREEN_CANARY),
  async close(lab) {
    get('.ch-b2').click();
    get('.ch-b2').click();
    get('.ch-close').click();
    get('.ch-x').click(); // Leave the opponent picker as well as the finished game.
    await lab.until(() => !G.player.sitting.under, 1200, 'Still seated');
    await goOut(lab);
  },
};
export default STATE;
