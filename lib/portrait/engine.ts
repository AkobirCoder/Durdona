import { seededRandom } from "../random";
import { createCanvas, releaseCanvas, type Context2D } from "./canvas";
import { supportedPhrases } from "./glyphs";
import {
  loadPhoto,
  releasePhoto,
  renderLayer,
  renderUnderlay,
  type Crop,
  type Focus,
  type Frame,
  type Photo,
  type Tone,
} from "./layers";
import { buildLayout, snapView, viewLayout, type Layout, type View } from "./layout";

/** Xira ostki surat mayda tafsilotsiz, shuning uchun kichik o‘lchamda saqlanadi. */
const UNDERLAY_SCALE = 0.4;
/** Surish paytida chekkadan ko‘rinadigan butun portretning kichik nusxasi. */
const HOME_SCALE = 0.5;
export const MAX_ZOOM = 6;

/** Nur ostidagi eng yaqin so‘z, canvasning CSS piksellarida. */
export interface FocusWord {
  text: string;
  x: number;
  y: number;
  /** Shu joydagi suratning yorqinlashtirilgan rangi. */
  colour: string;
}

interface EngineOptions {
  phrases: readonly string[];
  accents: ReadonlyArray<{ readonly text: string; readonly every: number }>;
  reducedMotion: boolean;
  /** Canvasdagi eng ko‘p piksellar soni. */
  maxPixels: number;
  onFocus?: (word: FocusWord | null) => void;
  /** Nur har siljiganda, CSS piksellarda. */
  onBrush?: (x: number, y: number) => void;
  onZoom?: (zoom: number) => void;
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

  private photo?: Photo;
  private palette?: ImageData;
  private loadCount = 0;
  /** Butun portretning joylashuvi va hozir ekranda ko‘rinayotgan qismi. */
  private full?: Layout;
  private layout?: Layout;
  private view: View = { zoom: 1, x: 0, y: 0 };
  /** Qatlamlar qaysi ko‘rinish uchun chizilgan; surish paytida `view` undan oldinda yuradi. */
  private drawnView: View = this.view;
  private moving = false;
  private commitTimer = 0;
  private home?: Record<Tone, HTMLCanvasElement>;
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

  private mode: Tone = "colour";
  private revealed = false;
  private paused = false;
  private destroyed = false;

  private brush = { x: 0, y: 0, on: false };
  private demoStart = -1;
  private userTouched = false;
  private auto = false;
  private autoTime = 0;
  private userUntil = 0;
  private focus = -1;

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

  get zoom() {
    return this.view.zoom;
  }

  /** Suratni yuklaydi; keyingi `resize` portretni undan qayta yig‘adi. */
  async load(src: string, crop: Crop, focus?: Focus) {
    const turn = ++this.loadCount;
    const photo = await loadPhoto(src, crop, focus);
    if (this.destroyed || turn !== this.loadCount) {
      releasePhoto(photo);
      return false;
    }
    releasePhoto(this.photo);
    this.photo = photo;
    const small = createCanvas(48, Math.max(1, (48 * photo.height) / photo.width), true);
    small.ctx.drawImage(photo.colour, 0, 0, small.canvas.width, small.canvas.height);
    this.palette = small.ctx.getImageData(0, 0, small.canvas.width, small.canvas.height);
    releaseCanvas(small.canvas);
    this.full = undefined;
    this.revealed = false;
    this.demoStart = -1;
    this.setFocus(-1);
    return true;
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
    if (this.full?.width === width && this.full.height === height) return;

    const { canvas } = this.ctx;
    this.pixelRatio = ratio;
    canvas.width = width;
    canvas.height = height;
    canvas.style.width = `${cssWidth}px`;
    canvas.style.height = `${cssHeight}px`;

    const cssLine = Math.min(9.5, Math.max(6, cssWidth / 68));
    const lineHeight = Math.max(6, Math.round(cssLine * ratio));
    this.full = buildLayout(
      this.ctx,
      width,
      height,
      lineHeight,
      this.phrases,
      this.options.accents,
    );

    this.cancelMove();
    this.view = { zoom: 1, x: 0, y: 0 };
    this.buildView();
    this.buildHome();
    this.options.onZoom?.(1);
  }

