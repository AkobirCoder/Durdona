import { createCanvas, releaseCanvas, type Context2D } from "./canvas";
import { WORD_FONT, WORD_WEIGHT, type Layout } from "./layout";

export type Tone = "mono" | "colour";

/** Rasmning qorong‘i va yorug‘ chegaralari (0..1): xira suratda ham yuz aniq chiqadi. */
export interface Levels {
  low: number;
  high: number;
}

/** Rasmdan olinadigan qism, 0..1 ulushlarda. */
export interface Crop {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

const MAX_PHOTO_SIDE = 2400;

/** Rasmni yuklaydi, kadrlaydi va katta bo‘lsa darhol kichraytiradi. Hammasi brauzer ichida. */
export async function loadPhoto(src: string, crop: Crop): Promise<HTMLCanvasElement> {
  const image = new Image();
  image.src = src;
  await image.decode();
  const sw = image.naturalWidth * crop.width;
  const sh = image.naturalHeight * crop.height;
  const scale = Math.min(1, MAX_PHOTO_SIDE / Math.max(sw, sh));
  const { canvas, ctx } = createCanvas(sw * scale, sh * scale);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    image,
    image.naturalWidth * crop.x,
    image.naturalHeight * crop.y,
    sw,
    sh,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  dimWhiteBackdrop(ctx, canvas);
  strengthenDetail(ctx, canvas);
  return canvas;
}

/**
 * Oq studiya foni yuzdan yorqin bo‘lib qolmasligi uchun uni xiralashtiradi.
 * Faqat yuqori va yon chekkalarga tutashgan oq soha olinadi: yuz, ko‘z oqi va
 * yoqa o‘zgarmaydi. Foni oq bo‘lmagan rasmga ta’sir qilmaydi.
 */
function dimWhiteBackdrop(ctx: Context2D, photo: HTMLCanvasElement) {
  const scale = Math.min(1, 640 / Math.max(photo.width, photo.height));
  const mask = createCanvas(photo.width * scale, photo.height * scale, true);
  const { width, height } = mask.canvas;
  mask.ctx.drawImage(photo, 0, 0, width, height);
  const image = mask.ctx.getImageData(0, 0, width, height);
  const { data } = image;
  const found = new Uint8Array(width * height);
  const queue: number[] = [];
  const visit = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const i = y * width + x;
    if (found[i] || Math.min(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]) < 215) return;
    found[i] = 1;
    queue.push(i);
  };
  for (let x = 0; x < width; x++) visit(x, 0);
  for (let y = 0; y < height; y++) {
    visit(0, y);
    visit(width - 1, y);
  }
  while (queue.length > 0) {
    const i = queue.pop()!;
    const x = i % width;
    const y = (i - x) / width;
    visit(x - 1, y);
    visit(x + 1, y);
    visit(x, y - 1);
    visit(x, y + 1);
  }
  for (let i = 0; i < found.length; i++) {
    data[i * 4] = 22;
    data[i * 4 + 1] = 14;
    data[i * 4 + 2] = 38;
    data[i * 4 + 3] = found[i] ? 190 : 0;
  }
  mask.ctx.putImageData(image, 0, 0);
  ctx.drawImage(mask.canvas, 0, 0, photo.width, photo.height);
  releaseCanvas(mask.canvas);
}

/**
 * Mahalliy kontrast: har bir nuqtaning atrofidagi o‘rtacha yorug‘likdan farqi
 * kuchaytiriladi. Bir tekis yoritilgan yuzda burun va lab so‘zlar orasida ham
 * o‘qiladi. Yuz shakli o‘zgarmaydi, faqat soyalar chuqurlashadi.
 */
function strengthenDetail(ctx: Context2D, photo: HTMLCanvasElement) {
  const { width, height } = photo;
  // Bosqichma-bosqich kichraytirish: bir yo‘la kichraytirish ba’zi brauzerlarda dog‘ beradi.
  let small = createCanvas(width / 2, height / 2);
  small.ctx.drawImage(photo, 0, 0, small.canvas.width, small.canvas.height);
  while (small.canvas.width > 48) {
    const next = createCanvas(small.canvas.width / 2, small.canvas.height / 2);
    next.ctx.drawImage(small.canvas, 0, 0, next.canvas.width, next.canvas.height);
    releaseCanvas(small.canvas);
    small = next;
  }
  const soft = createCanvas(width, height, true);
  soft.ctx.imageSmoothingQuality = "high";
  soft.ctx.drawImage(small.canvas, 0, 0, width, height);
  const around = soft.ctx.getImageData(0, 0, width, height).data;
  const image = ctx.getImageData(0, 0, width, height);
  const { data } = image;
  for (let i = 0; i < data.length; i += 4) {
    const luma = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    const mean = 0.299 * around[i] + 0.587 * around[i + 1] + 0.114 * around[i + 2];
    // Farq cheklangan: soch va yuz chegarasida yorug‘ hoshiya paydo bo‘lmasin.
    const change = Math.min(10, Math.max(-60, (luma - mean) * 1.3));
    const gain = Math.max(0, luma + change) / Math.max(luma, 1);
    data[i] *= gain;
    data[i + 1] *= gain;
    data[i + 2] *= gain;
  }
  ctx.putImageData(image, 0, 0);
  releaseCanvas(small.canvas);
  releaseCanvas(soft.canvas);
}

