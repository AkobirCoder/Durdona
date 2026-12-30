import { createCanvas, releaseCanvas } from "./canvas";
import { WORD_FONT } from "./layout";

const SIZE = 24;
/** Hech qaysi shriftda yo‘q belgi: qurilma “bo‘sh katak”ni qanday chizishini ko‘rsatadi. */
const MISSING = "\u{10FFFE}";

/**
 * Qurilmada shrifti bor iboralarnigina qoldiradi, portretda bo‘sh kataklar
 * paydo bo‘lmasligi uchun. Har bir belgi bir martagina tekshiriladi.
 */
export function supportedPhrases(list: readonly string[]): string[] {
  const { canvas, ctx } = createCanvas(SIZE * 2, SIZE * 2, true);
  ctx.font = `600 ${SIZE}px ${WORD_FONT}`;
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff";

  const fingerprint = (char: string) => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillText(char, 4, SIZE);
    const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
    let hash = 0;
    for (let i = 3; i < data.length; i += 4) hash = (hash * 31 + data[i]) | 0;
    return hash;
  };

  const missing = fingerprint(MISSING);
  const known = new Map<string, boolean>();
  const isDrawable = (char: string) => {
    let ok = known.get(char);
    if (ok === undefined) {
      ok = fingerprint(char) !== missing;
      known.set(char, ok);
    }
    return ok;
  };

  // Faqat harflar tekshiriladi: qo‘shimcha belgilar yakka holda boshqacha chiziladi.
  const result = list.filter((text) =>
    Array.from(text).every(
      (char) => char.charCodeAt(0) < 128 || !/\p{L}/u.test(char) || isDrawable(char),
    ),
  );
  releaseCanvas(canvas);
  return result;
}
