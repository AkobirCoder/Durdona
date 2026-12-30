import { seededRandom } from "../random";
import { createCanvas, releaseCanvas, type Context2D } from "./canvas";
import { supportedPhrases } from "./glyphs";
import {
  loadPhoto,
  measureLevels,
  renderLayer,
  renderUnderlay,
  type Crop,
  type Levels,
  type Tone,
} from "./layers";
import { buildLayout, type Layout } from "./layout";

/** Xira ostki surat mayda tafsilotsiz, shuning uchun kichik o‘lchamda saqlanadi. */
const UNDERLAY_SCALE = 0.4;

interface EngineOptions {
  phrases: readonly string[];
  accents: ReadonlyArray<{ readonly text: string; readonly every: number }>;
  reducedMotion: boolean;
  /** Canvasdagi eng ko‘p piksellar soni. */
  maxPixels: number;
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/**
 * So‘zlardan yig‘ilgan portret.
 *
 * Tinch so‘zlar `base` qatlamiga bir marta chizib qo‘yiladi. Har kadrda faqat
 * harakatdagi so‘zlar (cho‘tka ostidagi yoki rangi o‘zgarayotgan) va ular
 * turgan soha yangilanadi. Harakat tugasa, chizish sikli ham to‘xtaydi.
 */
export class PortraitEngine {
  private readonly ctx: Context2D;
  private readonly options: EngineOptions;
  private readonly phrases: string[];

  private photo?: HTMLCanvasElement;
  private levels: Levels = { low: 0, high: 1 };
  private layout?: Layout;
  private layers?: Record<Tone, HTMLCanvasElement>;
  private underlays?: Record<Tone, HTMLCanvasElement>;
  private base?: { canvas: HTMLCanvasElement; ctx: Context2D };
  private pixelRatio = 1;

  // So‘zlar holati
  private heat = new Float32Array(0);
  private target = new Float32Array(0);
  private tone = new Float32Array(0);
  private appear = new Float32Array(0);
  private startAt = new Float32Array(0);
  private seed = new Float32Array(0);
  private isActive = new Uint8Array(0);
  private active: number[] = [];

  private mode: Tone = "mono";
  private revealed = false;
  private paused = false;
  private destroyed = false;

  private brush = { x: 0, y: 0, on: false };
  private demoStart = -1;
  private userTouched = false;

  private frame = 0;
  private lastTime = 0;
  private clock = 0;
  private dirty: [number, number, number, number] | null = null;

  constructor(canvas: HTMLCanvasElement, options: EngineOptions) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D ishlamadi");
    this.ctx = ctx;
    this.options = options;
    this.phrases = supportedPhrases(options.phrases);
  }

  get phraseCount() {
    return this.phrases.length;
  }

  async load(src: string, crop: Crop) {
    const photo = await loadPhoto(src, crop);
    if (this.destroyed) {
      releaseCanvas(photo);
      return;
    }
    this.photo = photo;
    this.levels = measureLevels(photo);
  }

  /** Portretni berilgan joyga sig‘diradi va so‘zlarni yangi o‘lchamga qayta teradi. */
  resize(boxWidth: number, boxHeight: number, devicePixelRatio: number) {
    const { photo } = this;
    if (!photo || this.destroyed || boxWidth < 40 || boxHeight < 40) return;
    const fit = Math.min(boxWidth / photo.width, boxHeight / photo.height);
    const cssWidth = Math.floor(photo.width * fit);
    const cssHeight = Math.floor(photo.height * fit);
    const limit = Math.sqrt(this.options.maxPixels / (cssWidth * cssHeight));
    // Oddiy ekranda ham mayda harflar tiniq chiqishi uchun kamida 2x chizamiz.
    const ratio = Math.min(Math.max(2, Math.min(devicePixelRatio, 2.5)), limit);
    const width = Math.round(cssWidth * ratio);
    const height = Math.round(cssHeight * ratio);
    if (this.layout?.width === width && this.layout.height === height) return;

    const { canvas } = this.ctx;
    this.pixelRatio = ratio;
    canvas.width = width;
    canvas.height = height;
    canvas.style.width = `${cssWidth}px`;
    canvas.style.height = `${cssHeight}px`;

    const cssLine = Math.min(9.5, Math.max(6, cssWidth / 68));
    const lineHeight = Math.max(6, Math.round(cssLine * ratio));
    this.layout = buildLayout(
      this.ctx,
      width,
      height,
      lineHeight,
      this.phrases,
      this.options.accents,
    );

    this.releaseLayers();
    this.layers = {
      mono: renderLayer(this.layout, photo, this.levels, "mono"),
      colour: renderLayer(this.layout, photo, this.levels, "colour"),
    };
    this.underlays = {
      mono: renderUnderlay(this.layout, photo, this.levels, "mono", UNDERLAY_SCALE),
      colour: renderUnderlay(this.layout, photo, this.levels, "colour", UNDERLAY_SCALE),
    };
    this.base = createCanvas(width, height);
    this.resetWords();
  }