export function measureLevels(photo: HTMLCanvasElement): Levels {
  const scale = 160 / Math.max(photo.width, photo.height);
  const { canvas, ctx } = createCanvas(photo.width * scale, photo.height * scale, true);
  ctx.drawImage(photo, 0, 0, canvas.width, canvas.height);
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const histogram = new Uint32Array(256);
  for (let i = 0; i < data.length; i += 4) {
    histogram[Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2])]++;
  }
  releaseCanvas(canvas);

  const total = data.length / 4;
  const percentile = (share: number) => {
    let sum = 0;
    for (let i = 0; i < 256; i++) {
      sum += histogram[i];
      if (sum >= total * share) return i / 255;
    }
    return 1;
  };
  // Chegaralar cheklangan: atayin qorong‘i yoki yorug‘ surat buzilib ketmasin.
  return { low: Math.min(0.12, percentile(0.02)), high: Math.max(0.7, percentile(0.985)) };
}

/** Suratni harflar ichida ko‘rinadigan holatga keltiradi: oq-qora yoki rangli. */
function gradePhoto(ctx: Context2D, width: number, height: number, tone: Tone, levels: Levels) {
  // Harflar orasi qora bo‘lgani uchun o‘rta tuslar biroz yoritiladi.
  const curve = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    const t = Math.min(1, Math.max(0, (i / 255 - levels.low) / (levels.high - levels.low)));
    curve[i] = 255 * (0.09 + 0.91 * Math.pow(t, 1.15));
  }

  const image = ctx.getImageData(0, 0, width, height);
  const { data } = image;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    const target = curve[Math.round(luma)];
    if (tone === "mono") {
      data[i] = data[i + 1] = data[i + 2] = target;
    } else {
      const gain = Math.min(2.4, target / Math.max(luma, 1));
      const lift = Math.max(0, target - luma * gain);
      const saturation = 1.18;
      data[i] = (luma + (r - luma) * saturation) * gain + lift;
      data[i + 1] = (luma + (g - luma) * saturation) * gain + lift;
      data[i + 2] = (luma + (b - luma) * saturation) * gain + lift;
    }
  }
  ctx.putImageData(image, 0, 0);
}

/** Chekkalarni yumshatadi: portret ramkada emas, fazoda erib turadi. */
function featherEdges(ctx: Context2D, width: number, height: number) {
  const size = Math.min(width, height) * 0.17;
  ctx.globalCompositeOperation = "destination-in";
  const fade = (x1: number, y1: number, length: number) => {
    const gradient = ctx.createLinearGradient(0, 0, x1, y1);
    const edge = size / length;
    for (const [at, alpha] of [[0, 0], [0.35, 0.2], [0.7, 0.75], [1, 1]]) {
      gradient.addColorStop(edge * at, `rgba(0,0,0,${alpha})`);
      gradient.addColorStop(1 - edge * at, `rgba(0,0,0,${alpha})`);
    }
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  };
  fade(width, 0, width);
  fade(0, height, height);
  ctx.globalCompositeOperation = "source-over";
}

function gradedPhoto(
  photo: HTMLCanvasElement,
  width: number,
  height: number,
  tone: Tone,
  levels: Levels,
) {
  const graded = createCanvas(width, height, true);
  graded.ctx.imageSmoothingQuality = "high";
  graded.ctx.drawImage(photo, 0, 0, graded.canvas.width, graded.canvas.height);
  gradePhoto(graded.ctx, graded.canvas.width, graded.canvas.height, tone, levels);
  return graded.canvas;
}

/**
 * Harflar ostidagi xira surat: ko‘zga yuzni butun ko‘rishga yordam beradi.
 * U so‘zlar bilan birga ko‘tarilmaydi, shuning uchun alohida qatlam.
 */
export function renderUnderlay(
  layout: Layout,
  photo: HTMLCanvasElement,
  levels: Levels,
  tone: Tone,
  scale = 1,
): HTMLCanvasElement {
  const { canvas, ctx } = createCanvas(layout.width * scale, layout.height * scale);
  const graded = gradedPhoto(photo, canvas.width, canvas.height, tone, levels);
  ctx.globalAlpha = 0.5;
  ctx.drawImage(graded, 0, 0);
  ctx.globalAlpha = 1;
  featherEdges(ctx, canvas.width, canvas.height);
  releaseCanvas(graded);
  return canvas;
}

/**
 * Surat harflar shakli orqali ko‘rinadigan qatlam. Rang so‘z bo‘yicha emas,
 * piksel bo‘yicha olinadi, shuning uchun yuz chiziqlari tiniq qoladi.
 * `scale` ekrandagi joylashuvni PNG uchun kattalashtiradi.
 */
export function renderLayer(
  layout: Layout,
  photo: HTMLCanvasElement,
  levels: Levels,
  tone: Tone,
  scale = 1,
): HTMLCanvasElement {
  const { canvas, ctx } = createCanvas(layout.width * scale, layout.height * scale);
  const graded = gradedPhoto(photo, canvas.width, canvas.height, tone, levels);

  ctx.font = `${WORD_WEIGHT} ${layout.fontSize * scale}px ${WORD_FONT}`;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#fff";
  const baseline = layout.lineHeight * 0.8;
  for (const word of layout.words) {
    ctx.fillText(word.text, word.textX * scale, (word.y + baseline) * scale);
  }
  ctx.globalCompositeOperation = "source-in";
  ctx.drawImage(graded, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  featherEdges(ctx, canvas.width, canvas.height);
  releaseCanvas(graded);
  return canvas;
}
