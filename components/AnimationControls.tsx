"use client";

import { useSyncExternalStore } from "react";
import { site } from "@/config/durdona";
import { musicWanted, subscribeMusic, toggleMusic } from "@/lib/music";
import { Icon } from "./Icon";

interface Props {
  paused: boolean;
  onPause: (paused: boolean) => void;
  onReplay: () => void;
}

const { buttons } = site;

/** Burchakdagi tugmalar: musiqa, harakatni to‘xtatish, boshidan ko‘rish. */
export function AnimationControls({ paused, onPause, onReplay }: Props) {
  const music = useSyncExternalStore(subscribeMusic, musicWanted, () => true);
  const musicLabel = music ? buttons.musicOff : buttons.musicOn;
  const pauseLabel = paused ? buttons.play : buttons.pause;

  return (
    <div className="animation-controls" role="group">
      <button type="button" data-music aria-label={musicLabel} title={musicLabel} onClick={toggleMusic}>
        <Icon>
          <path d="M9 17.5V6l10-2v11.5" />
          <circle cx="6.5" cy="17.5" r="2.5" />
          <circle cx="16.5" cy="15.5" r="2.5" />
          {!music && <path d="M4 4l16 16" />}
        </Icon>
      </button>
      <button type="button" data-pause aria-label={pauseLabel} title={pauseLabel} onClick={() => onPause(!paused)}>
        <Icon>{paused ? <path d="M8 5.5v13l10.5-6.5Z" /> : <path d="M9 6v12M15 6v12" />}</Icon>
      </button>
      <button type="button" data-replay aria-label={buttons.replay} title={buttons.replay} onClick={onReplay}>
        <Icon>
          <path d="M5 12a7 7 0 1 0 2.2-5.1M7.5 3.5v3.6h3.6" />
        </Icon>
      </button>
    </div>
  );
}
