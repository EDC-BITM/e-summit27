// Where the nine stones stand and how each is turned toward the light.
import { qAxis, qMul } from './mini.js';

export const IDS = ['capital-eleven', 'reverse-shark-tank', 'b-plan', 'ui-ux-arena', 'maze-of-markets', 'fault-lines', 'workshop', 'ad-venture', 'intelligent-investor'];

// roll (in the picture plane), pitch (toward the reader), yaw (about its own length)
export const POSE = {
  'capital-eleven': [-0.24, 0.22, 0.50],
  'b-plan': [0.16, 0.22, 0.62],
  'reverse-shark-tank': [-0.20, 0.20, 0.95],
  'ui-ux-arena': [0.10, 0.34, 0.50],
  'maze-of-markets': [-0.22, 0.52, 1.15],
  'fault-lines': [0.30, 0.16, 0.20],
  workshop: [-0.10, 0.20, 0.36],
  'ad-venture': [0.14, 0.24, 0.18],
  'intelligent-investor': [0.20, 0.30, 0.62],
};
// moved down (in slots) so all nine stand on one middle line
export const NINE_Y = { 'ui-ux-arena': 0.06, 'maze-of-markets': 0.06, 'ad-venture': 0.05, 'fault-lines': -0.06 };
// drawn size beside its neighbours, so a needle and a ball weigh the same
export const NINE_SIZE = {
  'capital-eleven': 1.42, 'b-plan': 1.30, 'reverse-shark-tank': 1.42, 'ui-ux-arena': 1.22, 'maze-of-markets': 1.24, 'fault-lines': 1.46, workshop: 1.26, 'ad-venture': 1.34, 'intelligent-investor': 1.08,
};
export function turned(id, flip, { roll = 0, pitch = 0, yaw = 0 } = {}) {
  const [r, p, y] = POSE[id];
  return qMul(qAxis(0, 0, 1, r + roll + (flip ? Math.PI : 0)), qMul(qAxis(1, 0, 0, p + pitch), qAxis(0, 1, 0, y + yaw)));
}

// The hero: x, y (of the pinned screen), size (of its height), depth toward the reader, roll, yaw
export const HERO = [
  { id: 'capital-eleven', x: 0.960, y: 0.900, s: 0.56, z: 0.12, roll: -0.37, yaw: -0.3 },
];
// On a phone the stone is the one on the founder's bench: `film` says where it sits in the picture, and it grows from there.
export const HERO_SMALL = [
  { id: 'capital-eleven', x: 0.5, y: 0.6, film: { tall: [0.4605, 0.607], wide: [0.1875, 0.725] }, s: 0.034, z: 0, roll: -0.2, yaw: 0.2 },
];