  private get photoFrame(): Frame {
    const { width, height } = this.full!;
    const { zoom, x, y } = this.view;
    return { x: -x * zoom, y: -y * zoom, width: width * zoom, height: height * zoom };
  }

  /** Ko‘rinayotgan qismni to‘liq tiniqlikda chizadi. */
  private buildView() {
    const { full, photo } = this;
    if (!full || !photo) return;
    this.view = snapView(full, this.view);
    this.drawnView = this.view;
    const layout = viewLayout(full, this.view);
    const frame = this.photoFrame;
    this.layout = layout;
    this.releaseLayers();
    this.layers = {
      mono: renderLayer(layout, photo, "mono", frame),
      colour: renderLayer(layout, photo, "colour", frame),
    };
    this.underlays = {
      mono: renderUnderlay(layout, photo, "mono", frame, UNDERLAY_SCALE),
      colour: renderUnderlay(layout, photo, "colour", frame, UNDERLAY_SCALE),
    };
    this.base = createCanvas(layout.width, layout.height);
    this.resetWords();
  }

  private buildHome() {
    const { full, layers, underlays } = this;
    if (!full || !layers || !underlays) return;
    const compose = (tone: Tone) => {
      const { canvas, ctx } = createCanvas(full.width * HOME_SCALE, full.height * HOME_SCALE);
      ctx.drawImage(underlays[tone], 0, 0, canvas.width, canvas.height);
      ctx.drawImage(layers[tone], 0, 0, canvas.width, canvas.height);
      return canvas;
    };
    releaseCanvas(this.home?.mono);
    releaseCanvas(this.home?.colour);
    this.home = { mono: compose("mono"), colour: compose("colour") };
  }

  /** Berilgan nuqtani joyida ushlab yaqinlashtiradi (CSS piksellar). */
  zoomAt(x: number, y: number, factor: number) {
    const { zoom } = this.view;
    const next = Math.min(MAX_ZOOM, Math.max(1, zoom * factor));
    const px = x * this.pixelRatio;
    const py = y * this.pixelRatio;
    this.moveView({
      zoom: next,
      x: this.view.x + px / zoom - px / next,
      y: this.view.y + py / zoom - py / next,
    });
  }

  panBy(dx: number, dy: number) {
    const { zoom, x, y } = this.view;
    if (zoom === 1) return;
    const step = this.pixelRatio / zoom;
    this.moveView({ zoom, x: x - dx * step, y: y - dy * step });
  }

  resetView() {
    this.moveView({ zoom: 1, x: 0, y: 0 });
  }

  /** Harakat paytida tayyor qatlamlar suriladi, to‘xtagach yangisi tiniq chiziladi. */
  private moveView(view: View) {
    const { full, base, home, ctx, drawnView } = this;
    if (!full || !base || !home || !this.revealed) return;
    const { width, height } = full;
    const clamp = (offset: number, size: number) =>
      Math.min(size - size / view.zoom, Math.max(0, offset));
    this.view = { zoom: view.zoom, x: clamp(view.x, width), y: clamp(view.y, height) };
    this.moving = true;
    this.setFocus(-1);
    this.options.onZoom?.(view.zoom);

    const { zoom, x, y } = this.view;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(home[this.mode], -x * zoom, -y * zoom, width * zoom, height * zoom);
    if (this.appear.every((value) => value === 1)) {
      const scale = zoom / drawnView.zoom;
      const area = [(drawnView.x - x) * zoom, (drawnView.y - y) * zoom, width * scale, height * scale] as const;
      ctx.clearRect(...area);
      ctx.drawImage(base.canvas, ...area);
    }
    clearTimeout(this.commitTimer);
    this.commitTimer = window.setTimeout(() => {
      this.moving = false;
      this.buildView();
      if (this.brush.on || this.auto) this.start();
    }, 180);
  }