  private resetWords() {
    const { layout, layers, underlays, base } = this;
    if (!layout || !layers || !underlays || !base) return;
    const count = layout.words.length;
    const random = seededRandom(143);
    this.heat = new Float32Array(count);
    this.target = new Float32Array(count);
    this.tone = new Float32Array(count).fill(this.mode === "colour" ? 1 : 0);
    this.appear = new Float32Array(count).fill(this.revealed ? 1 : 0);
    this.startAt = new Float32Array(count);
    this.seed = Float32Array.from({ length: count }, () => random() * Math.PI * 2);
    this.isActive = new Uint8Array(count);
    this.active = [];
    this.dirty = null;
    this.ctx.clearRect(0, 0, layout.width, layout.height);
    if (this.revealed) {
      base.ctx.drawImage(underlays[this.mode], 0, 0, layout.width, layout.height);
      base.ctx.drawImage(layers[this.mode], 0, 0);
      this.ctx.drawImage(base.canvas, 0, 0);
    }
  }

  /** So‘zlar har tomondan uchib kelib yuzni yig‘adi. */
  reveal() {
    if (this.revealed || !this.layout) return;
    this.revealed = true;
    this.scheduleWave(this.options.reducedMotion ? 0 : 1.5);
    this.wakeAll();
    if (!this.options.reducedMotion) this.demoStart = this.clock + 3;
  }

  /** Butun portretni markazdan chetga to‘lqin bo‘lib ranglaydi yoki oq-qoraga qaytaradi. */
  setTone(mode: Tone) {
    if (mode === this.mode) return;
    this.mode = mode;
    this.demoStart = -1;
    if (!this.revealed) {
      this.tone.fill(mode === "colour" ? 1 : 0);
      return;
    }
    this.scheduleWave(this.options.reducedMotion ? 0 : 1.7);
    this.wakeAll();
  }

  private scheduleWave(duration: number) {
    const { layout } = this;
    if (!layout) return;
    const cx = layout.width / 2;
    const cy = layout.height * 0.42;
    const reach = Math.hypot(cx, layout.height - cy);
    layout.words.forEach((word, i) => {
      const distance = Math.hypot(word.x + word.w / 2 - cx, word.y - cy) / reach;
      const jitter = this.seed[i] / (Math.PI * 2);
      this.startAt[i] = this.clock + duration * (distance * 0.8 + jitter * 0.2);
    });
  }

  private wakeAll() {
    for (let i = 0; i < this.isActive.length; i++) this.wakeWord(i);
    this.start();
  }

  private wakeWord(i: number) {
    if (this.isActive[i]) return;
    this.isActive[i] = 1;
    this.active.push(i);
  }

  /** Cho‘tka o‘rni, canvasning CSS piksellarida. */
  setBrush(x: number, y: number) {
    this.userTouched = true;
    this.brush = { x: x * this.pixelRatio, y: y * this.pixelRatio, on: true };
    this.start();
  }

  releaseBrush() {
    this.brush.on = false;
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    if (paused) this.stop();
    else if (this.active.length > 0 || this.demoStart >= 0) this.start();
  }

