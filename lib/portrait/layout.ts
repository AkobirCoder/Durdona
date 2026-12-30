import { seededRandom } from "../random";
import type { Context2D } from "./canvas";

export const WORD_FONT =
  'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif';
export const WORD_WEIGHT = 700;

export interface Word {
  text: string;
  /** Matn boshlanadigan joy, manfiy bo‘lishi mumkin (chekkada kesilgan so‘z). */
  textX: number;
  /** So‘zning canvas ichidagi katagi, butun piksellarda. */
  x: number;
  y: number;
  w: number;
}

export interface Layout {
  width: number;
  height: number;
  lineHeight: number;
  fontSize: number;
  words: Word[];
  /** Har bir qatorning birinchi so‘zi indeksi, oxirida jami so‘zlar soni. */
  rowStart: number[];
}

interface Accent {
  readonly text: string;
  readonly every: number;
}

/** Iboralarni aralashtirib navbat bilan beradi: har bir til kamida bir marta chiqadi. */
function phrasePicker(phrases: readonly string[], accents: readonly Accent[]) {
  const random = seededRandom(2027);
  let deck: string[] = [];
  let count = 0;
  return {
    random,
    next() {
      count++;
      for (const accent of accents) if (count % accent.every === 0) return accent.text;
      if (deck.length === 0) {
        deck = [...phrases];
        for (let i = deck.length - 1; i > 0; i--) {
          const j = Math.floor(random() * (i + 1));
          [deck[i], deck[j]] = [deck[j], deck[i]];
        }
      }
      return deck.pop() ?? accents[0].text;
    },
  };
}

export function buildLayout(
  ctx: Context2D,
  width: number,
  height: number,
  lineHeight: number,
  phrases: readonly string[],
  accents: readonly Accent[],
): Layout {
  const fontSize = lineHeight / 1.1;
  const gap = Math.max(2, Math.round(fontSize * 0.32));
  const words: Word[] = [];
  const rowStart: number[] = [];
  const picker = phrasePicker(phrases, accents);
  const widths = new Map<string, number>();
  ctx.font = `${WORD_WEIGHT} ${fontSize}px ${WORD_FONT}`;

  for (let y = 0; y < height; y += lineHeight) {
    rowStart.push(words.length);
    let cursor = -Math.floor(picker.random() * fontSize * 5);
    while (cursor < width) {
      const text = picker.next();
      let measured = widths.get(text);
      if (measured === undefined) {
        measured = Math.ceil(ctx.measureText(text).width);
        widths.set(text, measured);
      }
      const x = Math.max(0, cursor);
      const right = Math.min(width, cursor + measured + 1);
      if (right > x) words.push({ text, textX: cursor, x, y, w: right - x });
      cursor += measured + gap;
    }
  }
  rowStart.push(words.length);
  return { width, height, lineHeight, fontSize, words, rowStart };
}
