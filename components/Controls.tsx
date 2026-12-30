"use client";

import { useEffect, useState, type ReactNode } from "react";
import { site } from "@/config/durdona";
import type { Tone } from "@/lib/portrait/layers";

interface Props {
  ready: boolean;
  tone: Tone;
  onTone: (tone: Tone) => void;
  onSave: () => Promise<void>;
  onFinale: () => void;
}

type SaveState = "idle" | "busy" | "done" | "error";

const { buttons } = site;
const saveLabels: Record<SaveState, string> = {
  idle: buttons.save,
  busy: buttons.saving,
  done: buttons.saved,
  error: buttons.saveError,
};

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

export function Controls({ ready, tone, onTone, onSave, onFinale }: Props) {
  const [saveState, setSaveState] = useState<SaveState>("idle");

  useEffect(() => {
    if (saveState !== "done" && saveState !== "error") return;
    const timer = setTimeout(() => setSaveState("idle"), 2800);
    return () => clearTimeout(timer);
  }, [saveState]);

  const save = async () => {
    setSaveState("busy");
    try {
      await onSave();
      setSaveState("done");
    } catch {
      setSaveState("error");
    }
  };

  return (
    <div className="controls">
      <button type="button" disabled={!ready} onClick={() => onTone(tone === "mono" ? "colour" : "mono")}>
        <Icon>
          <path d="M12 3.2c3.6 4.3 6 7.2 6 10.6a6 6 0 0 1-12 0c0-3.4 2.4-6.3 6-10.6Z" />
          {tone === "mono" ? <path d="M9 14a3 3 0 0 0 3 3" /> : <path d="M12 3.2v16.6" />}
        </Icon>
        <span>{tone === "mono" ? buttons.colour : buttons.mono}</span>
      </button>
      <button type="button" disabled={!ready || saveState === "busy"} onClick={save}>
        <Icon>
          {saveState === "done" ? (
            <path d="m5 12.5 4.5 4.5L19 7.5" />
          ) : (
            <path d="M12 4v11m0 0 4-4m-4 4-4-4M5 19.5h14" />
          )}
        </Icon>
        <span aria-live="polite">{saveLabels[saveState]}</span>
      </button>
      <button type="button" className="primary" onClick={onFinale}>
        <Icon>
          <path d="M12 3.5c.6 5 3.5 7.9 8.5 8.5-5 .6-7.9 3.5-8.5 8.5-.6-5-3.5-7.9-8.5-8.5 5-.6 7.9-3.5 8.5-8.5Z" />
        </Icon>
        <span>{buttons.finale}</span>
      </button>
    </div>
  );
}
