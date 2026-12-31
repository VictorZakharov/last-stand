// The marks of the party frames' voice cells (`voiceControls.ts`), drawn in one colour on a 24 px grid.
import type { VoiceMark } from './voiceWords';

const SPEAKER = 'M2 9H6L12 4V20L6 15H2Z';
const BODY = 'M8.5 5.5A3.5 3.5 0 0 1 15.5 5.5V11A3.5 3.5 0 0 1 8.5 11Z';
const STAND = 'M5 10.5A7 7 0 0 0 19 10.5M12 17.5V21.5M8.5 21.5H15.5';
const SLASH = 'M3.5 3L20.5 21';
/** each mark's filled shapes and its lines */
const MARKS: Record<VoiceMark, { fill?: string; line?: string }> = {
  mic: { fill: BODY, line: STAND },
  micOff: { fill: BODY, line: STAND + SLASH },
  wave: { line: 'M3 10V14M7.5 6.5V17.5M12 2.5V21.5M16.5 6.5V17.5M21 10V14' },
  wait: { fill: 'M3 12A2.2 2.2 0 1 0 7.4 12A2.2 2.2 0 1 0 3 12M9.8 12A2.2 2.2 0 1 0 14.2 12A2.2 2.2 0 1 0 9.8 12M16.6 12A2.2 2.2 0 1 0 21 12A2.2 2.2 0 1 0 16.6 12' },
  speaker: { fill: SPEAKER, line: 'M15.5 8.5Q18.5 12 15.5 15.5M18.8 5.5Q24.5 12 18.8 18.5' },
  speakerOff: { fill: SPEAKER, line: 'M16 9L22 15M22 9L16 15' },
  away: { line: 'M5 12H19' },
  broken: { line: 'M12 3.5V13.5M12 19.5V20' },
  leave: { fill: 'M1 14Q0 11 3 9Q12 4 21 9Q24 11 23 14L21 17Q20 18 17 16L15 14V12Q12 11 9 12V14L7 16Q4 18 3 17Z' },
};

/** `mark` painted `side` px wide in `ink`. */
export function paintVoiceMark(mark: VoiceMark, ink: string, side: number) {
  return (c: CanvasRenderingContext2D): void => {
    const { fill, line } = MARKS[mark];
    c.save();
    c.scale(side / 24, side / 24);
    c.lineCap = c.lineJoin = 'round';
    c.lineWidth = mark === 'broken' ? 3.4 : 2.2;
    c.fillStyle = c.strokeStyle = ink;
    if (fill) c.fill(new Path2D(fill));
    if (mark === 'micOff') {
      // (the slash cut clear of the mic under it, or the two run together at this size)
      c.globalCompositeOperation = 'destination-out';
      c.lineWidth = 5.5;
      c.stroke(new Path2D(SLASH));
      c.globalCompositeOperation = 'source-over';
      c.lineWidth = 2.2;
    }
    if (line) c.stroke(new Path2D(line));
    c.restore();
  };
}
