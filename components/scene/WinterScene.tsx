"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import { MathUtils, Vector3 } from "three";
import { INTRO, isHeld, type Phase, progress } from "@/lib/director";
import { onPortraitRect, readPointer } from "@/lib/sceneInput";
import { ChristmasTree } from "./ChristmasTree";
import { Landscape } from "./Landscape";
import { SantaSleigh } from "./SantaSleigh";
import { SnowParticles } from "./SnowParticles";
import { FOV, setMood, step, tickStars } from "./shared";

interface Props {
  phase: Phase;
  calm: boolean;
  light: boolean;
  onReady: () => void;
  onFail: () => void;
}

const START = { at: new Vector3(0, 2.6, 13), look: new Vector3(0, 7.2, 0) };
const at = new Vector3();
const look = new Vector3();

/** Kamera, umumiy vaqt va yorug‘lik: har kadrda birinchi bo‘lib shu ishlaydi. */
function Director({ phase, calm, onReady }: Omit<Props, "light" | "onFail">) {
  const rig = useRef({ look: START.look.clone(), dim: calm ? 1 : 0.6, dawn: 0, lit: 0, sway: { x: 0, y: 0 }, drawn: 0 });

  useFrame(({ camera, size, viewport }, delta) => {
    const state = rig.current;
    const dt = isHeld() ? 0 : step(delta, calm);
    const aspect = size.width / size.height;
    const narrow = aspect < 0.75;
    const back = narrow ? 12.4 : 10;

    if (phase === "letter") {
      at.set(narrow ? 0.95 : 1.5, 0.3, narrow ? 6.2 : 4.6);
      look.set(narrow ? 0.7 : 0.6, 0.1, -1);
    } else if (phase === "portrait") {
      at.set(aspect > 1.1 ? 3.6 : 0, 1.3, back);
      look.set(aspect > 1.1 ? 3.2 : 0, 1.3, 0);
    } else {
      const p = calm ? 1 : progress([3.5, 12.5]);
      const ease = p * p * (3 - 2 * p);
      at.set(0, 1.2, narrow ? back : back + 0.6).lerpVectors(START.at, at, ease);
      look.set(0, 2.05, 0).lerpVectors(START.look, look, ease);
    }

    const pointer = readPointer();
    const reach = calm ? 0 : phase === "letter" ? 0.18 : 0.5;
    state.sway.x = MathUtils.damp(state.sway.x, pointer.x * reach, 2, dt);
    state.sway.y = MathUtils.damp(state.sway.y, pointer.y * reach * 0.5, 2, dt);
    at.x += state.sway.x;
    at.y += state.sway.y;

    const { position } = camera;
    position.set(
      MathUtils.damp(position.x, at.x, 1.9, dt),
      MathUtils.damp(position.y, at.y, 1.9, dt),
      MathUtils.damp(position.z, at.z, 1.9, dt),
    );
    state.look.set(
      MathUtils.damp(state.look.x, look.x, 1.9, dt),
      MathUtils.damp(state.look.y, look.y, 1.9, dt),
      MathUtils.damp(state.look.z, look.z, 1.9, dt),
    );
    camera.lookAt(state.look);

    const dawn = calm ? 1 : progress(INTRO.sky);
    const dim = phase === "portrait" ? 0.55 : phase === "letter" ? 0.75 : 0.6 + 0.4 * dawn;
    state.dim = MathUtils.damp(state.dim, dim, 2.2, dt);
    state.dawn = MathUtils.damp(state.dawn, dawn, 2.2, dt);
    state.lit = MathUtils.damp(state.lit, calm ? 1 : progress(INTRO.tree), 4, dt);
    setMood(state.dawn, state.lit, aspect);
    tickStars(calm ? 0 : dt, size.height, viewport.dpr, state.dim);

    if (state.drawn < 2 && ++state.drawn === 2) onReady();
  });

  return null;
}

/** Kadrlar sekinlashsa, sahna piksellari kamaytiriladi. */
function AdaptiveQuality() {
  const setDpr = useThree((state) => state.setDpr);
  const sample = useRef({ frames: 0, seconds: 0 });

  useFrame(({ viewport }, delta) => {
    if (delta > 0.25) return;
    const { current } = sample;
    current.frames++;
    current.seconds += delta;
    if (current.frames < 60) return;
    if (current.seconds / current.frames > 1 / 36 && viewport.dpr > 0.8) {
      setDpr(Math.max(0.75, viewport.dpr * 0.78));
    }
    current.frames = 0;
    current.seconds = 0;
  });

  return null;
}

/** Harakat kamaytirilgan rejimda sahna faqat biror narsa o‘zgarganda chiziladi. */
function RedrawOnChange({ phase }: { phase: Phase }) {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => invalidate(2), [invalidate, phase]);
  useEffect(() => onPortraitRect(() => invalidate()), [invalidate]);
  return null;
}

export default function WinterScene({ phase, calm, light, onReady, onFail }: Props) {
  return (
    <Canvas
      dpr={[1, light ? 1.4 : 1.75]}
      camera={{ fov: FOV, near: 0.1, far: 160, position: [START.at.x, START.at.y, START.at.z] }}
      gl={{ alpha: false, antialias: !light, powerPreference: "high-performance" }}
      frameloop={calm ? "demand" : "always"}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener("webglcontextlost", () => {
          if (gl.domElement.isConnected) onFail();
        });
      }}
    >
      <Director phase={phase} calm={calm} onReady={onReady} />
      {!calm && <AdaptiveQuality />}
      <RedrawOnChange phase={phase} />
      <Landscape calm={calm} light={light} />
      <ChristmasTree phase={phase} calm={calm} light={light} />
      <SantaSleigh calm={calm} light={light} />
      <SnowParticles light={light} />
    </Canvas>
  );
}
