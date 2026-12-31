import { now } from "./director";

/** Maktubning ochilish bosqichlari, soniyalarda. */
export const UNSEAL = {
  seal: [0, 0.6],
  flap: [0.5, 1.4],
  paper: [1.2, 2.4],
  /** Shu paytda o‘qiladigan varaq zarrali qog‘oz o‘rniga chiqadi. */
  sheet: 2.1,
} as const;

let openedAt: number | null = null;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());

export function openLetter() {
  openedAt ??= now();
  changed();
}

export function closeLetter() {
  openedAt = null;
  changed();
}

/** Muhr bosilgandan beri o‘tgan vaqt; yopiq maktub uchun −1. */
export const letterTime = () => (openedAt === null ? -1 : now() - openedAt);

export function onLetter(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}
