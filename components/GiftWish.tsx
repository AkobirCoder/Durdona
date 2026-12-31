"use client";

import { useEffect, useRef, useState } from "react";
import { site } from "@/config/durdona";
import { now } from "@/lib/director";
import { currentWish, readGiftSpot } from "@/lib/gifts";

const MARGIN = 14;

/** Ochilgan sovg‘a ustida suzib turadigan tilak. */
export function GiftWish() {
  const boxRef = useRef<HTMLDivElement>(null);
  const [wish, setWish] = useState(-1);

  useEffect(() => {
    let frame = 0;
    const follow = () => {
      frame = requestAnimationFrame(follow);
      const i = currentWish();
      setWish(i);
      const box = boxRef.current;
      if (!box || i < 0) return;
      const spot = readGiftSpot(i) ?? { x: innerWidth / 2, y: innerHeight * 0.55, radius: 40 };
      const halfWidth = box.offsetWidth / 2 + MARGIN;
      const x = Math.max(halfWidth, Math.min(innerWidth - halfWidth, spot.x));
      const y = Math.max(box.offsetHeight + 80, spot.y - spot.radius * 1.5 + Math.sin(now() * 1.4) * 4);
      box.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -100%)`;
    };
    frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  }, []);

  const gift = site.gifts.items[wish];
  return (
    <div className="wish" ref={boxRef} role="status" data-wish={wish} data-shown={wish >= 0}>
      {gift && <p key={wish}>{gift.wish}</p>}
    </div>
  );
}
