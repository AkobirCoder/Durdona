/**
 * Umumiy vaqt: kirish filmi sahifada ham, 3D sahnada ham bitta soat bo‘yicha yuradi.
 * To‘xtatish tugmasi va yashirilgan oyna shu soatni ushlab turadi.
 */

/** Saytning holatlari: kirish filmi, portret, sovg‘alar yoniga borish va maktub. */
export type Phase = "intro" | "portrait" | "gifts" | "letter";

/** Kirish filmining bosqichlari, soniyalarda. Undan keyin portret va sarlavha chiqadi. */
export const INTRO = {
  sky: [0.2, 3.2],
  dust: [1.2, 3],
  tree: [3, 7.2],
  lights: [6.6, 10],
  gifts: [8.6, 11.8],
  envelope: [10.4, 12.4],
  sleighBuild: [9.8, 12],
  sleighFlight: [11.6, 17.2],
  end: 16.6,
} as const;

/** Film tugagan (yoki o‘tkazib yuborilgan) paytdagi vaqt. */
const OVER = 1000;

const holds = new Set<string>();
let offset = 0;
let heldAt = 0;
let introStart: number | null = null;
let over = false;

const real = () => performance.now() / 1000;

/** To‘xtab turgan vaqtlar hisobga olinmagan soat. */
export const now = () => (holds.size > 0 ? heldAt : real()) - offset;

export const isHeld = () => holds.size > 0;

export function hold(reason: string, active: boolean) {
  const before = holds.size;
  if (active) holds.add(reason);
  else holds.delete(reason);
  if (before === 0 && holds.size > 0) heldAt = real();
  if (before > 0 && holds.size === 0) offset += real() - heldAt;
}

export function resetIntro() {
  introStart = null;
  over = false;
}

export function startIntro() {
  introStart ??= now();
}

export function endIntro() {
  over = true;
}

export function introTime() {
  if (over) return OVER;
  return introStart === null ? 0 : now() - introStart;
}

/** Vaqt oralig‘ining qancha qismi o‘tgani: 0 dan 1 gacha. */
export function progress([from, to]: readonly [number, number], time = introTime()) {
  return Math.min(1, Math.max(0, (time - from) / (to - from)));
}
