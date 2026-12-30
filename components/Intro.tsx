"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { site } from "@/config/durdona";

const { lines, lineDurations, skip } = site.intro;

export function Intro({ onDone }: { onDone: () => void }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (index + 1 < lines.length) setIndex(index + 1);
      else onDone();
    }, lineDurations[index]);
    return () => clearTimeout(timer);
  }, [index, onDone]);

  return (
    <div className="intro">
      <div aria-live="polite">
        <p
          key={index}
          className="intro-line"
          data-first={index === 0}
          style={{ "--time": `${lineDurations[index]}ms` } as CSSProperties}
        >
          {lines[index].split(" ").map((word, i) => (
            <span key={i} style={{ "--i": i } as CSSProperties}>
              {word}{" "}
            </span>
          ))}
        </p>
      </div>
      <button type="button" className="ghost-button intro-skip" onClick={onDone}>
        {skip}
      </button>
    </div>
  );
}
