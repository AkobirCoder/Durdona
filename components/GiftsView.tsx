"use client";

import { useEffect, useRef } from "react";
import { site } from "@/config/durdona";
import { Icon } from "./Icon";

interface Props {
  onOpen: (gift: number) => void;
  onLetter: () => void;
  onBack: () => void;
}

const { gifts, buttons } = site;

/** Sovg‘alar bo‘limi: qutini sahnada ham, pastdagi tugmalardan ham ochsa bo‘ladi. */
export function GiftsView({ onOpen, onLetter, onBack }: Props) {
  const firstRef = useRef<HTMLButtonElement>(null);

  useEffect(() => firstRef.current?.focus({ preventScroll: true }), []);
  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") onBack();
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onBack]);

  return (
    <section className="gifts" aria-label={buttons.gifts}>
      <p className="gifts-hint">{gifts.hint}</p>
      <div className="gifts-row">
        {gifts.items.map((gift, i) => (
          <button
            type="button"
            className="gift-chip"
            key={gift.name}
            ref={i === 0 ? firstRef : undefined}
            style={{ color: gift.colour }}
            data-gift={i}
            aria-label={`${gift.name} ${gifts.noun}`}
            onClick={() => onOpen(i)}
          >
            <Icon>
              <path d="M4 9h16v4H4ZM5.5 13h13v7.5h-13ZM12 9v11.5M12 9C8 9 6.5 3.5 9.5 3.5 11.5 3.5 12 9 12 9s.5-5.5 2.5-5.5C17.5 3.5 16 9 12 9Z" />
            </Icon>
            <span>{gift.name}</span>
          </button>
        ))}
      </div>
      <div className="gifts-links">
        <button type="button" data-back onClick={onBack}>
          {buttons.back}
        </button>
        <button type="button" data-letter-link onClick={onLetter}>
          {buttons.letter}
        </button>
      </div>
    </section>
  );
}
