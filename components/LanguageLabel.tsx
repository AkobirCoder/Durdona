"use client";

import { useLayoutEffect, useRef } from "react";
import { site } from "@/config/durdona";
import { languagesByText } from "@/config/greetings";

interface Props {
  text: string;
  /** Yoritilgan so‘zning portretdagi o‘rni, px. */
  x: number;
  y: number;
  /** So‘z turgan joydagi suratning asl rangi. */
  colour: string;
  touch: boolean;
}

const EDGE = 8;

/** Yoritilgan tilak: o‘qiladigan kattalikda, yonida tilining nomi bilan. */
export function LanguageLabel({ text, x, y, colour, touch }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const label = ref.current;
    const box = label?.parentElement;
    if (!label || !box) return;
    const canvas = box.querySelector("canvas");
    const centre = (canvas?.offsetLeft ?? 0) + x;
    const line = (canvas?.offsetTop ?? 0) + y;
    const width = label.offsetWidth;
    const height = label.offsetHeight;
    // Barmoq so‘zni to‘sib qo‘ymasligi uchun telefonda yorliq balandroq turadi.
    const gap = touch ? 58 : 26;
    const left = Math.min(box.clientWidth - width - EDGE, Math.max(EDGE, centre - width / 2));
    const above = line - gap - height;
    const top = above >= EDGE ? above : Math.min(box.clientHeight - height - EDGE, line + gap);
    label.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
  }, [text, x, y, touch]);

  const language = languagesByText.get(text);
  return (
    <div className="language-label" ref={ref} aria-hidden="true">
      <strong dir="auto" style={{ color: colour }}>
        {text}
      </strong>
      {language && (
        <span>
          {language} {site.portrait.languageSuffix}
        </span>
      )}
    </div>
  );
}
