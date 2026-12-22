import { FRESH_FOR, publicRating, savedRating, type PublicRating } from '../../../chess/publicRating';
import { saveKey } from '../../../loot/saveSlots';
import { patchBuild } from '../../../platform';
import { aboveKeyboard } from '../../aboveKeyboard';
import { accountLink } from './accountLink';

/** One optional public lookup per local save slot. Never send a claimed name to other players. */
export function ratingPanel(root: HTMLElement) {
  const panel = root.querySelector<HTMLElement>('.ch-profile')!;
  const summary = panel.querySelector<HTMLButtonElement>('.ch-ratings')!;
  const editor = panel.querySelector<HTMLElement>('.ch-editor')!;
  const field = editor.querySelector('input')!;
  const save = editor.querySelector<HTMLButtonElement>('.ch-save')!;
  const remove = editor.querySelector<HTMLButtonElement>('.ch-remove')!;
  const note = editor.querySelector<HTMLElement>('.ch-feedback')!;
  const box = root.querySelector<HTMLElement>('.ch-box')!;
  aboveKeyboard(root, field);
  // (Patch lets a game ask no other host: its table shows the village's own rating alone)
  if (patchBuild) {
    summary.disabled = true;
    for (const part of ['.ch-public', '.ch-change']) panel.querySelector(part)!.classList.add('hidden');
  }

  let record: PublicRating | null = null;
  let key = '';
  let pending: AbortController | null = null;
  let local = 0;
  let lastAttempt = 0;
  const editing = () => box.classList.contains('ch-editing');
  const link = accountLink(editor, update);
  const current = () => link.linked() ? link.rating() : record;
  const label = () => {
    const shown = current();
    return shown ? `Chess.com ${shown.clock} ${shown.rating}` : '';
  };
  function update() {
    panel.querySelector('.ch-local')!.textContent = 'Last Stand ' + local;
    const shown = current(), stale = shown && Date.now() - shown.checked >= FRESH_FOR;
    panel.querySelector('.ch-public')!.textContent = shown ? label() + (stale ? ' · saved' : '')
      : link.linked() ? 'Chess.com linked' : link.locked() ? 'Verify Chess.com' : 'Add Chess.com rating';
    panel.querySelector('.ch-change')!.textContent = shown || link.locked() ? 'Edit' : '+';
    remove.classList.toggle('hidden', !record || link.locked());
  }
  function busy(on: boolean) {
    field.disabled = save.disabled = on;
    save.textContent = on ? 'Checking…' : 'Save';
    link.draw();
  }
  function edit(open: boolean) {
    pending?.abort();
    pending = null;
    busy(false);
    field.blur();
    root.classList.remove('typing');
    box.classList.toggle('ch-editing', open);
    root.querySelector('#ch-title')!.textContent = open ? 'Your ratings' : 'Choose opponent';
    summary.classList.toggle('hidden', open);
    editor.classList.toggle('hidden', !open);
    field.value = open ? record?.username ?? '' : '';
    note.textContent = '';
    note.classList.add('hidden');
    if (open) {
      link.draw();
      if (!link.locked()) { field.focus(); field.select(); }
    }
  }
  function store(value: PublicRating | null) {
    try {
      if (value) localStorage.setItem(key, JSON.stringify(value));
      else localStorage.removeItem(key);
    } catch {
      note.textContent = 'Storage unavailable. Allow local storage to change this setting.';
      note.classList.remove('hidden');
      return;
    }
    record = value;
    edit(false);
    update();
  }
  async function lookup(name: string, automatic = false) {
    if (patchBuild || pending) return;
    const controller = pending = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    if (!automatic) {
      busy(true);
      note.classList.add('hidden');
    }
    const result = await publicRating(name, controller.signal);
    clearTimeout(timeout);
    if (controller !== pending) return;
    pending = null;
    busy(false);
    if (typeof result !== 'string') store(result);
    else if (!automatic) {
      note.textContent = result;
      note.classList.remove('hidden');
    }
  }

  summary.onclick = () => edit(true);
  editor.querySelector<HTMLButtonElement>('.ch-cancel')!.onclick = () => edit(false);
  remove.onclick = () => store(null);
  save.onclick = () => void lookup(field.value);
  field.onkeydown = e => {
    e.stopPropagation();
    if (e.isComposing) return;
    if (e.key === 'Enter') { e.preventDefault(); if (!link.locked()) save.click(); }
    if (e.key === 'Escape') { e.preventDefault(); edit(false); }
  };
  return {
    editing, label,
    cancel: () => edit(false),
    show(visible: boolean, rating: number) {
      const entering = visible && panel.classList.contains('hidden');
      panel.classList.toggle('hidden', !visible);
      if (!visible && (editing() || pending)) edit(false);
      local = rating;
      link.show(entering);
      const slot = saveKey('last-stand.chess-com.v1');
      if (key !== slot || entering) {
        if (key !== slot) lastAttempt = 0;
        key = slot;
        try { record = savedRating(localStorage.getItem(key)); } catch { record = null; }
      }
      if (!visible) return;
      update();
      if (entering && !link.locked() && record && Date.now() - record.checked >= FRESH_FOR && Date.now() - lastAttempt > 60000) {
        lastAttempt = Date.now();
        void lookup(record.username, true);
      }
    },
  };
}
