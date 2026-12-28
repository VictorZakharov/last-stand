// A round keeps its source on both sides of midnight and across room changes.
// The village faces already have ward portraits. Only their hair and clothes
// are dyed here. Hide and mane colours multiply the donkey's own markings.
export const MERCHANTS = [
  {
    name: 'Rowan', town: 'North farm', armoury: false, role: 'stablehand', hair: [0.22, 0.15, 0.12],
    tunic: 0x943f26, sleeve: 0x754127, hood: 0x304939, hose: 0x484033,
    hide: 0xffffff, mane: 0xf5eddd,
  },
  {
    name: 'Cedric', town: 'West mill', armoury: false, role: 'cook', hair: [0.65, 0.61, 0.56],
    tunic: 0x345677, sleeve: 0xaa916c, hood: 0x6e3326, hose: 0x3f342c,
    hide: 0xd1d9e3, mane: 0xced4e1,
  },
  {
    name: 'Berel', town: 'Green hill', armoury: false, role: 'gardener', hair: [0.48, 0.24, 0.13],
    tunic: 0x3e653e, sleeve: 0x64573c, hood: 0xb27a37, hose: 0x34292b,
    hide: 0xe6bd99, mane: 0xe1b693,
  },
  {
    name: 'Athol', town: 'Ironbridge', armoury: true, role: 'carrier', hair: [0.13, 0.11, 0.1],
    tunic: 0x462f41, sleeve: 0x9a552e, hood: 0x293540, hose: 0x353238,
    hide: 0x9c9390, mane: 0x95847d,
  },
] as const;

export type Merchant = typeof MERCHANTS[number];

/** The manifest and the team take the same round, including the previous day's last arrival. */
export function merchantFor(index: number): Merchant {
  const n = MERCHANTS.length;
  return MERCHANTS[((index % n) + n) % n];
}
