import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { BackSide, BufferAttribute, BufferGeometry, DoubleSide, type Group, ShaderMaterial } from "three";
import { INTRO, progress } from "@/lib/director";
import { festive } from "@/lib/shapes/builder";
import { GIFTS } from "@/lib/shapes/gifts";
import {
  buildForest,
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
    return mix(vec3(0.09, 0.13, 0.31), vec3(0.23, 0.33, 0.62), uDawn);
  }
`;

const skyFragment = /* glsl */ `
  ${horizon}
  void main() {
    vec3 dir = normalize(vWorld - cameraPosition);
    float h = max(0.0, dir.y);
    vec3 top = mix(vec3(0.014, 0.026, 0.1), vec3(0.03, 0.07, 0.25), uDawn);
    vec3 colour = mix(horizonColour(), top, 1.0 - exp(-h * 4.2));
    colour += vec3(0.34, 0.2, 0.1) * exp(-h * 15.0) * (0.12 + 0.55 * uDawn);
    float a = acos(clamp(dot(dir, normalize(uMoonAt - cameraPosition)), -1.0, 1.0));
    float disc = smoothstep(0.043, 0.039, a);
    colour += vec3(0.74, 0.75, 0.78) * disc * (0.35 + 0.45 * uDawn);
    colour += vec3(0.42, 0.47, 0.6) * (exp(-a * 12.0) * 0.42 + exp(-a * 2.6) * 0.14) * (0.35 + 0.65 * uDawn);
    // Gradientda chiziqlar ko‘rinmasligi uchun mayda shovqin
    colour += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 160.0;
    gl_FragColor = vec4(colour * mix(0.7, 1.0, uDim), 1.0);
  }
`;

const lamps = LANTERNS.map(
  ([x, , z]) => `glow += exp(-dot(g - vec2(${x.toFixed(2)}, ${z.toFixed(2)}), g - vec2(${x.toFixed(2)}, ${z.toFixed(2)})) * 0.42);`,
).join("\n    ");

/** Har bir sovg‘a tagidagi qorda o‘z rangidagi yumshoq nur. */
const giftGlow = GIFTS.map(({ at, colour }) => {
  const centre = `vec2(${(TREE[0] + at[0]).toFixed(2)}, ${(TREE[2] + at[2]).toFixed(2)})`;
  const tint = festive[colour].main.map((c) => c.toFixed(2)).join(", ");
  return `near = g - ${centre}; colour_ += vec3(${tint}) * exp(-dot(near, near) * 1.5);`;
}).join("\n    ");

const groundFragment = /* glsl */ `
  ${horizon}
  void main() {
    vec2 g = vWorld.xz;
    vec2 t = g - vec2(${TREE[0].toFixed(1)}, ${TREE[2].toFixed(1)});
    float far = distance(vWorld, cameraPosition);
    float drift = sin(g.x * 0.55 + sin(g.y * 0.4) * 1.3) * 0.5 + 0.5;
    vec3 snow = mix(vec3(0.15, 0.21, 0.42), vec3(0.3, 0.42, 0.74), uDawn);
    snow *= 0.84 + 0.24 * drift;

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
    snow *= 1.0 - shadow * 0.26 * (0.4 + 0.6 * uDawn);

    float glow = 0.0;
    ${lamps}
    snow += vec3(0.62, 0.36, 0.12) * glow * (0.35 + 0.65 * uTreeLit);
    snow += vec3(0.5, 0.31, 0.12) * uTreeLit * exp(-dot(t, t) * 0.055) * (0.9 + 0.1 * sin(uTime * 2.2));
    snow += vec3(0.04, 0.34, 0.18) * uTreeLit * exp(-dot(t, t) * 0.2);
    vec3 colour_ = vec3(0.0);
    vec2 near;
    ${giftGlow}
    snow += colour_ * 0.45 * uTreeLit;

    vec3 colour = mix(snow, horizonColour(), smoothstep(14.0, 52.0, far));
    gl_FragColor = vec4(colour * mix(0.65, 1.0, uDim), 1.0);
  }
