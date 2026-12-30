import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { CanvasTexture, MathUtils, SRGBColorSpace, type Group, type MeshBasicMaterial } from "three";
import { site } from "@/config/durdona";
import { seededRandom } from "@/lib/random";
import type { Phase } from "../Experience";
import { FOV, REST_Z } from "./shared";

/** Bir birlik masofada ko‘rinadigan maydonning yarim balandligi. */
const HALF_VIEW = Math.tan((FOV * Math.PI) / 360);

function wordTexture(text: string, font: string, colour: string) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  const style = `italic 500 84px ${font}`;
  if (ctx) {
    ctx.font = style;
    canvas.width = Math.ceil(ctx.measureText(text).width) + 48;
    canvas.height = 144;
    ctx.font = style;
    ctx.textBaseline = "middle";
    ctx.fillStyle = colour;
    ctx.shadowColor = colour;
    ctx.shadowBlur = 14;
    ctx.fillText(text, 24, 74);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return { texture, aspect: canvas.width / canvas.height };
}

/** Kamera yonidan o‘tadigan, keyin uzoqda suzib yuradigan “sevaman” so‘zlari. */
export function FlyingWords({ font, phase, calm }: { font: string; phase: Phase; calm: boolean }) {
  const group = useRef<Group>(null);
  const shown = useRef(calm ? 1 : 0);

  const textures = useMemo(
    () => site.flyingWords.map((text, i) => wordTexture(text, font, i % 3 === 1 ? "#cfb0ff" : "#f3dcae")),
    [font],
  );
  useEffect(() => () => textures.forEach(({ texture }) => texture.dispose()), [textures]);

  const words = useMemo(() => {
    const random = seededRandom(77);
    const total = textures.length * 2;
    return Array.from({ length: total }, (_, i) => {
      const inFlight = i < textures.length;
      const angle = i * 2.4 + random() * 0.5;
      const radius = inFlight ? 2.6 + random() * 2.4 : 7 + random() * 5;
      return {
        look: textures[i % textures.length],
        x: Math.cos(angle) * radius * 1.15,
        y: Math.sin(angle) * radius * 0.8,
        z: inFlight ? 14 + (i / textures.length) * 44 : -3 - random() * 9,
        height: inFlight ? 0.75 + random() * 0.4 : 0.7 + random() * 0.45,
        phase: random() * 6,
      };
    });
  }, [textures]);

  useFrame(({ clock, camera }, delta) => {
    shown.current = MathUtils.damp(shown.current, phase === "finale" ? 0 : 1, 1.5, Math.min(delta, 0.05));
    group.current?.children.forEach((mesh, i) => {
      const word = words[i];
      const distance = camera.position.z - word.z;
      mesh.visible = distance > 0.5;
      if (!calm) mesh.position.y = word.y + Math.sin(clock.elapsedTime * 0.35 + word.phase) * 0.3;
      // Kameraga yaqinlashganda va juda uzoqda so‘z erib ketadi.
      const near = MathUtils.smoothstep(distance, 1.5, 6);
      const far = 1 - MathUtils.smoothstep(distance, 26, 44);
      // Kirish matni ekran o‘rtasida turadi: uchayotgan so‘z faqat undan uzoqlashgach ko‘rinadi.
      const fromCentre = (Math.abs(mesh.position.y - camera.position.y) - word.height / 2) / (Math.max(distance, 0.5) * HALF_VIEW);
      const strength = word.z < REST_Z ? 0.12 : 0.85 * MathUtils.smoothstep(fromCentre, 0.14, 0.32);
      ((mesh as unknown as { material: MeshBasicMaterial }).material).opacity = near * far * strength * shown.current;
    });
  });

  return (
    <group ref={group}>
      {words.map((word, i) => (
        <mesh key={i} position={[word.x, word.y, word.z]} scale={[word.height * word.look.aspect, word.height, 1]}>
          <planeGeometry />
          <meshBasicMaterial map={word.look.texture} transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}
