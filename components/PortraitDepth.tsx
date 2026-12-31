"use client";

import { useEffect, type RefObject } from "react";
import { greetings } from "@/config/greetings";

/**
 * Joylar portretning tashqarisida: yozuv portretdan chetga qarab ketadi, yuz va
 * sochga chiqmaydi. [tomon, shu tomondagi chekkadan masofa %, tepa %, o‘lcham %]
 */
const BACK = [
  ["right", 97, 9, 3.4], ["left", 58, -4, 3], ["left", 98, 13, 3.4], ["right", 60, -3, 2.8],
] as const;
const FRONT = [
  ["right", 103, 20, 2.9], ["left", 101, 4, 2.7],
] as const;

/** Portretning orqa va old qatlamlari. Harflar qatlami shu ikkisining orasida turadi. */
export function PortraitDepth({ layer }: { layer: "back" | "front" }) {
  const spots = layer === "back" ? BACK : FRONT;
  const first = layer === "back" ? 3 : 21;
  return (
    <div className="depth" data-layer={layer} aria-hidden="true">
      {spots.map(([side, gap, top, size], i) => (
        <span key={i} dir="auto" style={{ [side]: `${gap}%`, top: `${top}%`, fontSize: `calc(var(--pw) * ${size / 100})`, animationDelay: `${-i * 1.7}s` }}>
          {greetings[(first + i * 11) % greetings.length][1]}
        </span>
      ))}
    </div>
  );
}

/** Sichqoncha yoki barmoq harakatini yumshatib, qatlamlarni turli masofaga suradi. */
export function useDepth(box: RefObject<HTMLDivElement | null>, canvas: RefObject<HTMLCanvasElement | null>, active: boolean) {
  useEffect(() => {
    const el = box.current;
    const picture = canvas.current;
    if (!el || !picture) return;
    const measure = () => {
      el.style.setProperty("--pw", `${picture.clientWidth}px`);
      el.style.setProperty("--ph", `${picture.clientHeight}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(picture);
    return () => observer.disconnect();
  }, [box, canvas]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let frame = 0;
    let last = 0;
    let x = Number(el.style.getPropertyValue("--dx")) || 0;
    let y = Number(el.style.getPropertyValue("--dy")) || 0;
    let toX = 0;
    let toY = 0;

    const step = (now: number) => {
      const ease = 1 - Math.exp(-Math.min(now - last, 50) / 160);
      last = now;
      x += (toX - x) * ease;
      y += (toY - y) * ease;
      const settled = Math.abs(toX - x) + Math.abs(toY - y) < 0.004;
      if (settled) [x, y] = [toX, toY];
      el.style.setProperty("--dx", x.toFixed(4));
      el.style.setProperty("--dy", y.toFixed(4));
      frame = settled ? 0 : requestAnimationFrame(step);
    };
    const wake = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(step);
    };
    const follow = (event: PointerEvent) => {
      toX = Math.max(-1, Math.min(1, (event.clientX / window.innerWidth) * 2 - 1));
      toY = Math.max(-1, Math.min(1, (event.clientY / window.innerHeight) * 2 - 1));
      wake();
    };
    const rest = () => {
      toX = 0;
      toY = 0;
      wake();
    };

    if (!active) {
      rest();
      return () => cancelAnimationFrame(frame);
    }
    const lifted = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") rest();
    };
    window.addEventListener("pointermove", follow, { passive: true });
    window.addEventListener("pointerup", lifted, { passive: true });
    window.addEventListener("pointercancel", lifted, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", follow);
      window.removeEventListener("pointerup", lifted);
      window.removeEventListener("pointercancel", lifted);
    };
  }, [box, active]);
}
