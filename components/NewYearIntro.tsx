"use client";

import { useEffect, useRef } from "react";
import { site } from "@/config/durdona";
import { INTRO, introTime, isHeld, progress } from "@/lib/director";
import { emitSparks } from "@/lib/sparks";

interface Props {
  calm: boolean;
  onDone: () => void;
}

const CALM_END = 4.5;
const phraseText = site.phrase.join(" ");

/** Yumshoq paydo bo‘lib, yumshoq so‘nish. */
function envelope(time: number, from: number, to: number) {
  const fade = 0.8;
  return Math.max(0, Math.min(1, (time - from) / fade, (to - time) / fade));
}

/** Kirish filmining yozuvlari: tabrik, sehrli tayoqcha yozadigan oltin ibora. */
export function NewYearIntro({ calm, onDone }: Props) {
  const rootRef = useRef<HTMLElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);

  useEffect(() => skipRef.current?.focus({ preventScroll: true }), []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const lines = [...root.querySelectorAll<HTMLElement>("[data-line]")];
    const letters = [...root.querySelectorAll<HTMLElement>("[data-letter]")];
    const phrase = root.querySelector<HTMLElement>("[data-phrase]");
    const wand = root.querySelector<HTMLElement>("[data-wand]");
    if (!phrase || !wand) return;

    let frame = 0;
    let done = false;
    let shown = -1;
    const finish = () => {
      if (done) return;
      done = true;
      onDone();
    };

    const draw = () => {
      if (done) return;
      frame = requestAnimationFrame(draw);
      const time = introTime();

      if (calm) {
        lines.forEach((line) => (line.style.opacity = "0"));
        letters.forEach((letter) => (letter.style.opacity = "1"));
        phrase.style.opacity = String(envelope(time, 0, CALM_END));
        if (time >= CALM_END) finish();
        return;
      }

      lines.forEach((line, i) => {
        const [from, to] = INTRO.greeting[i];
        const alpha = envelope(time, from, to);
        line.style.opacity = String(alpha);
        line.style.transform = `translateY(${(1 - Math.min(1, (time - from) / 2)) * 14}px)`;
      });

      const at = progress(INTRO.phrase, time) * letters.length;
      const current = Math.floor(at);
      letters.forEach((letter, i) => {
        const alpha = Math.max(0, Math.min(1, (at - i) / 1.6));
        letter.style.opacity = String(alpha);
        letter.style.transform = `translateY(${(1 - alpha) * 0.22}em) scale(${1 + (1 - alpha) * 0.18})`;
      });
      phrase.style.opacity = String(Math.min(1, Math.max(0, (INTRO.end - time) / 0.8)));
      const glow = progress([INTRO.phrase[1] - 0.6, INTRO.phrase[1] + 0.9], time);
      phrase.style.setProperty("--glow", String(Math.sin(glow * Math.PI) * 0.75 + glow * 0.25));

      const writing = at > 0 && at < letters.length;
      wand.style.opacity = writing ? "1" : "0";
      if (writing && !isHeld()) {
        const rect = letters[current].getBoundingClientRect();
        const part = at - current;
        const x = rect.left + rect.width * part;
        const y = rect.top + rect.height * (0.52 - Math.sin(part * Math.PI) * 0.16);
        wand.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        emitSparks(x, y, { count: 2, speed: 70, spread: 5, size: 18, life: 1.1 });
        if (current !== shown) {
          emitSparks(x, y, { count: 5, speed: 120, spread: 8, size: 14, life: 0.9 });
          shown = current;
        }
      }
      if (time >= INTRO.end) finish();
    };
    frame = requestAnimationFrame(draw);
    return () => {
      done = true;
      cancelAnimationFrame(frame);
    };
  }, [calm, onDone]);

  return (
    <section className="intro" ref={rootRef} aria-label={phraseText}>
      <div className="intro-lines">
        {site.intro.lines.map((line) => (
          <p key={line} data-line>
            {line}
          </p>
        ))}
      </div>
      <h2 className="intro-phrase" data-phrase aria-label={phraseText}>
        {site.phrase.map((line) => (
          <span className="intro-row" key={line} aria-hidden="true">
            {line.split(" ").map((word, w) => (
              <span className="intro-word" key={w}>
                {[...word].map((letter, i) => (
                  <span key={i} data-letter>
                    {letter}
                  </span>
                ))}
              </span>
            ))}
          </span>
        ))}
      </h2>
      <span className="wand" data-wand aria-hidden="true">
        <i />
      </span>
      <button type="button" className="intro-skip" ref={skipRef} onClick={onDone}>
        {site.intro.skip}
      </button>
    </section>
  );
}
