import { FRESH_FOR, publicRating, type PublicRating } from '../../../chess/publicRating';
import { cloudStatus } from '../../../loot/cloud';
import { chessLink, CloudError, type ChessAction, type ChessLink } from '../../../loot/cloudApi';
import { patchBuild } from '../../../platform';

const production = () => import.meta.env.DEV || ['last-stand.cc', 'www.last-stand.cc'].includes(location.hostname);

/** Only the saves service checks ownership. Keep linked scores in memory, separate from typed slot names. */
export function accountLink(editor: HTMLElement, refresh: () => void) {
  const field = editor.querySelector('input')!;
  const action = editor.querySelector<HTMLButtonElement>('.ch-link')!;
  const copy = editor.querySelector<HTMLButtonElement>('.ch-copy')!;
  const cancel = editor.querySelector<HTMLButtonElement>('.ch-abort')!;
  const info = editor.querySelector<HTMLElement>('.ch-proof')!;
  const help = editor.querySelector<HTMLElement>('.ch-help')!;
  const save = editor.querySelector<HTMLButtonElement>('.ch-save')!;
  const note = editor.querySelector<HTMLElement>('.ch-feedback')!;
  let owner = '', version = 0, busy = false;
  let state: ChessLink | undefined;
  let score: PublicRating | null = null;
  let message = '';

  const account = () => production() ? cloudStatus().accountId : '';
  function draw() {
    const linked = state?.linked, pending = state?.pending;
    editor.querySelector('.ch-cancel')!.textContent = linked ? 'Done' : pending ? 'Back' : 'Cancel';
    action.classList.toggle('hidden', !owner);
    action.textContent = busy ? 'Checking…' : !state ? 'Retry' : linked ? 'Unlink' : pending ? 'Verify' : 'Link account';
    action.disabled = busy || save.disabled;
    action.classList.toggle('primary', !!pending);
    cancel.disabled = busy;
    cancel.classList.toggle('hidden', !pending);
    copy.classList.toggle('hidden', !pending);
    field.readOnly = !!(linked || pending);
    if (linked || pending) {
      field.value = (linked ?? pending)!.username;
      field.blur();
    }
    save.classList.toggle('hidden', field.readOnly);
    help.classList.toggle('hidden', field.readOnly);
    info.textContent = pending
      ? 'Temporarily set your public Chess.com Location to ' + pending.code + ' and save it. Verify within 48 hours.'
      : linked ? 'Linked to your Last Stand account. You can restore your Chess.com Location now.'
      : !production() ? 'Linking is available on last-stand.cc.'
      : !owner ? 'Sign in to Last Stand to link across devices.'
      : 'Link across devices by verifying your public Chess.com profile.';
    if (message) info.textContent += ' ' + message;
  }

  async function run(request?: ChessAction) {
    if (patchBuild || !owner || owner !== account()) return;
    const id = ++version;
    busy = true;
    message = '';
    if (request) note.classList.add('hidden');
    draw();
    try {
      const result = await chessLink(request);
      if (id !== version || owner !== account()) return;
      if (result.linked?.playerId !== state?.linked?.playerId) score = null;
      state = result;
      refresh();
      if (result.linked && (!score || Date.now() - score.checked >= FRESH_FOR)) {
        const { username, playerId } = result.linked;
        const signal = AbortSignal.timeout(9000);
        // A changed or reassigned name must never show another player's score.
        const profile = await fetch('https://api.chess.com/pub/player/' + encodeURIComponent(username),
          { credentials: 'omit', referrerPolicy: 'no-referrer', signal, redirect: 'error' });
        if (!profile.ok) throw new Error();
        if ((await profile.json()).player_id !== playerId) {
          if (id === version) { score = null; message = 'Username changed. Unlink and verify again.'; }
          return;
        }
        const rating = await publicRating(username, signal);
        if (id !== version) return;
        if (typeof rating === 'string') message = rating;
        else score = rating;
      }
    } catch (error) {
      if (id !== version) return;
      message = error instanceof CloudError && [400, 404, 409, 422, 429].includes(error.status)
        ? error.message : 'Unable to check now. Try again later.';
    } finally {
      if (id === version) {
        busy = false;
        draw();
        refresh();
      }
    }
  }

  action.onclick = () => void run(!state ? undefined : state.linked ? 'remove' :
    state.pending ? { action: 'verify', code: state.pending.code } : { action: 'start', username: field.value });
  cancel.onclick = () => void run('remove');
  copy.onclick = async () => {
    if (!state?.pending) return;
    try { await navigator.clipboard.writeText(state.pending.code); copy.textContent = 'Copied'; }
    catch { copy.textContent = 'Copy failed'; }
  };
  return {
    draw,
    locked: () => !!(state?.linked || state?.pending),
    linked: () => owner === account() ? state?.linked : undefined,
    rating: () => owner === account() ? score : null,
    show(entering: boolean) {
      const changed = owner !== account();
      if (changed) {
        version++;
        owner = account();
        state = undefined;
        score = null;
        message = '';
        busy = false;
      }
      if (changed || entering) {
        copy.textContent = 'Copy code';
        draw();
        if (owner) void run();
      }
    },
  };
}
