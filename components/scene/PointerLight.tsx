import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { AdditiveBlending, MathUtils, type Group } from "three";
import { readPointer } from "@/lib/sceneInput";
import { step, useViewWidth, VIEW_HEIGHT } from "./shared";

const vertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const fragment = /* glsl */ `
  varying vec2 vUv;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float glow = pow(max(0.0, 1.0 - d), 2.4);
    vec3 colour = mix(vec3(0.42, 0.2, 0.72), vec3(0.95, 0.74, 0.5), glow);
    gl_FragColor = vec4(colour, glow * 0.46);
  }
`;

/** Ko‘rsatkich yoki barmoqqa ergashadigan yumshoq nur. */
export function PointerLight({ calm }: { calm: boolean }) {
  const group = useRef<Group>(null);
  const viewWidth = useViewWidth();

  useFrame(({ clock }, delta) => {
    if (!group.current) return;
    const dt = step(delta, calm);
    const pointer = readPointer();
    const drift = calm ? 0 : clock.elapsedTime * 0.25;
    const x = calm ? 0 : pointer.x * viewWidth * 0.5 + Math.cos(drift) * 0.5;
    const y = calm ? 0.8 : pointer.y * VIEW_HEIGHT * 0.5 + Math.sin(drift * 1.3) * 0.4;
    group.current.position.x = MathUtils.damp(group.current.position.x, x, 3, dt);
    group.current.position.y = MathUtils.damp(group.current.position.y, y, 3, dt);
  });

  return (
    <group ref={group}>
      <mesh position={[0, 0, -5]}>
        <planeGeometry args={[13, 13]} />
        <shaderMaterial
          vertexShader={vertex}
          fragmentShader={fragment}
          transparent
          depthWrite={false}
          blending={AdditiveBlending}
        />
      </mesh>
    </group>
  );
}
