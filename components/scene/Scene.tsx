"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import { MathUtils } from "three";
import { site } from "@/config/durdona";
import { loadDisplayFont } from "@/lib/displayFont";
import { onPortraitRect, readPointer } from "@/lib/sceneInput";
import type { Phase } from "../Experience";
import { Fireworks } from "./Fireworks";
import { FlyingWords } from "./FlyingWords";
import { Halo } from "./Halo";
import { PointerLight } from "./PointerLight";
import { FOV, REST_Z, step } from "./shared";
import { StarField } from "./StarField";
import { YearStars } from "./YearStars";

const START_Z = 70;
const FLIGHT_SECONDS = site.intro.lineDurations.reduce((sum, ms) => sum + ms, 0) / 1000;

interface Props {
  phase: Phase;
  /** Harakatni kamaytirish so‘ralgan: sahna qo‘zg‘almas bo‘ladi. */
  calm: boolean;
  /** Kuchsizroq qurilma. */
  light: boolean;
  onFail: () => void;
}

export default function Scene({ phase, calm, light, onFail }: Props) {
  const [font, setFont] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    loadDisplayFont().then((family) => {
      if (alive) setFont(family);
    });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <Canvas
      dpr={[1, light ? 1.5 : 1.75]}
      camera={{ fov: FOV, near: 0.1, far: 150, position: [0, 0, calm ? REST_Z : START_Z] }}
      gl={{ alpha: true, antialias: !light, powerPreference: "high-performance" }}
      frameloop={calm ? "demand" : "always"}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener("webglcontextlost", () => {
          // Sahna ataylab yopilganda ham shu hodisa keladi, u xato emas.
          if (gl.domElement.isConnected) onFail();
        });
      }}
    >
      <CameraRig phase={phase} calm={calm} />
      <StarField count={light ? 1500 : 3200} calm={calm} />
      <Halo phase={phase} calm={calm} light={light} />
      <PointerLight calm={calm} />
      {font && <FlyingWords font={font} phase={phase} calm={calm} />}
      {font && <YearStars font={font} count={light ? 2400 : 4200} phase={phase} calm={calm} />}
      {!calm && phase === "finale" && <Fireworks light={light} />}
      {calm ? <RedrawOnChange phase={phase} font={font} /> : <AdaptiveQuality />}
    </Canvas>
  );
}

/** Kirishda yulduzlar orasidan uchib keladi, keyin ko‘rsatkichga yengil ergashadi. */
function CameraRig({ phase, calm }: { phase: Phase; calm: boolean }) {
  const time = useRef(0);

  useFrame(({ camera }, delta) => {
    const dt = step(delta, calm);
    if (phase === "intro" && !calm) {
      time.current += dt;
      const t = Math.min(1, time.current / FLIGHT_SECONDS);
      camera.position.z = MathUtils.lerp(START_Z, REST_Z, MathUtils.smootherstep(t, 0, 1));
    } else {
      camera.position.z = MathUtils.damp(camera.position.z, REST_Z, 2.4, dt);
    }
    const pointer = readPointer();
    const reach = calm ? 0 : 1;
    camera.position.x = MathUtils.damp(camera.position.x, pointer.x * 0.55 * reach, 2.5, dt);
    camera.position.y = MathUtils.damp(camera.position.y, pointer.y * 0.4 * reach, 2.5, dt);
    camera.lookAt(0, 0, camera.position.z - REST_Z);
  });
  return null;
}

/** Kadrlar sekinlashsa, sahnaning piksellarini bosqichma-bosqich kamaytiradi. */
function AdaptiveQuality() {
  const setDpr = useThree((state) => state.setDpr);
  const window = useRef({ frames: 0, seconds: 0 });

  useFrame(({ viewport }, delta) => {
    if (delta > 0.25) return; // boshqa oynadan qaytish
    const w = window.current;
    w.frames++;
    w.seconds += delta;
    if (w.frames < 90) return;
    if (w.seconds / w.frames > 1 / 36 && viewport.dpr > 0.8) {
      setDpr(Math.max(0.75, viewport.dpr * 0.78));
    }
    w.frames = 0;
    w.seconds = 0;
  });
  return null;
}

/** Qo‘zg‘almas sahna faqat biror narsa o‘zgarganda qayta chiziladi. */
function RedrawOnChange({ phase, font }: { phase: Phase; font: string | null }) {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => invalidate(), [invalidate, phase, font]);
  useEffect(() => onPortraitRect(() => invalidate()), [invalidate]);
  return null;
}
