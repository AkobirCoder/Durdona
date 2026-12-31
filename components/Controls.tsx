"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { site } from "@/config/durdona";
import type { Tone } from "@/lib/portrait/layers";
import { Icon } from "./Icon";

interface Props {
  ready: boolean;
  tone: Tone;
  onTone: (tone: Tone) => void;
  magic: boolean;
  onMagic: (magic: boolean) => void;
  /** Hozir foydalanuvchi tanlagan surat ko‘rinib turibdimi. */
  ownPhoto: boolean;
  onPhoto: (file: File) => Promise<void>;
  onRestore: () => Promise<void>;
  onSave: () => Promise<void>;
  onGifts: () => void;
  onLetter: () => void;
}

type SaveState = "idle" | "busy" | "done" | "error";

const { buttons } = site;
const saveLabels: Record<SaveState, string> = {
  idle: buttons.save,
  busy: buttons.saving,
  done: buttons.saved,
  error: buttons.saveError,
};

export function Controls(props: Props) {
  const { ready, tone, onTone, magic, onMagic, ownPhoto, onPhoto, onRestore, onSave, onGifts, onLetter } = props;
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [loading, setLoading] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (saveState !== "done" && saveState !== "error") return;
    const timer = setTimeout(() => setSaveState("idle"), 2800);
    return () => clearTimeout(timer);
  }, [saveState]);

  useEffect(() => {
    if (!photoFailed) return;
    const timer = setTimeout(() => setPhotoFailed(false), 6000);
    return () => clearTimeout(timer);
  }, [photoFailed]);

  const save = async () => {
    setSaveState("busy");
    try {
      await onSave();
      setSaveState("done");
    } catch {
      setSaveState("error");
    }
  };

  const change = async (work: () => Promise<void>) => {
    setLoading(true);
    setPhotoFailed(false);
    try {
      await work();
    } catch {
      setPhotoFailed(true);
    } finally {
      setLoading(false);
    }
  };

  const pick = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Shu suratning o‘zini qayta tanlash ham ishlasin.
    event.target.value = "";
    if (file) void change(() => onPhoto(file));
  };

  const idle = ready && !loading;
  return (
    <div className="controls">
      <button type="button" data-tone={tone} disabled={!ready} onClick={() => onTone(tone === "mono" ? "colour" : "mono")}>
        <Icon>
          <path d="M12 3.2c3.6 4.3 6 7.2 6 10.6a6 6 0 0 1-12 0c0-3.4 2.4-6.3 6-10.6Z" />
          {tone === "mono" ? <path d="M9 14a3 3 0 0 0 3 3" /> : <path d="M12 3.2v16.6" />}
        </Icon>
        <span>{tone === "mono" ? buttons.colour : buttons.mono}</span>
      </button>
      <button type="button" data-magic={magic} disabled={!ready} onClick={() => onMagic(!magic)}>
        <Icon>
          <path d="M4.5 19.5 14 10M16.5 3c.3 2.6 1.9 4.2 4.5 4.5-2.6.3-4.2 1.9-4.5 4.5-.3-2.6-1.9-4.2-4.5-4.5 2.6-.3 4.2-1.9 4.5-4.5ZM6 5v3M4.5 6.5h3" />
        </Icon>
        <span>{magic ? buttons.magicStop : buttons.magic}</span>
      </button>
      <button type="button" data-pick disabled={!idle} onClick={() => fileRef.current?.click()}>
        <Icon>
          <rect x="4" y="5" width="16" height="14" rx="2.5" />
          <circle cx="9" cy="10" r="1.6" />
          <path d="m4.5 17 4.5-4 3 2.5 3.5-4 4.5 4.5" />
        </Icon>
        <span>{buttons.pickPhoto}</span>
      </button>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={pick} />
      {ownPhoto && (
        <button type="button" data-restore disabled={!idle} onClick={() => void change(onRestore)}>
          <Icon>
            <path d="M9 7 4.5 11.5 9 16M5 11.5h9a5 5 0 0 1 5 5V18" />
          </Icon>
          <span>{buttons.originalPhoto}</span>
        </button>
      )}
      <button type="button" data-save disabled={!idle || saveState === "busy"} onClick={save}>
        <Icon>
          {saveState === "done" ? (
            <path d="m5 12.5 4.5 4.5L19 7.5" />
          ) : (
            <path d="M12 4v11m0 0 4-4m-4 4-4-4M5 19.5h14" />
          )}
        </Icon>
        <span aria-live="polite">{saveLabels[saveState]}</span>
      </button>
      <button type="button" className="primary" data-gifts onClick={onGifts}>
        <Icon>
          <path d="M4 9h16v4H4ZM5.5 13h13v7.5h-13ZM12 9v11.5M12 9C8 9 6.5 3.5 9.5 3.5 11.5 3.5 12 9 12 9s.5-5.5 2.5-5.5C17.5 3.5 16 9 12 9Z" />
        </Icon>
        <span>{buttons.gifts}</span>
      </button>
      <button type="button" className="primary" data-letter-open onClick={onLetter}>
        <Icon>
          <rect x="3.5" y="6" width="17" height="12.5" rx="2" />
          <path d="m4 7.5 8 6 8-6" />
        </Icon>
        <span>{buttons.letter}</span>
      </button>
      <p className="photo-error" role="alert">
        {photoFailed && site.portrait.photoError}
      </p>
    </div>
  );
}
