import { AdditiveBlending, ShaderMaterial, Vector3 } from "three";

export const FOV = 45;

/** Yer sathi: archa, sovg‘alar, uylar shu balandlikda turadi. */
export const GROUND = -2;
export const TREE = [0, GROUND, -2] as const;
export const MOON = new Vector3(-49, 21, -62);

/** Kadr orasidagi vaqt. Harakat kamaytirilgan bo‘lsa, holat birdaniga oxiriga yetadi. */
export const step = (delta: number, calm: boolean) => (calm ? 60 : Math.min(delta, 0.05));

/** Hamma yulduzchalar uchun umumiy qiymatlar: vaqt, piksel o‘lchami va xiralik. */
const common = {
  uTime: { value: 0 },
  uPixel: { value: 800 },
  uDim: { value: 1 },
  uMoon: { value: MOON.clone().normalize() },
  /** Oyning sahnadagi joyi: tor ekranda markazga yaqinroq turadi. */
  uMoonAt: { value: MOON.clone() },
  /** Osmonning yorishuvi va archa chiroqlarining yerga tushgan nuri. */
  uDawn: { value: 0 },
  uTreeLit: { value: 0 },
};

export const commonUniforms = common;

export function tickStars(dt: number, height: number, dpr: number, dim: number) {
  common.uTime.value += dt;
  common.uPixel.value = (height * dpr) / (2 * Math.tan((FOV * Math.PI) / 360));
  common.uDim.value = dim;
}

export function setMood(dawn: number, treeLit: number, aspect: number) {
  common.uDawn.value = dawn;
  common.uTreeLit.value = treeLit;
  common.uMoonAt.value.x = MOON.x * Math.min(1.25, Math.max(0.2, aspect / 1.777));
}

/** Zarracha ko‘rinishi: yorqin yadro, yumshoq nur va to‘rt qirrali yaltirash. */
export const starFragment = /* glsl */ `
  varying vec4 vColour;
  varying float vSoft;
  void main() {
    vec2 q = gl_PointCoord - 0.5;
    float d = length(q) * 2.0;
    float fade = max(0.0, 1.0 - d);
    float flare = max(0.0, 1.0 - abs(q.x * q.y) * 260.0) * fade * sqrt(fade);
    float star = fade * fade * 0.4 + smoothstep(0.36, 0.08, d) + flare * 0.45;
    float soft = fade * fade * fade;
    gl_FragColor = vec4(vColour.rgb, vColour.a * mix(star, soft, vSoft));
  }
`;

const vertex = /* glsl */ `
  attribute vec3 aColour;
  attribute vec4 aMeta;
  attribute vec2 aLimb;
  uniform float uTime, uPixel, uDim, uBuild, uLit, uSize;
  uniform vec3 uMoon;
  varying vec4 vColour;
  varying float vSoft;

  void main() {
    float seed = aMeta.x;
    float order = aMeta.y;
    float kind = aMeta.z;
    vec3 p = position;

    // Kiyiklarning yugurishi
    float gait = uTime * 6.5 + aLimb.x;
    p.x += sin(gait) * aLimb.y * 0.5;
    p.y += max(0.0, cos(gait)) * aLimb.y * 0.22;

    // Tarqoq yulduzlardan shaklga yig‘ilish
    float t = clamp(uBuild * 1.6 - order * 0.6, 0.0, 1.0);
    float away = (1.0 - t) * (1.0 - t);
    vec3 dir = normalize(fract(vec3(seed * 17.13, seed * 91.7, seed * 53.1)) - 0.499);
    p += dir * away * (3.0 + seed * 5.0);
    float turn = away * 2.4;
    p.xz = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p.xz;

    vec4 world = modelMatrix * vec4(p, 1.0);
    vec4 view = viewMatrix * world;
    vec3 n = mat3(modelMatrix) * normal;
    float hasNormal = step(0.0001, dot(n, n));
    n = normalize(n + vec3(0.0, 1e-5, 0.0));
    float facing = dot(n, normalize(cameraPosition - world.xyz));
    float seen = mix(1.0, mix(0.05, 1.0, smoothstep(-0.2, 0.3, facing)), hasNormal);
    float rim = pow(1.0 - abs(facing), 3.0) * 0.5;
    float light = mix(1.0, 0.3 + 0.75 * max(0.0, dot(n, uMoon)) + 0.25 * max(0.0, facing) + rim, hasNormal);

    float on = smoothstep(order, order + 0.07, uLit * 1.08);
    float glow = 1.0;
    float size = aMeta.w;
    vSoft = 0.0;
    float beat = 0.5 + 0.5 * sin(uTime * (1.2 + seed * 2.5) + seed * 60.0);
    if (kind < 0.5) {
      glow = light * mix(0.22, 1.0, on) * (0.82 + 0.36 * beat);
    } else if (kind < 1.5) {
      glow = mix(0.1, 1.5, on) * (0.6 + 0.4 * beat);
      size *= mix(0.5, 1.0, on) * (0.85 + 0.3 * beat);
    } else if (kind < 2.5) {
      float flash = pow(beat, 6.0);
      glow = mix(0.15, 1.0, on) * (0.25 + 1.5 * flash);
      size *= 0.6 + flash;
    } else {
      glow = mix(0.0, 0.92 + 0.08 * sin(uTime * 5.0 + seed * 40.0), on);
      vSoft = 1.0;
    }

    vColour = vec4(aColour, glow * seen * uDim * smoothstep(0.0, 0.35, t));
    gl_Position = projectionMatrix * view;
    float px = size * uSize * uPixel / max(0.1, -view.z);
    // Juda uzoqdagi zarra pikseldan kichraymaydi, uning o‘rniga xiralashadi.
    vColour.a *= clamp(px / 1.6, 0.25, 1.0);
    gl_PointSize = clamp(px, 1.6, 900.0);
  }
`;

export const createStarMaterial = (size: number, build: number, lit: number) =>
  new ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: starFragment,
    uniforms: {
      ...common,
      uBuild: { value: build },
      uLit: { value: lit },
      uSize: { value: size },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