  private cancelMove() {
    clearTimeout(this.commitTimer);
    this.moving = false;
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
    this.setFocus(-1);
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
    if (!this.options.reducedMotion && !this.userTouched) this.demoStart = this.clock + 3;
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
    this.userUntil = this.clock + 2;
    this.moveBrush(x * this.pixelRatio, y * this.pixelRatio);
    this.start();
  }

  private moveBrush(x: number, y: number) {
    this.brush = { x, y, on: true };
    if (!this.moving && this.revealed) this.options.onBrush?.(x / this.pixelRatio, y / this.pixelRatio);
  }

  /** "Sehrli ko‘rish": nur portret bo‘ylab o‘zi kezadi, foydalanuvchi tegsa bir oz kutadi. */
  setAuto(auto: boolean) {
    this.auto = auto;
    this.demoStart = -1;
    this.userUntil = 0;
    if (auto) this.start();
    else this.brush.on = false;
  }

  releaseBrush() {
    this.brush.on = false;
  }

  setPaused(paused: boolean) {
    this.paused = paused;
    if (paused) this.stop();
    else if (this.active.length > 0 || this.demoStart >= 0 || this.auto) this.start();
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

    if (this.auto) this.runAuto(dt);
    else this.runDemo();
    if (!this.moving) {
      this.heatUnderBrush();
      this.updateAndDraw(dt);
    }

    if (this.active.length > 0 || this.brush.on || this.demoStart >= 0 || this.auto) {
      this.frame = requestAnimationFrame(this.tick);
    }
  };

