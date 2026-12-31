"use client";

import { useEffect, useRef } from "react";
import { site } from "@/config/durdona";
import { INTRO, introTime } from "@/lib/director";

interface Props {
  calm: boolean;
  onDone: () => void;
}

/** Harakat kamaytirilganda sahna tayyor holda ko‘rinadi va portretga tez o‘tiladi. */
const CALM_END = 4.5;
/** Har bir satr ko‘rinadigan vaqt, soniyalarda. */
const LINES: readonly (readonly [number, number])[] = [
  [0.5, 3.2],
  [3.5, 7.6],
];

/** Yumshoq paydo bo‘lib, yumshoq so‘nish. */
function fade(time: number, from: number, to: number) {
  return Math.max(0, Math.min(1, (time - from) / 0.8, (to - time) / 0.8));
}

/** Kirish filmi ustidagi qisqa satrlar va o‘tkazib yuborish tugmasi. */
export function NewYearIntro({ calm, onDone }: Props) {
  const rootRef = useRef<HTMLElement>(null);
  const skipRef = useRef<HTMLButtonElement>(null);

  useEffect(() => skipRef.current?.focus({ preventScroll: true }), []);

  useEffect(() => {
    const lines = [...(rootRef.current?.querySelectorAll<HTMLElement>("[data-line]") ?? [])];
    let frame = 0;
    const draw = () => {
      const time = introTime();
      if (time >= (calm ? CALM_END : INTRO.end)) {
        onDone();
        return;
      }
      frame = requestAnimationFrame(draw);
      lines.forEach((line, i) => {
        const [from, to] = LINES[i] ?? [0, 0];
        line.style.opacity = String(calm ? (i === 0 ? fade(time, -1, CALM_END) : 0) : fade(time, from, to));
      });
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [calm, onDone]);

  return (
    <section className="intro" ref={rootRef} aria-label={site.pageTitle}>
      <div className="intro-lines">
        {site.intro.lines.map((line) => (
          <p key={line} data-line>
            {line}
          </p>
        ))}
      </div>
      <button type="button" className="intro-skip" ref={skipRef} onClick={onDone}>
        {site.intro.skip}
      </button>
    </section>
  );
}
