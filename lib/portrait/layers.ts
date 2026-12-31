import { createCanvas, releaseCanvas, type Context2D } from "./canvas";
import { isolate, WORD_FONT, WORD_WEIGHT, type Layout } from "./layout";

export type Tone = "mono" | "colour";

/** Rasmning qorong‘i va yorug‘ chegaralari (0..1): xira suratda ham yuz aniq chiqadi. */
interface Levels {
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

/** Suratda e’tibor markazi (kadr ulushlarida): undan tashqarisi tun rangiga erib ketadi. */
export interface Focus {
  readonly x: number;
  readonly y: number;
  readonly radiusX: number;
  readonly radiusY: number;
  readonly softness: number;
}

/** Harflar ichida ko‘rinishga tayyor surat, ikki rangda. */
export interface Photo extends Record<Tone, HTMLCanvasElement> {
  width: number;
  height: number;
}

/** Butun suratning canvasdagi o‘rni: yaqinlashtirilganda canvasdan katta. */
export interface Frame {
  x: number;
  y: number;
  width: number;
  height: number;
}

const NIGHT = [10, 16, 40] as const;
const MAX_PHOTO_SIDE = 1800;

/** Rasmni yuklaydi, kadrlaydi va katta bo‘lsa darhol kichraytiradi. Hammasi brauzer ichida. */
export async function loadPhoto(src: string, crop: Crop, focus?: Focus): Promise<Photo> {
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
  // Yirik qadam ko‘z, qosh va labni ajratadi, mayda qadam ularning chizig‘ini tiniqlashtiradi.
  strengthenDetail(ctx, canvas, 14, 0.3);
  strengthenDetail(ctx, canvas, 72, 0.55);
  if (focus) fadeAround(ctx, canvas, focus);
  const levels = measureLevels(canvas);
  const colour = createCanvas(canvas.width, canvas.height, true);
  colour.ctx.drawImage(canvas, 0, 0);
  const rim = goldenRim(canvas);
  gradePhoto(ctx, canvas.width, canvas.height, "mono", levels);
  gradePhoto(colour.ctx, canvas.width, canvas.height, "colour", levels);
  for (const [target, strength] of [[ctx, 0.25], [colour.ctx, 0.35]] as const) {
    target.globalCompositeOperation = "screen";
    target.globalAlpha = strength;
    target.drawImage(rim, 0, 0, canvas.width, canvas.height);
    target.globalAlpha = 1;
    target.globalCompositeOperation = "source-over";
  }
  releaseCanvas(rim);
  return { width: canvas.width, height: canvas.height, mono: canvas, colour: colour.canvas };
}

export function releasePhoto(photo?: Photo) {
  releaseCanvas(photo?.mono);
  releaseCanvas(photo?.colour);
}

/** Orqa fondagi ortiqcha narsalar ko‘zni yuzdan chalg‘itmasligi uchun ularni qorong‘ilashtiradi. */
function fadeAround(ctx: Context2D, photo: HTMLCanvasElement, focus: Focus) {
  const outer = 1 + focus.softness;
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, outer);
  const night = NIGHT.join(",");
  gradient.addColorStop(0, `rgba(${night},0)`);
  gradient.addColorStop(0.9 / outer, `rgba(${night},0)`);
  gradient.addColorStop(1.12 / outer, `rgba(${night},0.42)`);
  gradient.addColorStop(1, `rgba(${night},0.74)`);
  ctx.save();
  ctx.translate(focus.x * photo.width, focus.y * photo.height);
  ctx.scale(focus.radiusX * photo.width, focus.radiusY * photo.height);
  ctx.fillStyle = gradient;
  ctx.fillRect(-10, -10, 20, 20);
  ctx.restore();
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
    data[i * 4] = NIGHT[0];
    data[i * 4 + 1] = NIGHT[1];
    data[i * 4 + 2] = NIGHT[2];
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
function strengthenDetail(ctx: Context2D, photo: HTMLCanvasElement, cells: number, strength: number) {
  const { width, height } = photo;
  // Bosqichma-bosqich kichraytirish: bir yo‘la kichraytirish ba’zi brauzerlarda dog‘ beradi.
  let small = createCanvas(width / 2, height / 2);
  small.ctx.drawImage(photo, 0, 0, small.canvas.width, small.canvas.height);
  while (small.canvas.width > cells) {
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
    const change = Math.min(14, Math.max(-20, (luma - mean) * strength));
    const gain = Math.max(0, luma + change) / Math.max(luma, 1);
    data[i] *= gain;
    data[i + 1] *= gain;
    data[i + 2] *= gain;
  }
  ctx.putImageData(image, 0, 0);
  releaseCanvas(small.canvas);
  releaseCanvas(soft.canvas);
}

function measureLevels(photo: HTMLCanvasElement): Levels {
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

/**
 * Soch va kiyim chetidagi oltin nur. Faqat qorong‘i joyning yorug‘ joyga
 * tutashgan chegarasi olinadi, shuning uchun yuzga chiziq tushmaydi.
 */
function goldenRim(photo: HTMLCanvasElement) {
  const scale = Math.min(1, 300 / Math.max(photo.width, photo.height));
  const { canvas, ctx } = createCanvas(photo.width * scale, photo.height * scale, true);
  const { width, height } = canvas;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(photo, 0, 0, width, height);
  const image = ctx.getImageData(0, 0, width, height);
  const { data } = image;
  const luma = new Float32Array(width * height);
  for (let i = 0; i < luma.length; i++) {
    luma[i] = (0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]) / 255;
  }
  const at = (x: number, y: number) =>
    luma[Math.min(height - 1, Math.max(0, y)) * width + Math.min(width - 1, Math.max(0, x))];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const edge = Math.hypot(at(x + 2, y) - at(x - 2, y), at(x, y + 2) - at(x, y - 2));
      const dark = Math.min(1, Math.max(0, (0.42 - luma[i]) / 0.25));
      data[i * 4] = 255;
      data[i * 4 + 1] = 190;
      data[i * 4 + 2] = 92;
      data[i * 4 + 3] = 255 * Math.min(0.8, Math.max(0, edge - 0.05) * 2.4) * dark;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** Suratni harflar ichida ko‘rinadigan holatga keltiradi: oq-qora yoki rangli. */
function gradePhoto(ctx: Context2D, width: number, height: number, tone: Tone, levels: Levels) {
  // Harflar orasi qorong‘i. Soch va kiyim qora dog‘ bo‘lib qolmasligi uchun soyalar ko‘tariladi.
  const curve = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    const t = Math.min(1, Math.max(0, (i / 255 - levels.low) / (levels.high - levels.low)));
    curve[i] = 255 * (0.17 + 0.83 * Math.pow(t, 0.95));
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
      // Soyalar iliq bronza, yorug‘ joylar shampan rangida.
      const warm = target / 255;
      data[i] = target * (1.08 - 0.03 * warm);
      data[i + 1] = target * (0.93 + 0.05 * warm);
      data[i + 2] = target * (0.84 + 0.04 * warm);
    } else {
      const gain = Math.min(2.8, target / Math.max(luma, 1));
      const lift = Math.max(0, target - luma * gain);
      const saturation = 1.12;
      data[i] = (luma + (r - luma) * saturation) * gain + lift * 1.12;
      data[i + 1] = (luma + (g - luma) * saturation) * gain + lift * 0.94;
      data[i + 2] = (luma + (b - luma) * saturation) * gain + lift * 0.86;
    }
  }
  ctx.putImageData(image, 0, 0);
}

