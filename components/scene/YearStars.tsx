import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { AdditiveBlending, type ShaderMaterial } from "three";
import { site } from "@/config/durdona";
import { seededRandom } from "@/lib/random";
import type { Phase } from "../Experience";
import { colours, dotFragment, step, useViewWidth, VIEW_HEIGHT } from "./shared";

const vertex = /* glsl */ `
  uniform float uTime;
  uniform float uPixel;
  uniform float uMorph;
  uniform vec2 uCentre;
  uniform float uScale;
  attribute vec2 aTarget;
  attribute vec3 aColour;
  attribute vec2 aStar; // o‘lcham, tasodifiy son
  varying vec4 vColour;
  void main() {
    float start = aStar.y * 0.45;
    float t = smoothstep(start, start + 0.55, uMorph);
    vec3 target = vec3(uCentre + aTarget * uScale, 0.0);
    target.xy += 0.012 * vec2(sin(uTime * 1.3 + aStar.y * 40.0), cos(uTime * 1.1 + aStar.y * 57.0));
    vec3 home = position;
    home.y += sin(uTime * 0.2 + aStar.y * 30.0) * 0.25;
    vec3 place = mix(home, target, t);
    // To‘g‘ri chiziq emas, yoy bo‘ylab uchadi.
    float arc = sin(3.14159 * t);
    place += arc * vec3(sin(aStar.y * 50.0), cos(aStar.y * 34.0), 1.6) * 0.8;

    vec4 view = modelViewMatrix * vec4(place, 1.0);
    gl_Position = projectionMatrix * view;
    float size = mix(aStar.x, 1.25 + aStar.x * 0.45, t) * mix(1.0, clamp(uScale * 0.42, 0.62, 1.5), t);
    gl_PointSize = clamp(size * uPixel * 40.0 / max(0.5, -view.z), 1.8 * uPixel, 18.0 * uPixel);
    float twinkle = 0.7 + 0.3 * sin(uTime * 2.0 + aStar.y * 90.0);
    float near = smoothstep(0.5, 4.0, -view.z) * smoothstep(60.0, 20.0, -view.z);
    vColour = vec4(aColour, near * twinkle * mix(0.6, 1.0, t));
  }
`;

/** Yozuvni nuqtalarga aylantiradi. Kengligi 1 ga teng qilib qaytaradi. */
function sampleText(text: string, font: string, count: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 900;
  canvas.height = 360;
  const target = new Float32Array(count * 2);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { target, aspect: 0.4 };
  ctx.font = `700 330px ${font}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // Ingichka harf chiziqlari yulduzlar orasida yo‘qolib ketmasligi uchun qalinlashtiriladi.
  ctx.lineWidth = 12;
  ctx.lineJoin = "round";
  ctx.strokeText(text, 450, 190, 860);
  ctx.fillText(text, 450, 190, 860);
  const { data } = ctx.getImageData(0, 0, 900, 360);

  const pixels: number[] = [];
  let left = 900;
  let right = 0;
  let top = 360;
  let bottom = 0;
  // Mayda kataklar bo‘yicha yuriladi: shunda yulduzlar yozuvga bir tekis taqsimlanadi.
  const cell = 10;
  for (let cellY = 0; cellY < 360; cellY += cell) {
    for (let cellX = 0; cellX < 900; cellX += cell) {
      for (let y = cellY; y < cellY + cell; y += 2) {
        for (let x = cellX; x < cellX + cell; x += 2) {
          if (data[(y * 900 + x) * 4 + 3] < 128) continue;
          pixels.push(x, y);
          left = Math.min(left, x);
          right = Math.max(right, x);
          top = Math.min(top, y);
          bottom = Math.max(bottom, y);
        }
      }
    }
  }
  if (pixels.length === 0) return { target, aspect: 0.4 };
  const random = seededRandom(9);
  const width = right - left;
  for (let i = 0; i < count; i++) {
    const pick = Math.floor(((i + random()) / count) * (pixels.length / 2)) * 2;
    target[i * 2] = (pixels[pick] + random() * 2 - (left + right) / 2) / width;
    target[i * 2 + 1] = -(pixels[pick + 1] + random() * 2 - (top + bottom) / 2) / width;
  }
  return { target, aspect: (bottom - top) / width };
}

interface Props {
  font: string;
  count: number;
  phase: Phase;
  calm: boolean;
}

/** Oddiy yulduzlar. Yakunda ular yig‘ilib yil raqamini hosil qiladi. */
export function YearStars({ font, count, phase, calm }: Props) {
  const material = useRef<ShaderMaterial>(null);
  const morph = useRef(0);
  const viewWidth = useViewWidth();

  const { target, aspect } = useMemo(() => sampleText(site.year, font, count), [font, count]);
  const stars = useMemo(() => {
    const random = seededRandom(512);
    const home = new Float32Array(count * 3);
    const colour = new Float32Array(count * 3);
    const star = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      home.set([(random() - 0.5) * 30, (random() - 0.5) * 18, -14 + random() * 14], i * 3);
      colour.set(random() < 0.78 ? colours.champagne : colours.white, i * 3);
      star.set([0.45 + Math.pow(random(), 4) * 1.6, random()], i * 2);
    }
    return { home, colour, star };
  }, [count]);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uPixel: { value: 1 },
      uMorph: { value: 0 },
      uCentre: { value: [0, 0] },
      uScale: { value: 1 },
    }),
    [],
  );

  useFrame(({ clock, viewport }, delta) => {
    if (!material.current) return;
    const dt = step(delta, calm);
    const change = dt / (phase === "finale" ? 3.2 : 1.8);
    morph.current = Math.min(1, Math.max(0, morph.current + (phase === "finale" ? change : -change)));
    const u = material.current.uniforms;
    u.uTime.value = calm ? 0 : clock.elapsedTime;
    u.uPixel.value = viewport.dpr;
    u.uMorph.value = morph.current;
    u.uScale.value = Math.min(viewWidth * 0.8, (VIEW_HEIGHT * 0.33) / aspect);
    // Ekranning yuqori qismida: tabrik matni pastda turadi.
    u.uCentre.value = [0, VIEW_HEIGHT * 0.225];
  });

  return (
    <points frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[stars.home, 3]} />
        <bufferAttribute attach="attributes-aTarget" args={[target, 2]} />
        <bufferAttribute attach="attributes-aColour" args={[stars.colour, 3]} />
        <bufferAttribute attach="attributes-aStar" args={[stars.star, 2]} />
      </bufferGeometry>
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        vertexShader={vertex}
        fragmentShader={dotFragment}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
      />
    </points>
  );
}