  private start() {
    if (this.frame || this.paused || this.destroyed) return;
    this.lastTime = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  private stop() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  private tick = (now: number) => {
    this.frame = 0;
    const dt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.clock += dt;

    this.runDemo();
    this.heatUnderBrush();
    this.updateAndDraw(dt);

    if (this.active.length > 0 || this.brush.on || this.demoStart >= 0) {
      this.frame = requestAnimationFrame(this.tick);
    }
  };

  /** Yig‘ilgach cho‘tka bir marta o‘zi yurib, nima qilish mumkinligini ko‘rsatadi. */
  private runDemo() {
    const { layout } = this;
    if (this.demoStart < 0 || !layout) return;
    if (this.userTouched) {
      this.demoStart = -1;
      return;
    }
    const t = (this.clock - this.demoStart) / 3.4;
    if (t < 0) return;
    if (t >= 1) {
      this.demoStart = -1;
      this.brush.on = false;
      return;
    }
    this.brush = {
      x: layout.width * (0.5 + 0.3 * Math.sin(t * Math.PI * 3)),
      y: layout.height * (0.16 + 0.6 * t),
      on: true,
    };
  }

  private heatUnderBrush() {
    const { layout, brush, target } = this;
    for (const i of this.active) target[i] = 0;
    if (!brush.on || !layout || !this.revealed) return;

    const radius = Math.max(44 * this.pixelRatio, layout.width * 0.15);
    const reach = radius * 1.9;
    const first = Math.max(0, Math.floor((brush.y - reach) / layout.lineHeight));
    const last = Math.min(
      layout.rowStart.length - 2,
      Math.floor((brush.y + reach) / layout.lineHeight),
    );
    for (let row = first; row <= last; row++) {
      for (let i = layout.rowStart[row]; i < layout.rowStart[row + 1]; i++) {
        const word = layout.words[i];
        // So‘zning cho‘tkaga eng yaqin nuqtasi va markazi o‘rtasidagi masofa.
        const nearest = Math.min(word.x + word.w, Math.max(word.x, brush.x));
        const dx = ((nearest + word.x + word.w / 2) / 2 - brush.x) / radius;
        const dy = (word.y + layout.lineHeight / 2 - brush.y) / radius;
        const strength = Math.exp(-(dx * dx + dy * dy));
        if (strength > 0.03) {
          target[i] = strength;
          this.wakeWord(i);
        }
      }
    }
  }

  private updateAndDraw(dt: number) {
    const { ctx, layout, layers, underlays, base } = this;
    if (!layout || !layers || !underlays || !base) return;
    const { lineHeight, width, height } = layout;
    const calm = this.options.reducedMotion;
    const unit = this.pixelRatio;
    const wantedTone = this.mode === "colour" ? 1 : 0;

    // 1. Holatlarni yangilash
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    const moves: number[] = [];
    const settled: number[] = [];

    for (const i of this.active) {
      const word = layout.words[i];
      const goal = this.target[i];
      const speed = goal > this.heat[i] ? 11 : 1.7;
      this.heat[i] += (goal - this.heat[i]) * (1 - Math.exp(-dt * speed));

      const started = this.clock >= this.startAt[i];
      if (started && this.appear[i] < 1) {
        this.appear[i] = Math.min(1, this.appear[i] + dt / (calm ? 0.5 : 1.25));
      }
      const toneGap = wantedTone - this.tone[i];
      if (started && toneGap !== 0) {
        const step = dt / 0.75;
        this.tone[i] = Math.abs(toneGap) <= step ? wantedTone : this.tone[i] + Math.sign(toneGap) * step;
      }

      let dx = 0;
      let dy = 0;
      let grow = 1;
      if (!calm) {
        const pulse = Math.sin(Math.PI * this.tone[i]) * 0.7;
        const lift = Math.max(this.heat[i], pulse);
        const phase = this.clock * 2.1 + this.seed[i];
        dx = Math.cos(phase * 0.8) * 1.6 * unit * lift;
        dy = (-4.5 + Math.sin(phase) * 2.2) * unit * lift;
        grow = 1 + 0.16 * lift;
        if (this.appear[i] < 1) {
          const away = 1 - easeOut(this.appear[i]);
          dx += Math.cos(this.seed[i]) * width * 0.45 * away;
          dy += Math.sin(this.seed[i]) * height * 0.35 * away;
          grow += away * 1.4;
        }
      }
      moves.push(dx, dy, grow);

      const marginX = (word.w * (grow - 1)) / 2 + 2;
      const marginY = (lineHeight * (grow - 1)) / 2 + 2;
      left = Math.min(left, word.x, word.x + dx - marginX);
      top = Math.min(top, word.y, word.y + dy - marginY);
      right = Math.max(right, word.x + word.w, word.x + word.w + dx + marginX);
      bottom = Math.max(bottom, word.y + lineHeight, word.y + lineHeight + dy + marginY);

      if (this.appear[i] === 1 && this.tone[i] === wantedTone && goal === 0 && this.heat[i] < 0.004) {
        settled.push(i);
      }
    }

    // 2. Tinch qatlamni faqat o‘zgargan sohada tiklash
    const current: [number, number, number, number] | null =
      left < right
        ? [
            Math.max(0, Math.floor(left)),
            Math.max(0, Math.floor(top)),
            Math.min(width, Math.ceil(right)),
            Math.min(height, Math.ceil(bottom)),
          ]
        : null;
    for (const area of [this.dirty, current]) {
      if (!area) continue;
      const w = area[2] - area[0];
      const h = area[3] - area[1];
      if (w <= 0 || h <= 0) continue;
      ctx.clearRect(area[0], area[1], w, h);
      ctx.drawImage(base.canvas, area[0], area[1], w, h, area[0], area[1], w, h);
    }
    this.dirty = current;

    // 3. Harakatdagi so‘zlarni o‘z joyidan ko‘tarib chizish
    for (const i of this.active) {
      const word = layout.words[i];
      ctx.clearRect(word.x, word.y, word.w, lineHeight);
      // Ostki surat joyida qoladi, faqat harflar uchadi; so‘z yetib kelganda u ham yorishadi.
      const settledness = clamp01(this.appear[i] * 2 - 1);
      if (settledness <= 0) continue;
      const h = Math.min(lineHeight, height - word.y);
      const colour = clamp01(Math.max(this.tone[i], this.heat[i] * 1.5));
      if (colour < 1) {
        ctx.globalAlpha = settledness * (1 - colour);
        drawUnderlay(ctx, underlays.mono, word, h);
      }
      if (colour > 0) {
        ctx.globalAlpha = settledness * colour;
        drawUnderlay(ctx, underlays.colour, word, h);
      }
    }
    this.active.forEach((i, k) => {
      const alpha = clamp01(this.appear[i] * 1.6);
      if (alpha <= 0) return;
      const word = layout.words[i];
      const h = Math.min(lineHeight, height - word.y);
      const grow = moves[k * 3 + 2];
      const dw = word.w * grow;
      const dh = h * grow;
      const px = word.x + moves[k * 3] - (dw - word.w) / 2;
      const py = word.y + moves[k * 3 + 1] - (dh - h) / 2;
      const colour = clamp01(Math.max(this.tone[i], this.heat[i] * 1.5));
      if (colour < 1) {
        ctx.globalAlpha = alpha;
        ctx.drawImage(layers.mono, word.x, word.y, word.w, h, px, py, dw, dh);
      }
      if (colour > 0) {
        ctx.globalAlpha = alpha * colour;
        ctx.drawImage(layers.colour, word.x, word.y, word.w, h, px, py, dw, dh);
      }
    });
    ctx.globalAlpha = 1;

    // 4. To‘xtagan so‘zlarni tinch qatlamga qaytarish
    if (settled.length > 0) {
      const layer = layers[this.mode];
      for (const i of settled) {
        const word = layout.words[i];
        const h = Math.min(lineHeight, height - word.y);
        base.ctx.clearRect(word.x, word.y, word.w, h);
        drawUnderlay(base.ctx, underlays[this.mode], word, h);
        base.ctx.drawImage(layer, word.x, word.y, word.w, h, word.x, word.y, word.w, h);
        this.heat[i] = 0;
        this.isActive[i] = 0;
      }
      this.active = this.active.filter((i) => this.isActive[i]);
    }
  }

  /** Portretning yuqori sifatli PNG nusxasi, pastida kichik yozuv bilan. */
  async exportPng(caption: string, captionFont: string): Promise<Blob> {
    const { layout, photo } = this;
    if (!layout || !photo) throw new Error("Portret hali tayyor emas");
    const scale = Math.min(
      2800 / Math.max(layout.width, layout.height),
      Math.sqrt(7_000_000 / (layout.width * layout.height)),
    );
    const layer = renderLayer(layout, photo, this.levels, this.mode, scale);
    const margin = Math.round(layer.width * 0.07);
    const footer = Math.round(layer.width * 0.13);
    const { canvas, ctx } = createCanvas(
      layer.width + margin * 2,
      layer.height + margin + footer,
    );

    ctx.fillStyle = "#090412";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const underlay = renderUnderlay(layout, photo, this.levels, this.mode, scale);
    ctx.drawImage(underlay, margin, margin);
    releaseCanvas(underlay);
    ctx.drawImage(layer, margin, margin);
    releaseCanvas(layer);

    ctx.font = `italic 500 ${Math.round(canvas.width * 0.036)}px ${captionFont}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#ecd3a4";
    ctx.fillText(caption, canvas.width / 2, canvas.height - footer * 0.5);

    try {
      return await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error("PNG yaratilmadi"))),
          "image/png",
        ),
      );
    } finally {
      releaseCanvas(canvas);
    }
  }

  private releaseLayers() {
    releaseCanvas(this.layers?.mono);
    releaseCanvas(this.layers?.colour);
    releaseCanvas(this.underlays?.mono);
    releaseCanvas(this.underlays?.colour);
    this.underlays = undefined;
    releaseCanvas(this.base?.canvas);
    this.layers = undefined;
    this.base = undefined;
  }

  destroy() {
    this.destroyed = true;
    this.stop();
    this.releaseLayers();
    releaseCanvas(this.photo);
    this.photo = undefined;
  }
}

function drawUnderlay(
  ctx: Context2D,
  underlay: HTMLCanvasElement,
  word: { x: number; y: number; w: number },
  h: number,
) {
  const s = UNDERLAY_SCALE;
  ctx.drawImage(underlay, word.x * s, word.y * s, word.w * s, h * s, word.x, word.y, word.w, h);
}
