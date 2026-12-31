import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  type Group,
  type Points,
  ShaderMaterial,
  Vector3,
} from "three";
import { INTRO, introTime, isHeld, now, progress } from "@/lib/director";
import { buildSleigh } from "@/lib/shapes/sleigh";
import { StarPoints } from "./StarPoints";
import { commonUniforms, starFragment } from "./shared";

const curve = (...points: [number, number, number][]) =>
  new CatmullRomCurve3(points.map((point) => new Vector3(...point)), false, "centripetal");

/** Kirishdagi parvoz: archa oldidan yonlama o‘tib, osmonga ko‘tariladi. */
const INTRO_PATH = curve([-7, 4.4, 1], [-3, 2.8, 2.8], [2.4, 2.7, 3], [7.5, 4.4, 0], [11, 9, -16], [15, 20, -58]);
/** Keyinroq vaqti-vaqti bilan archa ortidan uchib o‘tadi. */
const PASS_PATH = curve([-26, 5, -15], [0, 6.6, -10], [26, 8.5, -16]);
const PASS = { every: 26, wait: 9, lasts: 10 };

const TRAIL = 700;
const LIFE = 3.4;

const trailVertex = /* glsl */ `
  attribute vec2 aBirth;
  uniform float uTime, uPixel, uDim;
  varying vec4 vColour;
  varying float vSoft;
  void main() {
    float age = (uTime - aBirth.x) / ${LIFE.toFixed(1)};
    float seed = aBirth.y;
    float alive = step(0.0, age) * step(age, 1.0);
    vec3 p = position;
    vec3 dir = fract(vec3(seed * 13.7, seed * 71.3, seed * 37.9)) - 0.5;
    p += dir * age * 1.3;
    p.y -= age * age * 0.9;
    vec4 view = viewMatrix * vec4(p, 1.0);
    float flash = 0.55 + 0.45 * sin(uTime * (5.0 + seed * 7.0) + seed * 50.0);
    vColour = vec4(mix(vec3(1.0, 0.9, 0.62), vec3(1.0, 0.56, 0.2), age), alive * (1.0 - age) * flash * uDim);
    vSoft = 0.0;
    gl_Position = projectionMatrix * view;
    gl_PointSize = alive * clamp((0.07 + seed * 0.1) * uPixel / max(0.1, -view.z), 1.6, 60.0);
  }
`;

const createTrail = () => ({
  geometry: new BufferGeometry()
    .setAttribute("position", new BufferAttribute(new Float32Array(TRAIL * 3), 3))
    .setAttribute("aBirth", new BufferAttribute(new Float32Array(TRAIL * 2).fill(-100), 2)),
  material: new ShaderMaterial({
    vertexShader: trailVertex,
    fragmentShader: starFragment,
    uniforms: commonUniforms,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  }),
});

const place = new Vector3();
const ahead = new Vector3();

interface Props {
  calm: boolean;
  light: boolean;
}

/** Qorbobo, chanasi va bug‘ulari; ortidan yulduz changi to‘kiladi. */
export function SantaSleigh({ calm, light }: Props) {
  const sleigh = useRef<Group>(null);
  const trail = useRef<Points>(null);
  const flight = useRef({ build: calm ? 1 : 0, clock: 0, overSince: -1, next: 0, debt: 0 });
  const geometry = useMemo(() => buildSleigh(light), [light]);
  const dust = useMemo(createTrail, []);

  useEffect(
    () => () => {
      dust.geometry.dispose();
      dust.material.dispose();
    },
    [dust],
  );

  useFrame(({ size }, delta) => {
    const group = sleigh.current;
    const state = flight.current;
    if (!group || isHeld()) return;
    // Tor ekranda parvoz yo‘li ham torayadi, chana kadrdan chiqib ketmaydi.
    const narrow = Math.min(1, Math.max(0.34, size.width / size.height / 1.6));

    if (calm) {
      group.position.set(3.4 * narrow, 5.4, -9);
      group.rotation.set(0, 0.35, 0.12);
      group.scale.setScalar(0.42 * Math.max(0.6, narrow));
      return;
    }

    // Kirish parvoz tugamasidan yakunlansa, chana yo‘lini oxirigacha uchib o‘tadi.
    const intro = introTime();
    const flying = state.clock > INTRO.sleighFlight[0] && state.clock < INTRO.sleighFlight[1];
    const t = intro >= INTRO.end && flying ? state.clock + Math.min(delta, 0.05) : intro;
    state.clock = t;
    let u = 0;
    let path = INTRO_PATH;
    let scale = 0.74 * Math.max(0.6, narrow);
    if (t < INTRO.sleighFlight[1]) {
      state.overSince = -1;
      const p = progress(INTRO.sleighFlight, t);
      // Yumshoq qo‘zg‘aladi, kadr oldida sekin suzadi, keyin tezlashib uzoqlashadi.
      const q = p >= 1 ? 1 : Math.min(1, (p - 0.08 * (1 - Math.exp(-p / 0.08))) / 0.92);
      u = 0.27 * q + 0.73 * Math.max(0, (q - 0.52) / 0.48) ** 2;
      state.build = u >= 1 ? 0 : progress(INTRO.sleighBuild, t);
    } else {
      if (state.overSince < 0) state.overSince = now();
      const p = ((now() - state.overSince) % PASS.every) - PASS.wait;
      u = p / PASS.lasts;
      state.build = u > 0 && u < 1 ? 1 : 0;
      path = PASS_PATH;
      scale = 1;
    }
    // Tarqalayotgan paytda joyida qoladi, sakramaydi.
    if (state.build === 0) return;

    path.getPointAt(u, place);
    path.getPointAt(Math.min(1, u + 0.01), ahead);
    if (u > 0.985) ahead.copy(place).add(path.getTangentAt(1));
    place.x *= narrow;
    ahead.x *= narrow;
    ahead.sub(place).normalize();
    const time = now();
    group.position.copy(place);
    group.position.y += Math.sin(time * 1.6) * 0.12;
    group.rotation.set(Math.sin(time * 0.9) * 0.05, Math.atan2(-ahead.z, ahead.x), Math.asin(ahead.y) * 0.85);
    group.scale.setScalar(scale);

    const points = trail.current;
    if (!points || (u <= 0 && state.build < 0.9)) return;
    const position = points.geometry.getAttribute("position") as BufferAttribute;
    const birth = points.geometry.getAttribute("aBirth") as BufferAttribute;
    state.debt += Math.min(delta, 0.05) * (light ? 90 : 190);
    for (; state.debt >= 1; state.debt--) {
      const back = (Math.random() * 3 - 1.4) * scale;
      const spread = 0.7 * scale;
      position.setXYZ(
        state.next,
        group.position.x + ahead.x * back + (Math.random() - 0.5) * spread,
        group.position.y + ahead.y * back - 0.8 * scale + (Math.random() - 0.5) * spread * 0.6,
        group.position.z + ahead.z * back + (Math.random() - 0.5) * spread,
      );
      birth.setXY(state.next, commonUniforms.uTime.value, Math.random());
      state.next = (state.next + 1) % TRAIL;
    }
    position.needsUpdate = true;
    birth.needsUpdate = true;
  });

  return (
    <>
      <group ref={sleigh} rotation-order="YZX">
        <StarPoints geometry={geometry} calm={calm} size={light ? 0.072 : 0.058} build={() => flight.current.build} />
      </group>
      <points ref={trail} geometry={dust.geometry} material={dust.material} frustumCulled={false} />
    </>
  );
}
