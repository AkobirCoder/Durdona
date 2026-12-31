/** Sahifa ustidagi oltin uchqunlar: sehrli tayoqcha, portret va maktub shulardan foydalanadi. */

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  sprite: number;
  spin: number;
}

export interface SparkOptions {
  count?: number;
  /** Boshlang‘ich tezlik, px/s. */
  speed?: number;
  /** Boshlang‘ich nuqtalar yoyilishi, px. */
  spread?: number;
  size?: number;
  life?: number;
  /** Pastga tortish, px/s². */
  gravity?: number;
}

const LIMIT = 420;
const COLOURS = ["255,214,120", "255,240,205", "255,186,84", "214,228,255"];

let surface: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; ratio: number } | null = null;
let sprites: HTMLCanvasElement[] = [];
let sparks: Spark[] = [];
let frame = 0;
let last = 0;
let pull = 60;

/** To‘rt qirrali yulduzcha rasmi: har kadrda gradient chizishdan ancha arzon. */
function drawSprite(colour: string) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  ctx.translate(32, 32);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 32);
  glow.addColorStop(0, `rgba(${colour},.75)`);
  glow.addColorStop(0.3, `rgba(${colour},.18)`);
  glow.addColorStop(1, `rgba(${colour},0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(-32, -32, 64, 64);
  ctx.fillStyle = "rgba(255,252,240,.95)";
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const radius = i % 2 ? 3.4 : 25;
    ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  ctx.fill();
  return canvas;
}

export function attachSparks(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  if (sprites.length === 0) sprites = COLOURS.map(drawSprite);
  const fit = () => {
    const ratio = Math.min(1.5, window.devicePixelRatio || 1);
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    surface = { canvas, ctx, ratio };
  };
  fit();
  window.addEventListener("resize", fit);
  return () => {
    window.removeEventListener("resize", fit);
    cancelAnimationFrame(frame);
    frame = 0;
    sparks = [];
    surface = null;
  };
}

/** Ekrandagi (x, y) nuqtadan uchqun sochadi. */
export function emitSparks(x: number, y: number, options: SparkOptions = {}) {
  if (!surface) return;
  const { count = 3, speed = 60, spread = 6, size = 16, life = 0.9, gravity = 60 } = options;
  pull = gravity;
  for (let i = 0; i < count && sparks.length < LIMIT; i++) {
    const angle = Math.random() * Math.PI * 2;
    const push = speed * (0.25 + Math.random() * 0.75);
    sparks.push({
      x: x + (Math.random() - 0.5) * spread * 2,
      y: y + (Math.random() - 0.5) * spread * 2,
      vx: Math.cos(angle) * push,
      vy: Math.sin(angle) * push - speed * 0.25,
      age: 0,
      life: life * (0.5 + Math.random() * 0.7),
      size: size * (0.4 + Math.random() * 0.9),
      sprite: Math.floor(Math.random() * sprites.length),
      spin: Math.random() * Math.PI,
    });
  }
  if (!frame) {
    last = performance.now();
    frame = requestAnimationFrame(draw);
  }
}

function draw(time: number) {
  if (!surface) return;
  const { canvas, ctx, ratio } = surface;
  const dt = Math.min(0.05, (time - last) / 1000);
  last = time;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = "lighter";
  sparks = sparks.filter((spark) => (spark.age += dt) < spark.life);
  for (const spark of sparks) {
    spark.vy += pull * dt;
    spark.vx *= 1 - 1.6 * dt;
    spark.x += spark.vx * dt;
    spark.y += spark.vy * dt;
    const t = spark.age / spark.life;
    const twinkle = 0.7 + 0.3 * Math.sin(spark.age * 26 + spark.spin * 9);
    const size = spark.size * (1 - t * 0.6);
    const angle = spark.spin * 0.25;
    const cos = Math.cos(angle) * ratio;
    const sin = Math.sin(angle) * ratio;
    ctx.globalAlpha = Math.min(1, spark.age * 14) * (1 - t) * twinkle;
    ctx.setTransform(cos, sin, -sin, cos, spark.x * ratio, spark.y * ratio);
    ctx.drawImage(sprites[spark.sprite], -size / 2, -size / 2, size, size);
  }
  // Uchqun qolmasa, sikl to‘xtaydi: bo‘sh turganda hech narsa hisoblanmaydi.
  frame = sparks.length > 0 ? requestAnimationFrame(draw) : 0;
}
