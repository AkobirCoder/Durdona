import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, useState } from "react";
import { AdditiveBlending, Vector4, type ShaderMaterial } from "three";
import { seededRandom } from "@/lib/random";
import { colours, dotFragment, useViewWidth, VIEW_HEIGHT } from "./shared";

const BURSTS = 5;
const LIFE = 2.6;
const PAUSE = 1.7;

const vertex = /* glsl */ `
  uniform vec4 uBursts[${BURSTS}]; // xyz: markaz, w: yoshi (soniya)
  uniform float uPixel;
  attribute float aBurst;
  attribute float aSize;
  attribute vec3 aColour;
  varying vec4 vColour;
  void main() {
    vec4 burst = uBursts[int(aBurst + 0.5)];
    float age = clamp(burst.w / ${LIFE.toFixed(1)}, 0.0, 1.0);
    float reach = 1.0 - pow(1.0 - age, 3.0);
    vec3 place = burst.xyz + position * reach * 1.9;
    place.y -= age * age * 0.9;
    vec4 view = modelViewMatrix * vec4(place, 1.0);
    gl_Position = projectionMatrix * view;
    gl_PointSize = aSize * uPixel * (1.0 - age * 0.6) * 30.0 / max(1.0, -view.z);
    float fade = burst.w <= 0.0 ? 0.0 : pow(1.0 - age, 1.6);
    vColour = vec4(aColour, fade * 0.8);
  }
`;

/** Yumshoq oltin uchqunlar, faqat yakuniy sahnada. */
export function Fireworks({ light }: { light: boolean }) {
  const material = useRef<ShaderMaterial>(null);
  const viewWidth = useViewWidth();
  const [random] = useState(() => seededRandom(4));
  const perBurst = light ? 60 : 110;

  const sparks = useMemo(() => {
    const pick = seededRandom(88);
    const count = BURSTS * perBurst;
    const direction = new Float32Array(count * 3);
    const colour = new Float32Array(count * 3);
    const burst = new Float32Array(count);
    const size = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const up = pick() * 2 - 1;
      const angle = pick() * Math.PI * 2;
      const flat = Math.sqrt(1 - up * up);
      const force = 0.55 + pick() * 0.45;
      direction.set([Math.cos(angle) * flat * force, up * force, Math.sin(angle) * flat * force], i * 3);
      burst[i] = Math.floor(i / perBurst);
      colour.set(burst[i] % 3 === 1 ? colours.violet : colours.champagne, i * 3);
      size[i] = 0.9 + pick() * 1.4;
    }
    return { direction, colour, burst, size };
  }, [perBurst]);

  const uniforms = useMemo(
    () => ({
      uPixel: { value: 1 },
      // Birinchi uchqun raqam yig‘ila boshlagach chiqadi, qolganlari navbat bilan.
      uBursts: { value: Array.from({ length: BURSTS }, (_, i) => new Vector4(0, 0, -99, -2 - i * 0.85)) },
    }),
    [],
  );

  useFrame(({ viewport }, delta) => {
    if (!material.current) return;
    material.current.uniforms.uPixel.value = viewport.dpr;
    for (const burst of material.current.uniforms.uBursts.value as Vector4[]) {
      const before = burst.w;
      burst.w += Math.min(delta, 0.05);
      if (before <= 0 && burst.w > 0) {
        const side = random() < 0.5 ? -1 : 1;
        burst.x = side * viewWidth * (0.16 + random() * 0.3);
        burst.y = VIEW_HEIGHT * (0.05 + random() * 0.38);
        burst.z = -2 - random() * 2;
      }
      if (burst.w > LIFE) burst.w = -PAUSE * (0.4 + random());
    }
  });

  return (
    <points frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[sparks.direction, 3]} />
        <bufferAttribute attach="attributes-aColour" args={[sparks.colour, 3]} />
        <bufferAttribute attach="attributes-aBurst" args={[sparks.burst, 1]} />
        <bufferAttribute attach="attributes-aSize" args={[sparks.size, 1]} />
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
