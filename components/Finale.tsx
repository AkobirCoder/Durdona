"use client";

import { useEffect, useRef } from "react";
import { site } from "@/config/durdona";

interface Props {
  /** Raqamni yulduzlar yig‘adimi. Aks holda oddiy yozuv ko‘rsatiladi. */
  starsDrawYear: boolean;
  onBack: () => void;
}

export function Finale({ starsDrawYear, onBack }: Props) {
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onBack();
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [onBack]);

  return (
    <section className="finale" data-stars={starsDrawYear}>
      <p className={starsDrawYear ? "finale-year sr-only" : "finale-year"}>{site.year}</p>
      <div className="finale-text">
        <h2 ref={headingRef} tabIndex={-1}>
          {site.finale.title}
        </h2>
        {site.finale.lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
        <button type="button" className="ghost-button" onClick={onBack}>
          {site.buttons.back}
        </button>
      </div>
    </section>
  );
}
