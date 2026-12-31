import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { AdditiveBlending, BufferAttribute, BufferGeometry, type Points, ShaderMaterial } from "three";
import { seededRandom } from "@/lib/random";
import { commonUniforms, starFragment } from "./shared";

/** Ochilgan qutidan otilib chiqadigan oltin uchqunlar. Harakatni to‘liq shader hisoblaydi. */
const vertex = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uTime, uPixel, uSince;
  uniform vec3 uTint;
  varying vec4 vColour;
  varying float vSoft;
  void main() {
    float life = 1.3 + aSeed.x * 1.1;
    float t = uSince - aSeed.y * 1.5;
    float k = clamp(t / life, 0.0, 1.0);
    float a = aSeed.z * 6.2832;
    float out_ = 0.25 + aSeed.w * 0.75;
    vec3 v = vec3(cos(a) * out_, 2.6 + aSeed.x * 1.7, sin(a) * out_);
    vec3 p = position + v * t + vec3(0.0, -1.35 * t * t, 0.0);
    p.xz += 0.12 * t * sin(uTime * vec2(2.0, 2.6) + aSeed.xy * 40.0);
    vec4 view = modelViewMatrix * vec4(p, 1.0);
    float alive = step(0.0, t) * step(t, life);
    float beat = 0.6 + 0.4 * sin(uTime * 14.0 + aSeed.z * 80.0);
    vec3 gold = mix(vec3(1.0, 0.72, 0.28), vec3(1.0, 0.94, 0.74), aSeed.w);
    vColour = vec4(mix(gold, uTint, step(0.8, aSeed.x) * 0.7), alive * beat * (1.0 - k * k) * 1.3);
    vSoft = 0.0;
    gl_Position = alive > 0.5 ? projectionMatrix * view : vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = clamp((0.06 + 0.09 * aSeed.w) * (1.0 - 0.5 * k) * uPixel / max(0.1, -view.z), 2.0, 90.0);
  }
`;

interface Props {
  /** Favvora boshlangandan beri o‘tgan vaqt; manfiy bo‘lsa, ko‘rinmaydi. */
  since: () => number;
  tint: readonly number[];
  count: number;
  spread: number;
}

export function SparkFountain({ since, tint, count, spread }: Props) {
  const points = useRef<Points>(null);
  const [geometry, material] = useMemo(() => {
    const random = seededRandom(count + 9);
    const position = new Float32Array(count * 3);
    const seed = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      position[i * 3] = (random() - 0.5) * spread;
      position[i * 3 + 2] = (random() - 0.5) * spread;
    }
    for (let i = 0; i < seed.length; i++) seed[i] = random();
    const shape = new BufferGeometry();
    shape.setAttribute("position", new BufferAttribute(position, 3));
    shape.setAttribute("aSeed", new BufferAttribute(seed, 4));
    const paint = new ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: starFragment,
      uniforms: { uTime: commonUniforms.uTime, uPixel: commonUniforms.uPixel, uSince: { value: -1 }, uTint: { value: [...tint] } },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });
    return [shape, paint] as const;
  }, [count, spread, tint]);

  useEffect(() => () => {
    geometry.dispose();
    material.dispose();
  }, [geometry, material]);

  useFrame(() => {
    if (!points.current) return;
    const t = since();
    points.current.visible = t >= 0 && t < 4;
    (points.current.material as ShaderMaterial).uniforms.uSince.value = t;
  });

  return <points ref={points} geometry={geometry} material={material} frustumCulled={false} visible={false} />;
}
