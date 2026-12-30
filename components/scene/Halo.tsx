import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import { AdditiveBlending, Color, MathUtils, type Group, type ShaderMaterial } from "three";
import { seededRandom } from "@/lib/random";
import { readPortraitRect } from "@/lib/sceneInput";
import type { Phase } from "../Experience";
import { colours, dotFragment, step, VIEW_HEIGHT } from "./shared";

const rings = [
  { tilt: [1.24, 0.3, 0], size: 1.04, tube: 0.0042, speed: 0.11, colour: "#f0d6a2" },
  { tilt: [1.02, -0.5, 0.35], size: 1.17, tube: 0.0034, speed: -0.08, colour: "#c9a2ff" },
  { tilt: [1.4, 0.62, -0.3], size: 1.34, tube: 0.003, speed: 0.06, colour: "#ffe9c4" },
] as const;

const ringVertex = /* glsl */ `
  varying float vAngle;
  varying float vFacing;
  void main() {
    vAngle = uv.x;
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    vFacing = abs(dot(normalize(normalMatrix * normal), normalize(-view.xyz)));
    gl_Position = projectionMatrix * view;
  }
`;

// Halqa bir tekis chiziq emas: yorqin nuqta ortidan so‘nib boruvchi iz qoldiradi.
const ringFragment = /* glsl */ `
  uniform vec3 uColour;
  uniform float uOpacity;
  uniform float uDirection;
  varying float vAngle;
  varying float vFacing;
  void main() {
    float along = uDirection > 0.0 ? vAngle : 1.0 - vAngle;
    float trail = 0.1 + 0.9 * pow(along, 3.5);
    gl_FragColor = vec4(uColour, uOpacity * trail * vFacing * vFacing);
    #include <colorspace_fragment>
  }
`;

const dustVertex = /* glsl */ `
  uniform float uPixel;
  uniform float uOpacity;
  attribute vec3 aColour;
  attribute float aSize;
  varying vec4 vColour;
  void main() {
    vec4 view = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * view;
    gl_PointSize = aSize * uPixel * 10.0 / max(1.0, -view.z);
    vColour = vec4(aColour, uOpacity);
  }
`;

interface Props {
  phase: Phase;
  calm: boolean;
  light: boolean;
}

/** Portret atrofida aylanuvchi uchta halqa va oltin chang. Portretning joyi DOM’dan olinadi. */
export function Halo({ phase, calm, light }: Props) {
  const root = useRef<Group>(null);
  const spinners = useRef<(Group | null)[]>([]);
  const materials = useRef<(ShaderMaterial | null)[]>([]);
  const dustMaterial = useRef<ShaderMaterial>(null);
  const shown = useRef(0);
  const spread = useRef(0.6);

  const dust = useMemo(() => {
    const count = light ? 420 : 1100;
    const random = seededRandom(31);
    const position = new Float32Array(count * 3);
    const colour = new Float32Array(count * 3);
    const size = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const angle = random() * Math.PI * 2;
      const radius = 1.02 + (random() + random() - 1) * 0.16;
      position.set([Math.cos(angle) * radius, Math.sin(angle) * radius, (random() - 0.5) * 0.09], i * 3);
      colour.set(random() < 0.7 ? colours.champagne : colours.violet, i * 3);
      size[i] = 1.6 + Math.pow(random(), 4) * 6;
    }
    return { position, colour, size };
  }, [light]);
  const ringUniforms = useMemo(
    () =>
      rings.map((ring) => ({
        uColour: { value: new Color(ring.colour) },
        uOpacity: { value: 0 },
        uDirection: { value: Math.sign(ring.speed) },
      })),
    [],
  );
  const head = useMemo(
    () => ({ position: new Float32Array(3), colour: new Float32Array(colours.champagne), size: new Float32Array([26]) }),
    [],
  );
  const uniforms = useMemo(() => ({ uPixel: { value: 1 }, uOpacity: { value: 0 } }), []);

  useFrame(({ size, viewport }, delta) => {
    if (!root.current) return;
    const dt = step(delta, calm);
    const rect = readPortraitRect();
    const unit = VIEW_HEIGHT / size.height;
    const radius = (Math.hypot(rect.width, rect.height) / 2) * unit;

    shown.current = MathUtils.damp(shown.current, phase === "intro" ? 0 : phase === "finale" ? 0 : 1, 1.6, dt);
    spread.current = MathUtils.damp(spread.current, phase === "intro" ? 0.6 : phase === "finale" ? 1.7 : 1, 1.8, dt);

    root.current.visible = radius > 0.1 && shown.current > 0.01;
    root.current.position.set(
      (rect.x + rect.width / 2 - size.width / 2) * unit,
      -(rect.y + rect.height / 2 - size.height / 2) * unit,
      -0.6,
    );
    root.current.scale.setScalar(Math.max(0.001, radius * spread.current));

    spinners.current.forEach((spinner, i) => {
      if (spinner && !calm) spinner.rotation.z += dt * (rings[i % rings.length].speed + 0.02);
    });
    materials.current.forEach((material) => {
      if (material) material.uniforms.uOpacity.value = shown.current * 0.8;
    });
    if (dustMaterial.current) {
      dustMaterial.current.uniforms.uPixel.value = viewport.dpr;
      dustMaterial.current.uniforms.uOpacity.value = shown.current * 0.6;
    }
  });

  return (
    <group ref={root} visible={false}>
      {rings.map((ring, i) => (
        <group key={ring.colour} rotation={[...ring.tilt]}>
          <group ref={(node) => void (spinners.current[i] = node)}>
            <mesh scale={ring.size}>
              <torusGeometry args={[1, ring.tube, 8, light ? 120 : 220]} />
              <shaderMaterial
                ref={(node) => void (materials.current[i] = node)}
                uniforms={ringUniforms[i]}
                vertexShader={ringVertex}
                fragmentShader={ringFragment}
                transparent
                depthWrite={false}
                blending={AdditiveBlending}
              />
            </mesh>
            {/* Halqa bo‘ylab aylanib yuradigan yorqin nuqta */}
            <points position={[ring.size, 0, 0]} frustumCulled={false}>
              <bufferGeometry>
                <bufferAttribute attach="attributes-position" args={[head.position, 3]} />
                <bufferAttribute attach="attributes-aColour" args={[head.colour, 3]} />
                <bufferAttribute attach="attributes-aSize" args={[head.size, 1]} />
              </bufferGeometry>
              <shaderMaterial
                uniforms={uniforms}
                vertexShader={dustVertex}
                fragmentShader={dotFragment}
                transparent
                depthWrite={false}
                blending={AdditiveBlending}
              />
            </points>
          </group>
        </group>
      ))}
      <group rotation={[1.24, 0.3, 0]}>
        <group ref={(node) => void (spinners.current[rings.length] = node)}>
          <points frustumCulled={false}>
            <bufferGeometry>
              <bufferAttribute attach="attributes-position" args={[dust.position, 3]} />
              <bufferAttribute attach="attributes-aColour" args={[dust.colour, 3]} />
              <bufferAttribute attach="attributes-aSize" args={[dust.size, 1]} />
            </bufferGeometry>
            <shaderMaterial
              ref={dustMaterial}
              uniforms={uniforms}
              vertexShader={dustVertex}
              fragmentShader={dotFragment}
              transparent
              depthWrite={false}
              blending={AdditiveBlending}
            />
          </points>
        </group>
      </group>
    </group>
  );
}
