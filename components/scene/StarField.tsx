import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { AdditiveBlending, type ShaderMaterial } from "three";
import { seededRandom } from "@/lib/random";
import { colours, dotFragment } from "./shared";

const vertex = /* glsl */ `
  uniform float uTime;
  uniform float uPixel;
  attribute vec3 aColour;
  attribute vec2 aStar; // o‘lcham, miltillash fazasi
  varying vec4 vColour;
  void main() {
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * view;
    gl_PointSize = clamp(aStar.x * uPixel * 70.0 / max(0.5, -view.z), 2.0 * uPixel, 26.0 * uPixel);
    float twinkle = 0.62 + 0.38 * sin(uTime * (0.6 + fract(aStar.y) * 1.4) + aStar.y);
    float far = smoothstep(85.0, 25.0, -view.z);
    float near = smoothstep(0.6, 4.0, -view.z);
    vColour = vec4(aColour, min(1.0, twinkle * 1.25) * far * near);
  }
`;

export function StarField({ count, calm }: { count: number; calm: boolean }) {
  const material = useRef<ShaderMaterial>(null);
  const stars = useMemo(() => {
    const random = seededRandom(2027);
    const position = new Float32Array(count * 3);
    const colour = new Float32Array(count * 3);
    const star = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      // Markaziy yo‘lak bo‘sh: kamera yulduzga urilib ketmaydi.
      const angle = random() * Math.PI * 2;
      const radius = 1.8 + Math.pow(random(), 1.1) * 30;
      position.set([Math.cos(angle) * radius, Math.sin(angle) * radius * 0.8, -45 + random() * 112], i * 3);
      const pick = random();
      colour.set(pick < 0.4 ? colours.champagne : pick < 0.68 ? colours.violet : colours.white, i * 3);
      star.set([0.7 + Math.pow(random(), 5) * 3.6, random() * 60], i * 2);
    }
    return { position, colour, star };
  }, [count]);
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uPixel: { value: 1 } }), []);

  useFrame(({ clock, viewport }) => {
    if (!material.current) return;
    material.current.uniforms.uTime.value = calm ? 0 : clock.elapsedTime;
    material.current.uniforms.uPixel.value = viewport.dpr;
  });

  return (
    <points frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[stars.position, 3]} />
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
