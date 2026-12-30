"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { site } from "@/config/durdona";
import type { Tone } from "@/lib/portrait/layers";
import { saveImage } from "@/lib/saveImage";
import { trackPointer } from "@/lib/sceneInput";
import { useCapabilities } from "@/lib/useCapabilities";
import { Controls } from "./Controls";
import { Finale } from "./Finale";
import { Intro } from "./Intro";
import { PortraitCanvas, type PortraitHandle } from "./PortraitCanvas";
import { SceneBoundary } from "./SceneBoundary";

const Scene = dynamic(() => import("./scene/Scene"), { ssr: false });

export type Phase = "intro" | "portrait" | "finale";

export function Experience() {
  const capabilities = useCapabilities();
  const [phase, setPhase] = useState<Phase>("intro");
  const [tone, setTone] = useState<Tone>("mono");
  const [phraseCount, setPhraseCount] = useState(0);
  const [touched, setTouched] = useState(false);
  const [sceneFailed, setSceneFailed] = useState(false);
  const portraitRef = useRef<PortraitHandle>(null);

  useEffect(() => trackPointer(), []);

  const showPortrait = useCallback(() => setPhase("portrait"), []);
  const failScene = useCallback(() => setSceneFailed(true), []);
  const markTouched = useCallback(() => setTouched(true), []);

  const save = async () => {
    // Og‘ir hisobdan oldin tugmadagi yozuv ekranga chiqib olsin.
    await new Promise((resolve) => setTimeout(resolve, 60));
    const portrait = portraitRef.current;
    if (!portrait) throw new Error("Portret hali tayyor emas");
    await saveImage(await portrait.exportPng(), site.png.fileName);
  };

  const hasScene = capabilities.webgl && !sceneFailed;

  return (
    <main className="experience" data-phase={phase}>
      <div className="nebula" aria-hidden="true" />
      {hasScene && (
        <div className="scene" aria-hidden="true">
          <SceneBoundary onFail={failScene}>
            <Scene
              phase={phase}
              calm={capabilities.reducedMotion}
              light={capabilities.light}
              onFail={failScene}
            />
          </SceneBoundary>
        </div>
      )}

      <div className="stage" inert={phase !== "portrait"}>
        <header className="title">
          <h1>{site.name}</h1>
          <p data-shown={phraseCount > 0}>
            {site.portrait.subtitle.replace("{count}", String(phraseCount))}
          </p>
        </header>
        {capabilities.ready ? (
          <PortraitCanvas
            ref={portraitRef}
            visible={phase === "portrait"}
            tone={tone}
            reducedMotion={capabilities.reducedMotion}
            light={capabilities.light}
            onReady={setPhraseCount}
            onTouch={markTouched}
          />
        ) : (
          <div className="portrait-box" />
        )}
        <div className="panel">
          <p className="hint" data-hidden={touched}>
            {capabilities.touch ? site.portrait.hintTouch : site.portrait.hintMouse}
          </p>
          <Controls
            ready={phraseCount > 0}
            tone={tone}
            onTone={setTone}
            onSave={save}
            onFinale={() => setPhase("finale")}
          />
        </div>
      </div>

      {phase === "intro" && <Intro onDone={showPortrait} />}
      {phase === "finale" && <Finale starsDrawYear={hasScene} onBack={showPortrait} />}
    </main>
  );
}
