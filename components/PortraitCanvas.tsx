"use client";

import { useEffect, useImperativeHandle, useRef, useState, type PointerEvent, type Ref } from "react";
import { site } from "@/config/durdona";
import { accents, phrases } from "@/config/phrases";
import { loadDisplayFont } from "@/lib/displayFont";
import { PortraitEngine } from "@/lib/portrait/engine";
import type { Tone } from "@/lib/portrait/layers";
import { writePortraitRect } from "@/lib/sceneInput";

export interface PortraitHandle {
  exportPng(): Promise<Blob>;
}

interface Props {
  ref: Ref<PortraitHandle>;
  /** Portret sahnada ko‘rinib turibdimi. */
  visible: boolean;
  tone: Tone;
  reducedMotion: boolean;
  light: boolean;
  onReady: (phraseCount: number) => void;
  onTouch: () => void;
}

const phraseTexts = phrases.map(([, text]) => text);

export function PortraitCanvas({ ref, visible, tone, reducedMotion, light, onReady, onTouch }: Props) {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<PortraitEngine | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    const box = boxRef.current;
    const canvas = canvasRef.current;
    if (!box || !canvas) return;

    let alive = true;
    let timer = 0;
    let engine: PortraitEngine | null = null;
    const fit = () => {
      engine?.resize(box.clientWidth, box.clientHeight, window.devicePixelRatio || 1);
      writePortraitRect(canvas.getBoundingClientRect());
    };
    // O‘lcham o‘zgarayotganda emas, o‘zgarib bo‘lgach bir marta qayta teramiz.
    const observer = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = window.setTimeout(fit, 150);
    });

    const begin = async () => {
      const created = new PortraitEngine(canvas, {
        phrases: phraseTexts,
        accents,
        reducedMotion,
        maxPixels: light ? 2_400_000 : 4_000_000,
      });
      engine = created;
      await created.load(site.photo, site.photoCrop);
      if (!alive) return;
      fit();
      observer.observe(box);
      engineRef.current = created;
      setStatus("ready");
      onReady(created.phraseCount);
    };
    begin().catch(() => {
      if (alive) setStatus("error");
    });

    return () => {
      alive = false;
      clearTimeout(timer);
      observer.disconnect();
      engine?.destroy();
      engineRef.current = null;
    };
  }, [reducedMotion, light, onReady]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || status !== "ready") return;
    engine.setTone(tone);
    engine.setPaused(!visible);
    if (visible) engine.reveal();
  }, [visible, tone, status, reducedMotion, light]);

  useImperativeHandle(ref, () => ({
    async exportPng() {
      const engine = engineRef.current;
      if (!engine) throw new Error("Portret hali tayyor emas");
      return engine.exportPng(site.png.caption, await loadDisplayFont());
    },
  }));

  const brush = (event: PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    engineRef.current?.setBrush(event.clientX - rect.left, event.clientY - rect.top);
    onTouch();
  };
  const release = () => engineRef.current?.releaseBrush();

  return (
    <div className="portrait-box" ref={boxRef}>
      <canvas
        ref={canvasRef}
        className="portrait-canvas"
        data-ready={status === "ready"}
        role="img"
        aria-label={site.portrait.alt}
        width={1}
        height={1}
        onPointerDown={brush}
        onPointerMove={brush}
        onPointerUp={(event) => {
          if (event.pointerType !== "mouse") release();
        }}
        onPointerLeave={release}
        onPointerCancel={release}
      />
      {status !== "ready" && (
        <p className="portrait-status" role="status">
          {status === "error" ? site.portrait.photoError : site.portrait.loading}
        </p>
      )}
    </div>
  );
}
