export type Context2D = CanvasRenderingContext2D;

export function createCanvas(width: number, height: number, readback = false) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext("2d", { willReadFrequently: readback });
  if (!ctx) throw new Error("Canvas 2D ishlamadi");
  return { canvas, ctx };
}

/** iOS Safari canvas xotirasini darhol qaytarishi uchun o‘lchamni nolga tushiramiz. */
export function releaseCanvas(canvas?: HTMLCanvasElement | null) {
  if (!canvas) return;
  canvas.width = 0;
  canvas.height = 0;
}
