import { seededRandom } from "../random";
import type { Context2D } from "./canvas";

export const WORD_FONT =
  'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", sans-serif';
export const WORD_WEIGHT = 700;

export interface Word {
  text: string;
  /** Matn boshlanadigan joy, manfiy bo‘lishi mumkin (chekkada kesilgan so‘z). */
  textX: number;
  /** So‘z qatorining tepasi, u ham manfiy bo‘lishi mumkin. */
  textY: number;
  /** So‘zning canvas ichidagi katagi, butun piksellarda. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Katak keyingi so‘zgacha bo‘lgan oraliq bilan birga: ostki surat shu enda chiziladi. */
  cell: number;
}

export interface Layout {
  width: number;
  height: number;
  lineHeight: number;
  fontSize: number;
  /** Birinchi qatorning tepasi: yaqinlashtirilganda 0 dan kichik bo‘lishi mumkin. */
  top: number;
  words: Word[];
  /** Har bir qatorning birinchi so‘zi indeksi, oxirida jami so‘zlar soni. */
  rowStart: number[];
}

/** Ko‘rinayotgan qism: `x`, `y` butun portret piksellarida, `zoom` necha marta kattaligi. */
export interface View {
  zoom: number;
  x: number;
  y: number;
}

/** Arab yoki ibroniy yozuvidagi undov belgisi ham o‘z tomonida turadi. */
export const isolate = (text: string) => `\u2068${text}\u2069`;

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
        measured = Math.ceil(ctx.measureText(isolate(text)).width);
        widths.set(text, measured);
      }
      const x = Math.max(0, cursor);
      const right = Math.min(width, cursor + measured + 1);
      if (right > x) {
        words.push({ text, textX: cursor, textY: y, x, y, w: right - x, h: Math.min(lineHeight, height - y), cell: right - x });
      }
      cursor += measured + gap;
    }
  }
  rowStart.push(words.length);
  fillCells(words, rowStart, width);
  return { width, height, lineHeight, fontSize, top: 0, words, rowStart };
}

/** So‘zlar orasidagi bo‘shliqni chapdagi so‘zga beradi, aks holda u yerda qora chiziqcha qoladi. */
function fillCells(words: Word[], rowStart: readonly number[], width: number) {
  for (let row = 0; row < rowStart.length - 1; row++) {
    for (let i = rowStart[row]; i < rowStart[row + 1]; i++) {
      const end = i + 1 < rowStart[row + 1] ? words[i + 1].x : width;
      words[i].cell = Math.max(words[i].w, end - words[i].x);
    }
  }
}

/** Qatorlar va kataklar butun pikselga tushadigan eng yaqin ko‘rinish. */
export function snapView(full: Layout, view: View): View {
  const zoom = Math.max(1, Math.round(full.lineHeight * view.zoom) / full.lineHeight);
  const snap = (offset: number, size: number) =>
    Math.round(Math.min(size - size / zoom, Math.max(0, offset)) * zoom) / zoom;
  return { zoom, x: snap(view.x, full.width), y: snap(view.y, full.height) };
}

/** Yaqinlashtirilgan portretda ko‘rinadigan so‘zlar, canvas piksellarida. */
export function viewLayout(full: Layout, view: View): Layout {
  if (view.zoom === 1) return full;
  const { zoom } = view;
  const { width, height } = full;
  const lineHeight = Math.round(full.lineHeight * zoom);
  const offsetY = Math.round(view.y * zoom);
  const first = Math.floor(offsetY / lineHeight);
  const words: Word[] = [];
  const rowStart: number[] = [];
  for (let row = first; row < full.rowStart.length - 1; row++) {
    const textY = row * lineHeight - offsetY;
    if (textY >= height) break;
    rowStart.push(words.length);
    const y = Math.max(0, textY);
    const h = Math.min(height, textY + lineHeight) - y;
    for (let i = full.rowStart[row]; i < full.rowStart[row + 1]; i++) {
      const word = full.words[i];
      const x = Math.max(0, Math.round((word.x - view.x) * zoom));
      const right = Math.min(width, Math.round((word.x + word.w - view.x) * zoom));
      if (right <= x) continue;
      words.push({ text: word.text, textX: (word.textX - view.x) * zoom, textY, x, y, w: right - x, h, cell: right - x });
    }
  }
  rowStart.push(words.length);
  fillCells(words, rowStart, width);
  return {
    width,
    height,
    lineHeight,
    fontSize: full.fontSize * zoom,
    top: first * lineHeight - offsetY,
    words,
    rowStart,
  };
}
