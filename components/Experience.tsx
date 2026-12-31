"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { site } from "@/config/durdona";
import { endIntro, hold, resetIntro, startIntro, type Phase } from "@/lib/director";
import { ENVELOPE_SPOT, giftAt, openGift, resetGifts } from "@/lib/gifts";
import { closeLetter } from "@/lib/letter";
import { armMusic } from "@/lib/music";
import type { Tone } from "@/lib/portrait/layers";
import { saveImage } from "@/lib/saveImage";
import { trackPointer } from "@/lib/sceneInput";
import { useCapabilities } from "@/lib/useCapabilities";
import { AnimationControls } from "./AnimationControls";
import { Controls } from "./Controls";
import { GiftsView } from "./GiftsView";
import { GiftWish } from "./GiftWish";
import { LoveLetterPortrait, type PortraitHandle } from "./LoveLetterPortrait";
import { NewYearIntro } from "./NewYearIntro";
import { RoyalLetter } from "./RoyalLetter";
import { SceneBoundary } from "./SceneBoundary";
import { SparkLayer } from "./SparkLayer";
import { Title } from "./Title";

const WinterScene = dynamic(() => import("./scene/WinterScene"), { ssr: false });

/** Sahna shu vaqtda ham chizilmasa, kirish uni kutmasdan boshlanadi. */
const SCENE_WAIT = 2500;
/** Shu elementlar ustida bosish sahnadagi sovg‘aga o‘tmaydi. */
const NOT_SCENE = "button, a, input, dialog, .portrait-canvas";

export function Experience() {
  const capabilities = useCapabilities();
  const [phase, setPhase] = useState<Phase>("intro");
  const [tone, setTone] = useState<Tone>("colour");
  const [magic, setMagic] = useState(false);
  const [paused, setPaused] = useState(false);
  const [ownPhoto, setOwnPhoto] = useState(false);
  const [phraseCount, setPhraseCount] = useState(0);
  const [touched, setTouched] = useState(false);
  const [sceneFailed, setSceneFailed] = useState(false);
  const [run, setRun] = useState(0);
  const mainRef = useRef<HTMLElement>(null);
  const portraitRef = useRef<PortraitHandle>(null);

  const hasScene = capabilities.webgl && !sceneFailed;

  useEffect(() => trackPointer(), []);
  useEffect(() => armMusic(), []);

  // Boshqa oynaga o‘tilganda film to‘xtab turadi.
  useEffect(() => {
    const watch = () => hold("hidden", document.hidden);
    watch();
    document.addEventListener("visibilitychange", watch);
    return () => {
      document.removeEventListener("visibilitychange", watch);
      hold("hidden", false);
    };
  }, []);

  useEffect(() => {
    hold("user", paused);
    return () => hold("user", false);
  }, [paused]);

  useEffect(() => {
    if (!capabilities.ready) return;
    const timer = setTimeout(startIntro, hasScene ? SCENE_WAIT : 0);
    return () => clearTimeout(timer);
  }, [capabilities.ready, hasScene]);

  // Sovg‘alar uch o‘lchamli sahnada turadi: bosilgan nuqta ularning ekrandagi o‘rni bilan solishtiriladi.
  useEffect(() => {
    if (phase !== "portrait" && phase !== "gifts") return;
    const main = mainRef.current;
    const pick = (event: MouseEvent) =>
      event.target instanceof Element && event.target.closest(NOT_SCENE) ? -1 : giftAt(event.clientX, event.clientY);
    const click = (event: MouseEvent) => {
      const gift = pick(event);
      if (gift === ENVELOPE_SPOT) setPhase("letter");
      else if (gift >= 0) openGift(gift);
      if (gift >= 0) setPaused(false);
    };
    const hover = (event: MouseEvent) => main?.toggleAttribute("data-over-gift", pick(event) >= 0);
    window.addEventListener("click", click);
    window.addEventListener("mousemove", hover);
    return () => {
      window.removeEventListener("click", click);
      window.removeEventListener("mousemove", hover);
      main?.removeAttribute("data-over-gift");
    };
  }, [phase]);

  const showPortrait = useCallback(() => {
    endIntro();
    setPhase("portrait");
  }, []);
  const failScene = useCallback(() => setSceneFailed(true), []);
  const markTouched = useCallback(() => setTouched(true), []);

  const replay = () => {
    setPaused(false);
    setMagic(false);
    setRun((count) => count + 1);
    resetGifts();
    closeLetter();
    resetIntro();
    startIntro();
    setPhase("intro");
  };

  const showLetter = () => {
    setPaused(false);
    setPhase("letter");
  };

  const portrait = () => {
    if (!portraitRef.current) throw new Error("Portret hali tayyor emas");
    return portraitRef.current;
  };
  // Og‘ir hisobdan oldin tugmadagi yozuv ekranga chiqib olsin.
  const breathe = () => new Promise((resolve) => setTimeout(resolve, 60));

  const save = async () => {
    await breathe();
    await saveImage(await portrait().exportPng(), site.png.fileName);
  };
  const pickPhoto = async (file: File) => {
    await breathe();
    await portrait().usePhoto(file);
    setOwnPhoto(true);
  };
  const restorePhoto = async () => {
    await breathe();
    await portrait().restorePhoto();
    setOwnPhoto(false);
  };

  return (
    <main className="experience" ref={mainRef} data-phase={phase} data-paused={paused} data-scene={hasScene}>
      <div className="night" aria-hidden="true">
        <i className="moon" />
        <i className="snowfall" />
        <i className="snowfall near" />
      </div>
      {capabilities.ready && hasScene && (
        <div className="scene" aria-hidden="true">
          <SceneBoundary onFail={failScene}>
            <WinterScene
              phase={phase}
              calm={capabilities.reducedMotion}
              light={capabilities.light}
              onReady={startIntro}
              onFail={failScene}
            />
          </SceneBoundary>
        </div>
      )}
      <div className="veil" aria-hidden="true" />

      <div className="stage" inert={phase !== "portrait"}>
        <header className="title">
          <Title visible={phase === "portrait"} run={run} calm={capabilities.reducedMotion} />
          <p data-shown={phraseCount > 0}>
            {site.portrait.subtitle.replace("{count}", String(phraseCount))}
          </p>
        </header>
        {capabilities.ready ? (
          <LoveLetterPortrait
            ref={portraitRef}
            visible={phase === "portrait"}
            tone={tone}
            magic={magic}
            paused={paused}
            reducedMotion={capabilities.reducedMotion}
            light={capabilities.light}
            touch={capabilities.touch}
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
            magic={magic}
            onMagic={(on) => {
              setMagic(on);
              if (on) setPaused(false);
            }}
            ownPhoto={ownPhoto}
            onPhoto={pickPhoto}
            onRestore={restorePhoto}
            onSave={save}
            onGifts={() => setPhase("gifts")}
            onLetter={showLetter}
          />
        </div>
      </div>

      {phase === "intro" && <NewYearIntro calm={capabilities.reducedMotion} onDone={showPortrait} />}
      {phase === "gifts" && (
        <GiftsView
          onOpen={(gift) => {
            setPaused(false);
            openGift(gift);
          }}
          onLetter={showLetter}
          onBack={showPortrait}
        />
      )}
      {(phase === "gifts" || phase === "portrait") && <GiftWish />}
      {phase === "letter" && (
        <RoyalLetter calm={capabilities.reducedMotion} scene={hasScene} onBack={showPortrait} />
      )}
      <AnimationControls paused={paused} onPause={setPaused} onReplay={replay} />
      <SparkLayer />
    </main>
  );
}
