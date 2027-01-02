// Small gilt marks for the conversation strip. The atlas shares each engraving
// across speakers. Changing the selection only changes panel colours.
import { Panel } from './kit/panel';

const marks = {
  work: 'M3 5l4-4 5 4 4 5-4 4-4-5z M13 15l4-4 4 4-4 4z M10 13L3 22l-2-2 7-9z',
  advice: 'M12 1l2.8 8.2L23 12l-8.2 2.8L12 23l-2.8-8.2L1 12l8.2-2.8z M12 7l-2 5h2v5l2-5h-2z',
  reply: 'M2 14h4v8H2z M8 15l4-3h5c1.6 0 1.6 2.4 0 2.4h-3l.8 1.2H18l3-2c1.6-1 2.8.9 1.6 2L16 21H8z M14 4c3-5 9 0 5 4l-5 4-5-4c-4-4 2-9 5-4z',
  thanks: 'M11.5 2Q9 2 8 10l-3 4 3 5 3.5-4z M12.5 2Q15 2 16 10l3 4-3 5-3.5-4z M1 15l3-1 4 6-3 2z M23 15l-3-1-4 6 3 2z',
  leave: 'M3 2h11v5h-2V4H5v16h7v-3h2v5H3z M9 11h9l-3-3 1.6-1.6 5.6 5.6-5.6 5.6L15 16l3-3H9z',
  follow: 'M2 4h20v13H11l-6 5v-5H2z M5 7v7h3v2l3-2h8V7z',
  first: 'M12 1l9 11-9 11-9-11z M12 6l-5 6 5 6 5-6z M12 9l2.5 3-2.5 3-2.5-3z',
  second: 'M12 1l9 11-9 11-9-11z M12 6l-5 6 5 6 5-6z M12 9l2.5 3-2.5 3-2.5-3z',
};

/** The topic's sign sits above its label, or beside a full sentence. */
export function engraving(parent: Panel, topic: keyof typeof marks, size: number) {
  const stamp = new Panel(parent, { width: size, height: size, shrink: 0 });
  stamp.picture('street topic ' + topic, size, size, c => {
    c.scale(size / 24, size / 24);
    const gold = c.createLinearGradient(0, 1, 0, 23);
    gold.addColorStop(0, '#fff0c0');
    gold.addColorStop(1, topic === 'leave' ? '#ae9880' : '#cc924a');
    c.fillStyle = gold;
    c.fill(new Path2D(marks[topic]), 'evenodd');
  }, true);
}

/** A short rule on either side of the speaker's name, fading towards the edges. */
export function flourish(parent: Panel, right: boolean) {
  new Panel(parent, { width: 85, height: 12, shrink: 1 })
    .picture('street rule ' + right, 85, 12, c => {
      if (right) {
        c.translate(85, 0);
        c.scale(-1, 1);
      }
      const ink = c.createLinearGradient(0, 0, 85, 0);
      ink.addColorStop(0, 'rgba(207,163,87,0)');
      ink.addColorStop(1, '#edc884');
      c.fillStyle = ink;
      c.fillRect(0, 5, 68, 1.5);
      c.fill(new Path2D('M64 6l5-2 5 2-5 2z M75 6l5-4 5 4-5 4z'));
    }, true);
}
