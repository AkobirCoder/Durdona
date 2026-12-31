import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { BackSide, BufferAttribute, BufferGeometry, DoubleSide, type Group, ShaderMaterial } from "three";
import { INTRO, progress } from "@/lib/director";
import {
  buildGlitter,
  buildMoon,
  buildMountains,
  buildRidgeSilhouettes,
  buildStars,
  buildVillage,
  HOUSES,
  LANTERNS,
  ROOF,
} from "@/lib/shapes/world";
import { StarPoints } from "./StarPoints";
import { commonUniforms, GROUND, TREE } from "./shared";

const worldVertex = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

/** Ufq rangi osmon, tog‘ va yerda bir xil bo‘lishi uchun bitta joyda. */
const horizon = /* glsl */ `
  uniform float uDawn, uTreeLit, uDim, uTime;
  uniform vec3 uMoonAt;
  varying vec3 vWorld;
  vec3 horizonColour() {
    return mix(vec3(0.05, 0.075, 0.17), vec3(0.13, 0.18, 0.36), uDawn);
  }
`;

const skyFragment = /* glsl */ `
  ${horizon}
  void main() {
    vec3 dir = normalize(vWorld - cameraPosition);
    float h = max(0.0, dir.y);
    vec3 top = mix(vec3(0.008, 0.013, 0.045), vec3(0.018, 0.035, 0.12), uDawn);
    vec3 colour = mix(horizonColour(), top, 1.0 - exp(-h * 4.2));
    colour += vec3(0.34, 0.2, 0.1) * exp(-h * 15.0) * (0.12 + 0.55 * uDawn);
    float a = acos(clamp(dot(dir, normalize(uMoonAt - cameraPosition)), -1.0, 1.0));
    float disc = smoothstep(0.043, 0.039, a);
    colour += vec3(0.74, 0.75, 0.78) * disc * (0.35 + 0.45 * uDawn);
    colour += vec3(0.42, 0.47, 0.6) * (exp(-a * 12.0) * 0.42 + exp(-a * 2.6) * 0.14) * (0.35 + 0.65 * uDawn);
    // Gradientda chiziqlar ko‘rinmasligi uchun mayda shovqin
    colour += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 160.0;
    gl_FragColor = vec4(colour * mix(0.55, 1.0, uDim), 1.0);
  }
`;

const lamps = LANTERNS.map(
  ([x, , z]) => `glow += exp(-dot(g - vec2(${x.toFixed(2)}, ${z.toFixed(2)}), g - vec2(${x.toFixed(2)}, ${z.toFixed(2)})) * 0.42);`,
).join("\n    ");

const groundFragment = /* glsl */ `
  ${horizon}
  void main() {
    vec2 g = vWorld.xz;
    vec2 t = g - vec2(${TREE[0].toFixed(1)}, ${TREE[2].toFixed(1)});
    float far = distance(vWorld, cameraPosition);
    float drift = sin(g.x * 0.55 + sin(g.y * 0.4) * 1.3) * 0.5 + 0.5;
    vec3 snow = mix(vec3(0.055, 0.08, 0.17), vec3(0.1, 0.15, 0.3), uDawn);
    snow *= 0.82 + 0.3 * drift;

    // Oy nurining qordagi yo‘li
    vec2 toMoon = normalize(uMoonAt.xz - cameraPosition.xz);
    vec2 fromEye = g - cameraPosition.xz;
    float side = abs(fromEye.x * toMoon.y - fromEye.y * toMoon.x) / (1.0 + length(fromEye) * 0.22);
    snow += vec3(0.14, 0.18, 0.3) * exp(-side * side * 1.4) * (0.2 + 0.8 * uDawn);

    // Archaning oydan tushgan uzun, yumshoq soyasi
    vec2 along = vec2(0.55, 0.835);
    float u = dot(t, along);
    float v = abs(t.x * along.y - t.y * along.x);
    float width = 1.8 * (1.0 - u / 13.0);
    float blur = 0.25 + max(0.0, u) * 0.09;
    float shadow = smoothstep(width + blur, width - blur, v) * smoothstep(-0.6, 0.4, u) * smoothstep(13.0, 8.0, u);
    snow *= 1.0 - shadow * 0.5 * (0.4 + 0.6 * uDawn);
    snow *= 1.0 - 0.6 * exp(-dot(t, t) * 0.32);

    float glow = 0.0;
    ${lamps}
    snow += vec3(0.62, 0.36, 0.12) * glow * (0.35 + 0.65 * uTreeLit);
    snow += vec3(0.5, 0.31, 0.12) * uTreeLit * exp(-dot(t, t) * 0.055) * (0.9 + 0.1 * sin(uTime * 2.2));

    vec3 colour = mix(snow, horizonColour(), smoothstep(14.0, 52.0, far));
    gl_FragColor = vec4(colour * mix(0.45, 1.0, uDim), 1.0);
  }
`;

