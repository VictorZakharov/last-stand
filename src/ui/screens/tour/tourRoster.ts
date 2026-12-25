// A close view of Play Together for the tour. Use the game's portraits and fonts at the
// panel's pixel density so a desktop player can read the names even at high DPI.
import { portraitUrl } from '../../portraitArt';
import { ACCENT, FRAME, INK } from '../../kit/theme';

const PARTY = [
  { name: 'Elara', role: 'Mage', portrait: 'mage-12', color: '#f7b6ad', shade: '#502520' },
  { name: 'Bram', role: 'Warrior', portrait: 'warrior-15', color: '#ebcb86', shade: '#49341b' },
];

export function rosterArt(): HTMLImageElement[] {
  return PARTY.map(({ portrait }) => {
    const image = new Image();
    image.src = portraitUrl(portrait)!;
    return image;
  });
}

/** The two rows of the party we filmed. Keep the host badge and leave out the lab's private link. */
export function paintRoster(c: CanvasRenderingContext2D, portraits: HTMLImageElement[], width: number, height: number): void {
  c.save();
  c.scale(width / 640, height / 400);
  const ground = c.createRadialGradient(320, -90, 10, 320, 0, 470);
  ground.addColorStop(0, '#46331c');
  ground.addColorStop(1, '#0e0a08');
  c.fillStyle = ground;
  c.fillRect(0, 0, 640, 400);
  c.fillStyle = INK;
  c.font = '700 37px Cinzel, Georgia, serif';
  c.fillText('Play Together', 34, 62);
  c.fillStyle = ACCENT;
  c.font = '700 28px Cinzel, Georgia, serif';
  c.textAlign = 'right';
  c.fillText('2 / 4', 602, 61);
  c.fillStyle = FRAME;
  c.fillRect(26, 85, 588, 1.5);
  for (const [i, member] of PARTY.entries()) {
    const y = 169 + i * 141;
    const row = c.createLinearGradient(23, y, 617, y);
    row.addColorStop(0, member.shade);
    row.addColorStop(1, '#18120f');
    c.fillStyle = row;
    c.beginPath();
    c.roundRect(23, y - 63, 594, 126, 10);
    c.fill();
    c.strokeStyle = '#775532';
    c.lineWidth = 1.5;
    c.stroke();
    c.save();
    c.beginPath();
    c.arc(97, y, 51, 0, 2 * Math.PI);
    c.fillStyle = '#1c1410';
    c.fill();
    c.clip();
    const image = portraits[i];
    if (image.naturalWidth) c.drawImage(image, 45, y - 52, 104, 104);
    else {
      c.textAlign = 'center';
      c.fillStyle = INK;
      c.fillText(member.name[0], 97, y + 10);
    }
    c.restore();
    c.lineWidth = 2.5;
    c.strokeStyle = ACCENT;
    c.stroke();
    c.textAlign = 'left';
    c.font = '700 36px Cinzel, Georgia, serif';
    c.fillStyle = '#fff2d9';
    c.fillText(member.name, 176, y - 4);
    c.font = '600 27px Cinzel, Georgia, serif';
    c.fillStyle = member.color;
    c.fillText(member.role, 177, y + 34);
    if (i === 0) {
      c.textAlign = 'right';
      c.fillStyle = ACCENT;
      c.font = '700 23px Cinzel, Georgia, serif';
      c.fillText('HOST', 585, y + 8);
    }
  }
  c.restore();
}
