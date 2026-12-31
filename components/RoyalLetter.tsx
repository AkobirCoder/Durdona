"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { site } from "@/config/durdona";
import { closeLetter, openLetter, UNSEAL } from "@/lib/letter";
import { emitSparks } from "@/lib/sparks";

interface Props {
  calm: boolean;
  /** Konvert 3D sahnada zarrachalardan yasalgan: bu yerda faqat bosiladigan joy qoladi. */
  scene: boolean;
  onBack: () => void;
}

/** closed → muhr porlaydi → qopqoq ochiladi → maktub chiqadi va o‘qiladi. */
type Stage = "closed" | "glow" | "opening" | "reading";

const { letter, buttons } = site;
const WORD_STEP = 0.13;
const PARAGRAPH_PAUSE = 0.5;

/** Har bir so‘zning paydo bo‘lish vaqti, soniyalarda. */
function schedule() {
  let time = 0.9;
  return letter.paragraphs.map((paragraph) => {
    const words = paragraph.split(" ").map((word) => ({ word, at: (time += WORD_STEP) }));
    time += PARAGRAPH_PAUSE;
    return words;
  });
}

function burst(element: Element | null, count: number, speed: number) {
  if (!element) return;
  const rect = element.getBoundingClientRect();
  emitSparks(rect.left + rect.width / 2, rect.top + rect.height / 2, {
    count,
    speed,
    spread: rect.width / 3,
    size: 20,
    life: 1.5,
    gravity: 40,
  });
}

export function RoyalLetter({ calm, scene, onBack }: Props) {
  const [stage, setStage] = useState<Stage>("closed");
  const sealRef = useRef<HTMLSpanElement>(null);
  const openRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const paragraphs = useMemo(() => schedule(), []);

  useEffect(() => closeLetter, []);
  useEffect(() => openRef.current?.focus({ preventScroll: true }), []);

  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") onBack();
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onBack]);

  useEffect(() => {
    if (stage === "closed") return;
    if (stage === "reading") {
      sheetRef.current?.focus({ preventScroll: true });
      if (calm) return;
      // So‘zlar yozilayotganda oxirgi paydo bo‘lgan so‘z atrofida uchqunlar uchadi.
      const words = [...(sheetRef.current?.querySelectorAll<HTMLElement>("[data-at]") ?? [])];
      const start = performance.now();
      let next = 0;
      const timer = window.setInterval(() => {
        const time = (performance.now() - start) / 1000;
        while (next < words.length && Number(words[next].dataset.at) <= time) {
          const rect = words[next].getBoundingClientRect();
          emitSparks(rect.right, rect.top + rect.height / 2, { count: 3, speed: 46, spread: 7, size: 13, life: 1 });
          next++;
        }
        if (next >= words.length) clearInterval(timer);
      }, 40);
      return () => clearInterval(timer);
    }
    if (stage === "glow" && !calm) burst(sealRef.current, 46, 190);
    const [glow, opening] = scene
      ? [UNSEAL.flap[0] * 1000, (UNSEAL.sheet - UNSEAL.flap[0]) * 1000]
      : [950, 1500];
    const timer = window.setTimeout(
      () => setStage(stage === "glow" ? "opening" : "reading"),
      calm ? 60 : stage === "glow" ? glow : opening,
    );
    return () => clearTimeout(timer);
  }, [stage, calm, scene]);

  const open = () => {
    if (stage !== "closed") return;
    openLetter();
    setStage("glow");
  };

  return (
    <section className="royal" data-stage={stage} data-scene={scene} aria-label={letter.address}>
      {stage !== "reading" && (
        <div className="envelope-wrap">
          <button
            type="button"
            className="envelope"
            ref={openRef}
            aria-label={`${letter.address}. ${letter.open}`}
            aria-disabled={stage !== "closed"}
            onClick={open}
          >
            <span className="envelope-back" />
            <span className="envelope-paper" />
            <span className="envelope-pocket" />
            <span className="envelope-address">{letter.address}</span>
            <span className="envelope-flap" />
            <span className="seal" ref={sealRef}>
              {letter.seal}
            </span>
          </button>
          <p className="envelope-hint">{letter.hint}</p>
        </div>
      )}
      {stage === "reading" && (
        <article className="sheet" ref={sheetRef} tabIndex={0} aria-label={letter.address}>
          <div className="sheet-body">
            {paragraphs.map((words, p) => (
              <p key={p}>
                <span className="sr-only">{letter.paragraphs[p]}</span>
                <span aria-hidden="true">
                  {words.map(({ word, at }, w) => (
                    <span key={w}>
                      <span className="word" data-at={at} style={{ "--at": `${at}s` } as CSSProperties}>
                        {word}
                      </span>{" "}
                    </span>
                  ))}
                </span>
              </p>
            ))}
            <span className="sheet-seal" aria-hidden="true">
              {letter.seal}
            </span>
          </div>
        </article>
      )}
      <button type="button" className="royal-back" onClick={onBack}>
        {buttons.back}
      </button>
    </section>
  );
}