const ridgeFragment = /* glsl */ `
  ${horizon}
  void main() {
    float h = clamp((vWorld.y - ${GROUND.toFixed(1)}) / 11.0, 0.0, 1.0);
    vec3 colour = mix(horizonColour() * 0.95, horizonColour() * 0.5, h);
    colour += vec3(0.05, 0.07, 0.12) * h * uDawn;
    gl_FragColor = vec4(colour * mix(0.5, 1.0, uDim), 1.0);
  }
`;

const createBackdrop = (fragmentShader: string, sky = false) =>
  new ShaderMaterial({
    vertexShader: worldVertex,
    fragmentShader,
    uniforms: commonUniforms,
    side: sky ? BackSide : DoubleSide,
    depthWrite: !sky,
  });

/** Uylarning ichi: orqadagi yulduzchalar devordan ko‘rinib qolmaydi. */
function buildHouseFills() {
  const values: number[] = [];
  for (const { at, size, turn } of HOUSES) {
    const [w, h, d] = size;
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    const put = (x: number, y: number, z: number) =>
      [at[0] + x * cos + z * sin, y, at[2] - x * sin + z * cos] as const;
    const quad = (...c: (readonly [number, number, number])[]) =>
      values.push(...c[0], ...c[1], ...c[2], ...c[0], ...c[2], ...c[3]);
    const x = (w / 2) * 0.97;
    const z = (d / 2) * 0.97;
    for (const s of [-1, 1]) {
      quad(put(-x, 0, z * s), put(x, 0, z * s), put(x, h, z * s), put(-x, h, z * s));
      quad(put(x * s, 0, -z), put(x * s, 0, z), put(x * s, h, z), put(x * s, h, -z));
      const rx = x * 1.1;
      const top = h + h * ROOF * 0.97;
      quad(put(-rx, h, z * 1.12 * s), put(rx, h, z * 1.12 * s), put(rx, top, 0), put(-rx, top, 0));
      quad(put(rx * s, h, -z * 1.12), put(rx * s, h, z * 1.12), put(rx * s, top, 0), put(rx * s, top, 0));
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(values), 3));
  return geometry;
}

interface Props {
  calm: boolean;
  light: boolean;
}

/** Osmon, oy, tog‘lar, qishloq va qorli yer. */
export function Landscape({ calm, light }: Props) {
  const moon = useRef<Group>(null);
  const shapes = useMemo(
    () => ({
      moon: buildMoon(light),
      stars: buildStars(light),
      mountains: buildMountains(light),
      village: buildVillage(light),
      glitter: buildGlitter(light),
      ridges: buildRidgeSilhouettes(),
      houses: buildHouseFills(),
    }),
    [light],
  );
  const materials = useMemo(
    () => ({
      sky: createBackdrop(skyFragment, true),
      ground: createBackdrop(groundFragment),
      ridge: createBackdrop(ridgeFragment),
    }),
    [],
  );

  useEffect(
    () => () => {
      shapes.ridges.dispose();
      shapes.houses.dispose();
    },
    [shapes],
  );
  useEffect(() => () => Object.values(materials).forEach((material) => material.dispose()), [materials]);

  useFrame(() => {
    moon.current?.position.copy(commonUniforms.uMoonAt.value);
  });

  const waking = () => (calm ? 1 : 0.62 + 0.38 * progress(INTRO.sky));

  return (
    <>
      <mesh material={materials.sky} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[120, 32, 20]} />
      </mesh>
      <StarPoints geometry={shapes.stars} calm={calm} size={0.42} />
      <group ref={moon}>
        <StarPoints geometry={shapes.moon} calm={calm} size={0.2} lit={waking} />
      </group>
      <group position-y={GROUND}>
        <mesh geometry={shapes.ridges} material={materials.ridge} renderOrder={-5} />
        <mesh geometry={shapes.houses} renderOrder={-5}>
          <meshBasicMaterial color="#1a1322" side={DoubleSide} toneMapped={false} />
        </mesh>
        <mesh material={materials.ground} rotation-x={-Math.PI / 2} position-z={-25} renderOrder={-5}>
          <planeGeometry args={[180, 120]} />
        </mesh>
        <StarPoints geometry={shapes.mountains} calm={calm} size={0.16} />
        <StarPoints geometry={shapes.village} calm={calm} size={0.075} />
        <StarPoints geometry={shapes.glitter} calm={calm} size={0.05} />
      </group>
    </>
  );
}
