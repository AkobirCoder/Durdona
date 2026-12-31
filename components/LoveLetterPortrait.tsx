"use client";

import { useEffect, useImperativeHandle, useRef, useState, type PointerEvent, type Ref } from "react";
import { site } from "@/config/durdona";
import { greetings } from "@/config/greetings";
import { loadDisplayFont } from "@/lib/displayFont";
import { MAX_ZOOM, PortraitEngine, type FocusWord } from "@/lib/portrait/engine";
import type { Tone } from "@/lib/portrait/layers";
import { writePortraitRect } from "@/lib/sceneInput";
import { emitSparks } from "@/lib/sparks";
import { LanguageLabel } from "./LanguageLabel";
import { PortraitDepth, useDepth } from "./PortraitDepth";

export interface PortraitHandle {
  exportPng(): Promise<Blob>;
  /** Tanlangan suratdan portret teradi. Surat brauzerdan tashqariga chiqmaydi. */
  usePhoto(file: File): Promise<void>;
  restorePhoto(): Promise<void>;
}

interface Props {
  ref: Ref<PortraitHandle>;
  /** Portret sahnada ko‘rinib turibdimi. */
  visible: boolean;
  tone: Tone;
  /** «Sehrli ko‘rish»: nur portret ustida o‘zi yuradi. */
  magic: boolean;
  paused: boolean;
  reducedMotion: boolean;
  light: boolean;
  touch: boolean;
  onReady: (phraseCount: number) => void;
  onTouch: () => void;
}

const phraseTexts = greetings.map(([, text]) => text);
const accents = [{ text: site.phrase.join(" "), every: 9 }];
const WHOLE = { x: 0, y: 0, width: 1, height: 1 };
const STEP = 1.6;

interface Finger {
  x: number;
  y: number;
}