`;

const noise = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
`;

/** Qorli tog‘lar: oy tushgan yonbag‘irlar yorug‘, qoyalar ko‘kish. */
const ridgeFragment = /* glsl */ `
  ${horizon}
  ${noise}
  void main() {
    float h = clamp((vWorld.y - ${GROUND.toFixed(1)}) / 11.0, 0.0, 1.0);
    vec2 p = vec2(vWorld.x + vWorld.z, vWorld.y);
    float slope = noise(vec2(p.x * 0.55 + p.y * 0.8, p.y * 0.35)) * 0.65 + noise(vec2(p.x * 1.4 - p.y * 1.1, p.y * 0.8)) * 0.35;
    float snow = smoothstep(0.36, 0.62, slope + h * 0.16);
    vec3 rock = horizonColour() * vec3(0.62, 0.68, 0.82);
    vec3 bright = mix(vec3(0.3, 0.4, 0.66), vec3(0.62, 0.74, 0.98), uDawn);
    vec3 colour = mix(rock, bright, snow * (0.35 + 0.65 * h));
    colour = mix(horizonColour() * 1.05, colour, smoothstep(0.0, 0.42, h));
    gl_FragColor = vec4(colour * mix(0.7, 1.0, uDim), 1.0);
  }
`;

/** Yer bo‘ylab suzadigan yengil tuman. */
const fogFragment = /* glsl */ `
  ${horizon}
  ${noise}
  varying vec2 vPlace;
  void main() {
    float n = noise(vec2(vWorld.x * 0.16 + uTime * 0.05 + vWorld.z, vWorld.y * 0.5)) * 0.6
      + noise(vec2(vWorld.x * 0.4 - uTime * 0.04, vWorld.y * 0.9 + vWorld.z)) * 0.4;
    float a = smoothstep(0.0, 0.22, vPlace.y) * smoothstep(1.0, 0.25, vPlace.y);
    a *= smoothstep(0.0, 0.15, vPlace.x) * smoothstep(1.0, 0.85, vPlace.x);
    gl_FragColor = vec4(mix(horizonColour() * 1.35, vec3(0.62, 0.7, 0.92), 0.35), a * smoothstep(0.2, 0.85, n) * 0.42);
  }
`;

const createFog = () =>
  new ShaderMaterial({
    vertexShader: worldVertex.replace("varying vec3 vWorld;", "varying vec3 vWorld;\n  varying vec2 vPlace;").replace("void main() {", "void main() {\n    vPlace = uv;"),
    fragmentShader: fogFragment,
    uniforms: commonUniforms,
    transparent: true,
    depthWrite: false,
  });

/** Tuman qatlamlari: [z, kenglik, balandlik]. */
const FOG = [
  [-6.8, 44, 2.6],
  [-13, 62, 3.6],
  [-19, 80, 4.6],
] as const;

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
      forest: buildForest(light),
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
      fog: createFog(),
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
          <meshBasicMaterial color="#54281a" side={DoubleSide} toneMapped={false} />
        </mesh>
        <mesh material={materials.ground} rotation-x={-Math.PI / 2} position-z={-25} renderOrder={-5}>
          <planeGeometry args={[180, 120]} />
        </mesh>
        <StarPoints geometry={shapes.mountains} calm={calm} size={0.13} />
        <StarPoints geometry={shapes.village} calm={calm} size={light ? 0.17 : 0.13} />
        <StarPoints geometry={shapes.forest} calm={calm} size={light ? 0.15 : 0.115} />
        {(light ? FOG.slice(1) : FOG).map(([z, width, height]) => (
          <mesh key={z} material={materials.fog} position={[0, height / 2 - 0.1, z]} renderOrder={5}>
            <planeGeometry args={[width, height]} />
          </mesh>
        ))}
        <StarPoints geometry={shapes.glitter} calm={calm} size={0.05} />
      </group>
    </>
  );
}
