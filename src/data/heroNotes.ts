// Shared by the in-game guide and the public Heroes page, independent of the foe registry.
/** A combo names skills by their `impl`; one whose skills a class doesn't have (a skill still in an open PR, or taken
 *  out) isn't shown, nor one the weapons in hand can't do. */
export interface ComboNote { name: string; steps: string[]; how: string }

export interface ClassNote {
  /** how the class plays, in a few sentences */
  overview: string;
  tips: string[];
  /** a skill's own advice, by `impl`, beyond what its description says: a line, or a few where it needs them */
  skills: Record<string, string | string[]>;
  combos: ComboNote[];
}

export const CLASS_NOTES: Record<string, ClassNote> = {
  warrior: {
    overview: 'The warrior fights up close and lives through what would kill anyone else. Your basic attack refills your Energy, so the more foes you hit the more skills you can use. What you hold decides several of your skills: a shield, a great weapon, a weapon in each hand, or nothing at all.',
    tips: [
      'Keep swinging: Rending Cleave restores Energy for every foe it hits, so a big pack is fuel.',
      'Bull Rush can be used while another skill winds up or is held, and the other skill carries on.',
      'Raise your shield against a big hit you see coming, not all the time: it drains Energy and slows you.',
      'Iron Bellow is both an escape (it hurls foes back) and a second Health bar. Use it before a boss slam, not after.',
      'Elites and bosses are not carried by Bull Rush, only driven back.',
      'With empty hands, never stop hitting: Frenzy drains once you go two seconds without landing a blow or taking one. Hits from Bloodrush do not count.',
    ],
    skills: {
      cleave: [
        'Tap in rhythm for a cut across, one back, then an overhead blow. Hold to raise the weapon and release for up to half as hard again.',
        'Pull the mouse left or right as you hold to cut from that side, or look up for an overhead blow. From above, drag from where you clicked: the weapon travels the way you drag.',
        'Held straight ahead, a sword pokes and an axe, mace or maul swings up. In the back, either is a backstab for three times the damage.',
        'A side cut held for a third of a second turns a foe round and stuns it for a moment: its back is yours. Bosses cannot be turned.',
        'Swords hit harder the further and faster the edge travels. An axe adds a cut to its impact, a mace or maul is impact alone.',
        'Follow-up hits wear down a foe\'s poise: break it to interrupt the foe. Elites and bosses stand firm. Their slams break your chain and their bolts slow you, so block or step clear.',
      ],
      raiseShield: 'Turn to face the danger: only blows from the front are blocked.',
      crescent: 'Line up a pack before you loose it: it hits everything along its path.',
      twinFangs: 'Instant: use it to close a gap or finish a caster.',
      turnabout: 'One weapon, the other hand empty. Seize the foe that worries you most, then strike at once: its back is open for under two seconds, to one blow. A heavy cut or a held strike makes the most of it.',
      tempest: 'Walk into a pack while spinning. Stop before your Energy runs dry.',
      bullRush: 'Hold to see your way and everyone you will meet, let go to charge. A gap closer, an escape and a crowd-gatherer: everything swept up is thrown together where you stop.',
      powerStrike: 'Hold your attack until the second ring round the cursor closes, then let go when the pack is where you want it: you can walk, turn and change direction while you hold. The ground shows where it will land and who it will hit. Off your bar or short of Energy, a held strike stays an ordinary strong one. Brutes, elites and bosses are not knocked down.',
      ironBellow: 'Use it when surrounded, or just before a hit you cannot avoid.',
      potion: 'You can move while drinking. Drink early rather than late.',
      savageFists: [
        'Click for short punches, or hold to charge one for up to 2 s: a full charge hits four times as hard and stuns for half a second.',
        'Step right up. A punch lands harder at full stretch, harder as you walk into it, and harder still as you swing your aim across with the punching hand.',
        'A punch to the head is always a critical hit. Each punch refills Energy and builds Frenzy.',
      ],
      pounce: [
        'Hold to aim from 2 to 16 m off and see everyone it will take down, then let go: you leap over all between and land both fists on your foe.',
        'Small foes within 4 m before you are knocked down. A Brute is stunned, and a boss drops what it was doing if you leapt from 8 m or more.',
        'Your other skills can be cast in the air: Wrath above all.',
      ],
      rampage: [
        'Hold it and box your way in: the hook catches foes at your sides, the uppercut sends small ones reeling, and every eighth punch that lands knocks them down.',
        'Each punch that lands makes the next hit harder and cost more Energy, up to twice both after 20. Only blows that land feed Frenzy.',
      ],
      bloodrush: [
        'Hold to see your way and everyone on it, let go to dash straight through them, even a boss, and come out behind.',
        'At full Frenzy it has no cooldown, but each dash within 6 seconds of the last costs twice as much Energy. Its hits build no Frenzy.',
        'Other skills can be cast as it runs: end it with Wrath for a harder blow.',
      ],
      wrath: 'Spend your Frenzy: the more you have, the harder it hits, and it has no cooldown. From 5 it slams everything round you, at 10 it breaks the ground open and throws small foes into the air. Cast it in the air just before a Pounce lands, or as a Bloodrush ends, and it hits up to half as hard again with that speed behind it.',
      unchained: 'Use it at full Frenzy: for 8 s it won\'t decay over time and can climb to 15 — casting Wrath still spends it as usual, so build past 10 before finishing with Wrath.',
      colossusForm: [
        'Double your size and gain a full bar of temporary Health, which takes damage first and goes as you shrink.',
        'Your primary attack throws small foes or punches heavy ones back. Your secondary launches small foes and stuns them as they land. Both are free.',
        'You move slower, stomp as you walk, and shrug off stuns, grabs, roots and knockback. In the training yard, press it again to shrink.',
      ],
    },
    combos: [
      { name: 'Crushing rush', steps: ['powerStrike', 'bullRush'], how: 'Hold Rending Cleave until it is a Power Strike, then Bull Rush and let go on the way: you charge in carrying the pack, and the blow lands on them as the charge ends.' },
      { name: 'Spinning charge', steps: ['tempest', 'bullRush'], how: 'Hold Steel Tempest, then Bull Rush: you charge through the pack still spinning.' },
      { name: 'Gather and sweep', steps: ['bullRush', 'cleave'], how: 'Bull Rush throws everything it swept up together where you stop: turn and Cleave the whole heap, refilling your Energy.' },
      { name: 'Breathing room', steps: ['ironBellow', 'potion'], how: 'Surrounded and low: Iron Bellow hurls them back and wards you, then drink while they come back.' },
      { name: 'Into the pack', steps: ['bloodrush', 'wrath'], how: 'Bare hands: at full Frenzy, Bloodrush through a line of foes again and again with no cooldown while your Energy lasts (each dash costs twice the last), then turn and spend it all with Wrath.' },
      { name: 'Unchained wrath', steps: ['unchained', 'rampage', 'wrath'], how: 'Bare hands: Unchained, then Rampage through the pack to climb past 10 Frenzy, and end it with the strongest Wrath there is.' },
    ],
  },
  mage: {
    overview: 'The mage deals the most damage from range but has the least Health. Your staff decides your main attack: each school gives a different spell, and with no staff at all it is Void Lance. Keep moving, keep foes at a distance, and use your control spells to stop the dangerous ones.',
    tips: [
      'Your staff\'s spell costs no Energy: Energy is for your other skills.',
      'Glacial Nova and Veilstep are your escapes. Do not spend them both at once.',
      'Void Lance pierces everything in its line: line foes up before you channel it.',
      'Maelstrom drags foes in as it rolls: cast it ahead of a pack, not on top of it.',
      'Bosses shake off freezes and are not dazed: save those for the pack around them.',
      'Save Hollow Star for a crowd. Its cooldown continues between waves and gear cannot shorten it.',
    ],
    skills: {
      splinterBolt: 'Aim at a foe to guide the bolt toward it. Fire into open space to let it seek a nearby foe. The splinters seek other targets.',
      cinderburst: 'Aim at the middle of a pack, not at a single foe.',
      stormcall: 'Hold for a full charge on a big target; tap only to finish.',
      lifethread: 'Aim near the ally you want: it picks the one nearest your aim. Keep it on them: it heals more the longer it stays.',
      starfall: 'The crystals land scattered round your aim: best on a pack.',
      voidLance: 'Slow to move while channelling: start it from a safe spot.',
      glacialNova: 'Cast it as they reach you, then walk away or hit them while frozen.',
      maelstrom: 'It pulls: cast it so it rolls through the pack.',
      hollowStar: 'Aim at a tight pack. The hole swallows the nearest small, non-elite enemies first. Large enemies and elites are pulled in and take damage over time. Bosses stay put and take double damage.',
      blink: 'Hold to pick the spot. Nothing hits you on the way, so blink through attacks.',
      potion: 'You can move while drinking.',
    },
    combos: [
      { name: 'Freeze and burn', steps: ['glacialNova', 'cinderburst'], how: 'Freeze the pack round you, step back, and burst them while they cannot move.' },
      { name: 'Into the storm', steps: ['maelstrom', 'starfall'], how: 'Maelstrom drags the pack together; drop Starfall on the knot it makes.' },
      { name: 'Event horizon', steps: ['glacialNova', 'hollowStar'], how: 'Freeze the pack around you, step back and open the hole beneath them. The pull keeps them together as the ice breaks.' },
      { name: 'Out and through', steps: ['blink', 'voidLance'], how: 'Veilstep out of the pack, turn, and lance the line that follows you.' },
    ],
  },
  ranger: {
    overview: 'The ranger kills from the furthest away and moves the fastest. A bow hits harder the further it is drawn; a crossbow needs only a tap, but reloads slowly. Root the pack in vines, keep it busy with your Strawman, and never let foes reach you.',
    tips: [
      'Draw a bow fully when you can: a full draw is faster and harder. A crossbow hits its hardest on a tap.',
      'A full draw or an aimed bolt has stopping power: small foes stop or fall, big ones slow. Hit a leg and it limps, a shoulder and it twists round and slows. Bosses shrug it off, and Full Auto has none.',
      'Aim for the head: over the shoulder or through the eyes, an aimed shot to a foe\'s head is always a critical hit. A boss\'s head is no weak spot.',
      'Snarebloom Arrow roots every foe where it lands. They still strike what they can reach, but take a quarter more from every hit. In co-op its vines catch your partners too.',
      'Strawman pulls the common foes off you for a few seconds: shoot them while they gather round it.',
      'Hailfletch roots you while you shoot: use it from a safe spot or behind a Strawman.',
      'Aim Seeker at your first foe. Keep moving or take another shot while the red trail winds through the pack.',
      'Casters dodge or duck single arrows they see coming: hit them from the side or from above.',
    ],
    skills: {
      nockShot: 'Your bread and butter: draw a bow to full on tough foes, or tap for quick arrows on weak ones and while you back away. A crossbow needs no draw: tap, then keep away while it reloads.',
      fanShot: 'Up close, every arrow of the fan can hit the same big foe.',
      piercingShot: 'Line foes up: it goes through all of them.',
      arrowRain: 'Arrows fall at random across the area: best on a packed group. It never comes down close by, so it is no help against the foes at your side: shoot those, or step away first.',
      powderhead: 'Shoot the foe in the middle of the pack: the charge rides it for half a second, then the blast strikes everyone round it.',
      rattlebox: 'Fire in short bursts for heads: the first bolts fly true. Hold it down for a pack, where the wide spray still finds someone. A quick let-go steadies it only a little, so give it over a second. Walk backwards as it fires to keep your distance.',
      crimsonFlight: 'Aim at a foe and tap, or hold to adjust your aim before releasing. The arrow seeks fresh targets after that. When only one remains, it loops back through that foe until it runs out of strikes or time.',
      snarebloom: 'Loose it at the pack\'s feet, not just at a foe: it blooms wherever it lands. Drawn to full, a bow\'s vines hold longest; a crossbow\'s always do.',
      strawman: 'Place it between you and the pack. Elites and bosses ignore it.',
      potion: 'You can move while drinking.',
    },
    combos: [
      { name: 'Lure and blast', steps: ['strawman', 'powderhead'], how: 'With a crossbow: raise the Strawman, then lodge a Powderhead in the pack gathered round it.' },
      { name: 'Lure and rain', steps: ['strawman', 'arrowRain'], how: 'Raise the Strawman, let the pack gather round it, and rain arrows on the knot.' },
      { name: 'Crimson thicket', steps: ['snarebloom', 'crimsonFlight'], how: 'Root the pack with Snarebloom, then send the arrow through it. Each pass deals extra damage while the vines hold.' },
      { name: 'Hold and rain', steps: ['snarebloom', 'arrowRain'], how: 'Root the pack where it stands, step back past Hailfletch\'s least reach and rain on the held knot.' },
      { name: 'Root the line', steps: ['snarebloom', 'piercingShot'], how: 'Rooted foes stand still and take more: line them up and drive a Lancewood Shot through them all.' },
      { name: 'Skewer the line', steps: ['strawman', 'piercingShot'], how: 'Foes walking to the Strawman form a line: drive a Lancewood Shot down it.' },
    ],
  },
};
