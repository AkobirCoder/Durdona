import { useSyncExternalStore } from "react";

export interface Capabilities {
  /** Brauzerda aniqlanganmi (serverda va birinchi renderda false). */
  ready: boolean;
  reducedMotion: boolean;
  touch: boolean;
  webgl: boolean;
  /** Telefon yoki kuchsizroq qurilma: zarracha va piksellar kamaytiriladi. */
  light: boolean;
}

const unknown: Capabilities = {
  ready: false,
  reducedMotion: false,
  touch: false,
  webgl: false,
  light: true,
};

const REDUCED = "(prefers-reduced-motion: reduce)";
const COARSE = "(hover: none), (pointer: coarse)";

let cached: Capabilities | null = null;
let webgl: boolean | null = null;

function hasWebGL() {
  if (webgl === null) {
    try {
      const context = document.createElement("canvas").getContext("webgl2");
      webgl = context !== null;
      context?.getExtension("WEBGL_lose_context")?.loseContext();
    } catch {
      webgl = false;
    }
  }
  return webgl;
}

function detect(): Capabilities {
  const touch = window.matchMedia(COARSE).matches;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  return {
    ready: true,
    reducedMotion: window.matchMedia(REDUCED).matches,
    touch,
    webgl: hasWebGL(),
    light: touch || memory <= 4 || (navigator.hardwareConcurrency || 8) <= 4,
  };
}

function subscribe(notify: () => void) {
  const queries = [window.matchMedia(REDUCED), window.matchMedia(COARSE)];
  const update = () => {
    cached = detect();
    notify();
  };
  queries.forEach((query) => query.addEventListener("change", update));
  return () => queries.forEach((query) => query.removeEventListener("change", update));
}

export function useCapabilities() {
  return useSyncExternalStore(
    subscribe,
    () => (cached ??= detect()),
    () => unknown,
  );
}