/** Chekkalarni yumshatadi: portret ramkada emas, fazoda erib turadi. */
function featherEdges(ctx: Context2D, frame: Frame) {
  const size = Math.min(frame.width, frame.height) * 0.17;
  const { width, height } = ctx.canvas;
  ctx.globalCompositeOperation = "destination-in";
  const fade = (gradient: CanvasGradient, length: number) => {
    const edge = size / length;
    for (const [at, alpha] of [[0, 0], [0.35, 0.2], [0.7, 0.75], [1, 1]]) {
      gradient.addColorStop(edge * at, `rgba(0,0,0,${alpha})`);
      gradient.addColorStop(1 - edge * at, `rgba(0,0,0,${alpha})`);
    }
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  };
  fade(ctx.createLinearGradient(frame.x, 0, frame.x + frame.width, 0), frame.width);
  fade(ctx.createLinearGradient(0, frame.y, 0, frame.y + frame.height), frame.height);
  ctx.globalCompositeOperation = "source-over";
}

const scaled = (frame: Frame, scale: number): Frame => ({
  x: frame.x * scale,
  y: frame.y * scale,
  width: frame.width * scale,
  height: frame.height * scale,
});

/**
 * Harflar ostidagi xira surat: ko‘zga yuzni butun ko‘rishga yordam beradi.
 * U so‘zlar bilan birga ko‘tarilmaydi, shuning uchun alohida qatlam.
 */
export function renderUnderlay(layout: Layout, photo: Photo, tone: Tone, frame: Frame, scale = 1) {
  const { canvas, ctx } = createCanvas(layout.width * scale, layout.height * scale);
  const to = scaled(frame, scale);
  ctx.imageSmoothingQuality = "high";
  ctx.globalAlpha = 0.74;
  ctx.drawImage(photo[tone], to.x, to.y, to.width, to.height);
  ctx.globalAlpha = 1;
  featherEdges(ctx, to);
  return canvas;
}

/**
 * Surat harflar shakli orqali ko‘rinadigan qatlam. Rang so‘z bo‘yicha emas,
 * piksel bo‘yicha olinadi, shuning uchun yuz chiziqlari tiniq qoladi.
 * `scale` ekrandagi joylashuvni PNG uchun kattalashtiradi.
 */
export function renderLayer(layout: Layout, photo: Photo, tone: Tone, frame: Frame, scale = 1) {
  const { canvas, ctx } = createCanvas(layout.width * scale, layout.height * scale);
  const to = scaled(frame, scale);
  ctx.font = `${WORD_WEIGHT} ${layout.fontSize * scale}px ${WORD_FONT}`;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#fff";
  const baseline = layout.lineHeight * 0.8;
  for (const word of layout.words) {
    ctx.fillText(isolate(word.text), word.textX * scale, (word.textY + baseline) * scale);
  }
  ctx.globalCompositeOperation = "source-in";
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(photo[tone], to.x, to.y, to.width, to.height);
  ctx.globalCompositeOperation = "source-over";
  featherEdges(ctx, to);
  return canvas;
}