export function LoveLetterPortrait(props: Props) {
  const { ref, visible, tone, magic, paused, reducedMotion, light, touch, onReady, onTouch } = props;
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<PortraitEngine | null>(null);
  const fingers = useRef(new Map<number, Finger>());
  const tap = useRef({ time: 0, x: 0, y: 0, moved: 0 });
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [focus, setFocus] = useState<FocusWord | null>(null);
  const [zoom, setZoom] = useState(1);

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
    const wheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const lines = event.deltaMode === 1 ? 32 : 1;
      const delta = Math.max(-160, Math.min(160, event.deltaY * lines));
      engine?.zoomAt(event.clientX - rect.left, event.clientY - rect.top, Math.exp(-delta * 0.0024));
    };

    const begin = async () => {
      const created = new PortraitEngine(canvas, {
        phrases: phraseTexts,
        accents,
        reducedMotion,
        maxPixels: light ? 2_400_000 : 4_000_000,
        onFocus: setFocus,
        onZoom: setZoom,
        onBrush: (x, y) => {
          if (reducedMotion) return;
          const rect = canvas.getBoundingClientRect();
          emitSparks(rect.left + x, rect.top + y, { count: light ? 1 : 2, spread: 14, speed: 46, size: 13 });
        },
      });
      engine = created;
      await created.load(site.photo, site.photoCrop, site.photoFocus);
      if (!alive) return;
      fit();
      observer.observe(box);
      canvas.addEventListener("wheel", wheel, { passive: false });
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
      canvas.removeEventListener("wheel", wheel);
      engine?.destroy();
      engineRef.current = null;
    };
  }, [reducedMotion, light, onReady]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || status !== "ready") return;
    engine.setTone(tone);
    engine.setAuto(magic && !paused);
    engine.setPaused(!visible);
    if (visible) engine.reveal();
  }, [visible, tone, magic, paused, status, reducedMotion, light]);

  useImperativeHandle(ref, () => {
    const swap = async (load: (engine: PortraitEngine) => Promise<boolean>) => {
      const engine = engineRef.current;
      const box = boxRef.current;
      if (!engine || !box) throw new Error("Portret hali tayyor emas");
      if (!(await load(engine))) return;
      engine.resize(box.clientWidth, box.clientHeight, window.devicePixelRatio || 1);
      if (canvasRef.current) writePortraitRect(canvasRef.current.getBoundingClientRect());
      engine.reveal();
    };
    return {
      async exportPng() {
        const engine = engineRef.current;
        if (!engine) throw new Error("Portret hali tayyor emas");
        return engine.exportPng(site.png.caption, await loadDisplayFont());
      },
      async usePhoto(file) {
        const url = URL.createObjectURL(file);
        try {
          await swap((engine) => engine.load(url, WHOLE));
        } finally {
          URL.revokeObjectURL(url);
        }
      },
      restorePhoto: () => swap((engine) => engine.load(site.photo, site.photoCrop, site.photoFocus)),
    };
  }, []);

  const place = (event: PointerEvent<HTMLCanvasElement>): Finger => {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  const press = (event: PointerEvent<HTMLCanvasElement>) => {
    const point = place(event);
    event.currentTarget.setPointerCapture(event.pointerId);
    fingers.current.set(event.pointerId, point);
    tap.current.moved = fingers.current.size > 1 ? Infinity : 0;
    if (fingers.current.size === 1) engineRef.current?.setBrush(point.x, point.y);
    else engineRef.current?.releaseBrush();
    onTouch();
  };

  const move = (event: PointerEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current;
    if (!engine) return;
    const point = place(event);
    const held = fingers.current;
    const before = held.get(event.pointerId);
    if (!before) {
      // Bosilmagan sichqoncha: faqat nur yuradi.
      engine.setBrush(point.x, point.y);
      onTouch();
      return;
    }
    const other = [...held].find(([id]) => id !== event.pointerId)?.[1];
    const dx = point.x - before.x;
    const dy = point.y - before.y;
    held.set(event.pointerId, point);
    tap.current.moved += Math.hypot(dx, dy);
    if (other) {
      const was = Math.hypot(before.x - other.x, before.y - other.y);
      const is = Math.hypot(point.x - other.x, point.y - other.y);
      engine.panBy(dx / 2, dy / 2);
      if (was > 10) engine.zoomAt((point.x + other.x) / 2, (point.y + other.y) / 2, is / was);
      return;
    }
    if (engine.zoom > 1.01) engine.panBy(dx, dy);
    engine.setBrush(point.x, point.y);
  };

  const lift = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!fingers.current.delete(event.pointerId)) return;
    const engine = engineRef.current;
    if (!engine) return;
    if (event.pointerType !== "mouse") engine.releaseBrush();
    if (event.type !== "pointerup" || tap.current.moved > 10) return;
    const { x, y } = place(event);
    const last = tap.current;
    const double = event.timeStamp - last.time < 340 && Math.hypot(x - last.x, y - last.y) < 34;
    tap.current = { time: double ? 0 : event.timeStamp, x, y, moved: 0 };
    if (!double) return;
    if (engine.zoom > 1.01) engine.resetView();
    else engine.zoomAt(x, y, 2.6);
  };

  const zoomBy = (factor: number) => {
    const canvas = canvasRef.current;
    if (canvas) engineRef.current?.zoomAt(canvas.clientWidth / 2, canvas.clientHeight / 2, factor);
  };

  const ready = status === "ready";
  useDepth(boxRef, canvasRef, ready && visible && !paused && !reducedMotion && zoom <= 1.01);

  return (
    <div className="portrait-box" ref={boxRef} data-depth={ready && visible && zoom <= 1.01}>
      <PortraitDepth layer="back" />
      <canvas
        ref={canvasRef}
        className="portrait-canvas"
        data-ready={ready}
        data-zoomed={zoom > 1.01}
        role="img"
        aria-label={site.portrait.alt}
        width={1}
        height={1}
        onPointerDown={press}
        onPointerMove={move}
        onPointerUp={lift}
        onPointerCancel={lift}
        onPointerLeave={() => {
          if (fingers.current.size === 0) engineRef.current?.releaseBrush();
        }}
      />
      <PortraitDepth layer="front" />
      {focus && visible && <LanguageLabel {...focus} touch={touch} />}
      {ready && (
        <div className="zoom" role="group">
          <button type="button" aria-label={site.portrait.zoomOut} title={site.portrait.zoomOut} disabled={zoom <= 1.01} onClick={() => zoomBy(1 / STEP)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 12h12" />
            </svg>
          </button>
          <button type="button" aria-label={site.portrait.zoomReset} title={site.portrait.zoomReset} disabled={zoom <= 1.01} onClick={() => engineRef.current?.resetView()}>
            {Math.round(zoom * 100)}%
          </button>
          <button type="button" aria-label={site.portrait.zoomIn} title={site.portrait.zoomIn} disabled={zoom >= MAX_ZOOM - 0.01} onClick={() => zoomBy(STEP)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 12h12M12 6v12" />
            </svg>
          </button>
        </div>
      )}
      {!ready && (
        <p className="portrait-status" role="status">
          {status === "error" ? site.portrait.photoError : site.portrait.loading}
        </p>
      )}
    </div>
  );
}
