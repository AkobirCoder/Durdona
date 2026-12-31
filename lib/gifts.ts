import { now } from "./director";

/** Sovg‘aning ochilish bosqichlari, soniyalarda. */
export const OPENING = {
  glow: [0, 0.5],
  lid: [0.45, 1.3],
  fountain: [0.8, 3.2],
  wish: [1.2, 6],
  scatter: [4.4, 6.2],
  gather: [8, 10],
  end: 10.2,
} as const;

/** Konvert ham sovg‘alar qatorida bosiladi: uning raqami. */
export const ENVELOPE_SPOT = 99;

const openedAt = new Map<number, number>();
const listeners = new Set<() => void>();
/** Sovg‘alarning ekrandagi o‘rni: sahna har kadrda yozadi, bosish va tilak shundan foydalanadi. */
const spots = new Map<number, { x: number; y: number; radius: number }>();

export function giftTime(i: number) {
  const at = openedAt.get(i);
  if (at === undefined) return -1;
  const t = now() - at;
  return t > OPENING.end ? -1 : t;
}

/** Ochilmagan bo‘lsa ochadi; ochilib turgan sovg‘a qayta yig‘ilguncha kutadi. */
export function openGift(i: number) {
  if (giftTime(i) >= 0) return false;
  openedAt.set(i, now());
  listeners.forEach((listener) => listener());
  return true;
}

export function resetGifts() {
  openedAt.clear();
  listeners.forEach((listener) => listener());
}

/** Eng oxirgi ochilgan va tilagi ko‘rinib turgan sovg‘a. */
export function currentWish() {
  let found = -1;
  let latest = -Infinity;
  openedAt.forEach((at, i) => {
    const t = giftTime(i);
    if (t >= OPENING.wish[0] && t < OPENING.wish[1] && at > latest) {
      found = i;
      latest = at;
    }
  });
  return found;
}

export function onGifts(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function writeGiftSpot(i: number, x: number, y: number, radius: number) {
  spots.set(i, { x, y, radius });
}

/** Sovg‘alar ko‘rinmaydigan holatda ularni bosib ham bo‘lmaydi. */
export const clearGiftSpots = () => spots.clear();

export const readGiftSpot = (i: number) => spots.get(i);

export function giftAt(x: number, y: number) {
  let found = -1;
  let nearest = 1;
  spots.forEach((spot, i) => {
    const distance = Math.hypot(x - spot.x, y - spot.y) / spot.radius;
    if (distance < nearest) {
      nearest = distance;
      found = i;
    }
  });
  return found;
}
