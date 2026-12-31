"use client";

import { useEffect, useRef } from "react";
import { site } from "@/config/durdona";
import { isHeld, now } from "@/lib/director";
import { emitSparks } from "@/lib/sparks";

interface Props {
  /** Portret ochilganda yozish boshlanadi. */
  visible: boolean;
  /** Film har safar boshidan ko‘rilganda ortadi: ibora qaytadan yoziladi. */
  run: number;
  calm: boolean;
}

const DELAY = 1.3;
const DURATION = 3.6;
const phraseText = site.phrase.join(" ");

/** Oltin ibora: sehrli tayoqcha uni harfma-harf, orqasidan uchqun qoldirib yozadi. */
export function Title({ visible, run, calm }: Props) {
  const rootRef = useRef<HTMLHeadingElement>(null);
  const wandRef = useRef<HTMLSpanElement>(null);
  const writtenRun = useRef(-1);

  useEffect(() => {
    const root = rootRef.current;
    const wand = wandRef.current;
    if (!root || !wand || !visible || writtenRun.current === run) return;
    const letters = [...root.querySelectorAll<HTMLElement>("[data-letter]")];
    const paint = (at: number) =>
      letters.forEach((letter, i) => {
        const alpha = Math.max(0, Math.min(1, (at - i) / 1.6));
        letter.style.opacity = String(alpha);
        letter.style.transform = `translateY(${(1 - alpha) * 0.22}em) scale(${1 + (1 - alpha) * 0.18})`;
      });
    const settle = () => {
      paint(letters.length + 2);
      wand.style.opacity = "0";
      root.style.setProperty("--glow", "0.25");
      writtenRun.current = run;
    };
    if (calm) {
      settle();
      return;
    }

    let frame = 0;
    let shown = -1;
    const start = now() + DELAY;
    paint(0);
    root.style.setProperty("--glow", "0");
    const draw = () => {
      const time = now() - start;
      const at = Math.max(0, time / DURATION) * letters.length;
      if (time > DURATION + 1.6) {
        settle();
        return;
      }
      frame = requestAnimationFrame(draw);
      if (isHeld()) return;
      paint(at);
      const glow = Math.max(0, Math.min(1, (time - DURATION + 0.4) / 2));
      root.style.setProperty("--glow", String(Math.sin(glow * Math.PI) * 0.75 + glow * 0.25));

      const writing = at > 0 && at < letters.length;
      wand.style.opacity = writing ? "1" : "0";
      if (!writing) return;
      const current = Math.floor(at);
      const part = at - current;
      const rect = letters[current].getBoundingClientRect();
      const x = rect.left + rect.width * part;
      const y = rect.top + rect.height * (0.52 - Math.sin(part * Math.PI) * 0.16);
      wand.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      emitSparks(x, y, { count: 2, speed: 60, spread: 4, size: 15, life: 1.1 });
      if (current !== shown) {
        emitSparks(x, y, { count: 5, speed: 110, spread: 7, size: 12, life: 0.9 });
        shown = current;
      }
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      // Yozish yarmida boshqa bo‘limga o‘tilsa, ibora to‘liq holda qoladi.
      settle();
    };
  }, [visible, run, calm]);

  return (
    <>
      <h1 className="phrase" ref={rootRef} aria-label={phraseText} data-phrase>
        {site.phrase.map((line) => (
          <span className="phrase-row" key={line} aria-hidden="true">
            {line.split(" ").map((word, w) => (
              <span className="phrase-word" key={w}>
                {[...word].map((letter, i) => (
                  <span key={i} data-letter>
                    {letter}
                  </span>
                ))}
              </span>
            ))}
          </span>
        ))}
      </h1>
      <span className="wand" ref={wandRef} aria-hidden="true">
        <i />
      </span>
    </>
  );
}