  private runAuto(dt: number) {
    const { layout } = this;
    if (!layout || this.moving || this.clock < this.userUntil) return;
    this.autoTime += dt * (this.options.reducedMotion ? 0.35 : 1);
    const t = this.autoTime;
    this.moveBrush(
      layout.width * (0.5 + 0.3 * Math.sin(t * 0.83) + 0.06 * Math.sin(t * 2.1)),
      layout.height * (0.48 - 0.32 * Math.cos(t * 0.47) + 0.05 * Math.sin(t * 1.7)),
    );
  }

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
    this.moveBrush(
      layout.width * (0.5 + 0.3 * Math.sin(t * Math.PI * 3)),
      layout.height * (0.16 + 0.6 * t),
    );
  }

  private heatUnderBrush() {
    const { layout, brush, target } = this;
    for (const i of this.active) target[i] = 0;
    if (!brush.on || !layout || !this.revealed) {
      this.setFocus(-1);
      return;
    }

    const radius = Math.max(44 * this.pixelRatio, layout.width * 0.15);
    const reach = radius * 1.9;
    const first = Math.max(0, Math.floor((brush.y - reach - layout.top) / layout.lineHeight));
    const last = Math.min(
      layout.rowStart.length - 2,
      Math.floor((brush.y + reach - layout.top) / layout.lineHeight),
    );
    let closest = -1;
    let least = Infinity;
    for (let row = first; row <= last; row++) {
      for (let i = layout.rowStart[row]; i < layout.rowStart[row + 1]; i++) {
        const word = layout.words[i];
        // So‘zning cho‘tkaga eng yaqin nuqtasi va markazi o‘rtasidagi masofa.
        const nearest = Math.min(word.x + word.w, Math.max(word.x, brush.x));
        const dx = ((nearest + word.x + word.w / 2) / 2 - brush.x) / radius;
        const dy = (word.textY + layout.lineHeight / 2 - brush.y) / radius;
        const gap = Math.hypot(nearest - brush.x, word.textY + layout.lineHeight / 2 - brush.y);
        if (gap < least) {
          least = gap;
          closest = i;
        }
        const strength = Math.exp(-(dx * dx + dy * dy));
        if (strength > 0.03) {
          target[i] = strength;
          this.wakeWord(i);
        }
      }
    }
    // Yozuv juda tez almashib turmasin: qo‘shni so‘zga aniq o‘tilgandagina yangilanadi.
    this.setFocus(least < layout.lineHeight * 2 ? closest : -1);
  }

  private setFocus(index: number) {
    if (index === this.focus) return;
    this.focus = index;
    const word = this.layout?.words[index];
    if (!word) {
      this.options.onFocus?.(null);
      return;
    }
    const x = word.x + word.w / 2;
    const y = word.y + word.h / 2;
    this.options.onFocus?.({
      text: word.text,
      x: x / this.pixelRatio,
      y: y / this.pixelRatio,
      colour: this.colourAt(x, y),
    });
  }

  private colourAt(x: number, y: number) {
    const { palette } = this;
    if (!palette) return "#ffe2a8";
    const { x: left, y: top, width, height } = this.photoFrame;
    const column = Math.min(palette.width - 1, Math.max(0, Math.floor(((x - left) / width) * palette.width)));
    const row = Math.min(palette.height - 1, Math.max(0, Math.floor(((y - top) / height) * palette.height)));
    const at = (row * palette.width + column) * 4;
    const rgb = Array.from(palette.data.slice(at, at + 3));
    // Qorong‘i joydagi so‘z ham o‘qilishi uchun rang ohangi saqlanib yoritiladi.
    const gain = 235 / Math.max(24, ...rgb);
    const mix = rgb.map((v) => Math.round(Math.min(255, v * gain) * 0.82 + 255 * 0.18));
    return `rgb(${mix.join(" ")})`;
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
        grow = 1 + (i === this.focus ? 0.5 : 0.32) * lift;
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
      right = Math.max(right, word.x + word.cell, word.x + word.w + dx + marginX);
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
      ctx.clearRect(word.x, word.y, word.cell, word.h);
      // Ostki surat joyida qoladi, faqat harflar uchadi; so‘z yetib kelganda u ham yorishadi.
      const settledness = clamp01(this.appear[i] * 2 - 1);
      if (settledness <= 0) continue;
      const { h } = word;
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
    const drawWord = (i: number, k: number) => {
      const alpha = clamp01(this.appear[i] * 1.6);
      if (alpha <= 0) return;
      const word = layout.words[i];
      const { h } = word;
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
    };
    // Eng yaqin so‘z hammasining ustida turadi.
    let onTop = -1;
    this.active.forEach((i, k) => {
      if (i === this.focus) onTop = k;
      else drawWord(i, k);
    });
    if (onTop >= 0) drawWord(this.focus, onTop);
    ctx.globalAlpha = 1;

    // 4. To‘xtagan so‘zlarni tinch qatlamga qaytarish
    if (settled.length > 0) {
      const layer = layers[this.mode];
      for (const i of settled) {
        const word = layout.words[i];
        const { h } = word;
        base.ctx.clearRect(word.x, word.y, word.cell, h);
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
    const { full: layout, photo } = this;
    if (!layout || !photo) throw new Error("Portret hali tayyor emas");
    const frame = { x: 0, y: 0, width: layout.width, height: layout.height };
    const scale = Math.min(
      2800 / Math.max(layout.width, layout.height),
      Math.sqrt(7_000_000 / (layout.width * layout.height)),
    );
    const layer = renderLayer(layout, photo, this.mode, frame, scale);
    const margin = Math.round(layer.width * 0.07);
    const footer = Math.round(layer.width * 0.13);
    const { canvas, ctx } = createCanvas(
      layer.width + margin * 2,
      layer.height + margin + footer,
    );

    ctx.fillStyle = "#060b20";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const underlay = renderUnderlay(layout, photo, this.mode, frame, scale);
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
    this.cancelMove();
    this.releaseLayers();
    releaseCanvas(this.home?.mono);
    releaseCanvas(this.home?.colour);
    releasePhoto(this.photo);
    this.photo = undefined;
  }
}

function drawUnderlay(
  ctx: Context2D,
  underlay: HTMLCanvasElement,
  word: { x: number; y: number; cell: number },
  h: number,
) {
  const s = UNDERLAY_SCALE;
  ctx.drawImage(underlay, word.x * s, word.y * s, word.cell * s, h * s, word.x, word.y, word.cell, h);
}
