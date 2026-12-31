import { AdditiveBlending, ShaderMaterial, Vector3 } from "three";

export const FOV = 45;

/** Yer sathi: archa, sovg‘alar, uylar shu balandlikda turadi. */
export const GROUND = -2;
export const TREE = [0, GROUND, -2] as const;
/** Uchib turgan maktubning archaga nisbatan o‘rni. */
export const ENVELOPE = [2.05, 2.05, 1.9] as const;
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
  common.uMoonAt.value.x = MOON.x * Math.min(1, Math.max(0.2, aspect / 1.777));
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

/** Shakl sirtidagi zarra: yoritilgan mayda munchoq. Orqasidagini to‘sadi, shuning uchun hajm ko‘rinadi. */
const beadFragment = /* glsl */ `
  varying vec4 vColour;
  varying float vSoft;
  void main() {
    vec2 q = gl_PointCoord - 0.5;
    float d = dot(q, q) * 4.0;
    if (d > 1.0) discard;
    vec2 h = q - vec2(-0.13, -0.15);
    float shine = smoothstep(0.045, 0.0, dot(h, h)) * vSoft;
    gl_FragColor = vec4(vColour.rgb * (1.14 - 0.5 * d) + shine * (0.22 + vColour.rgb * 0.35), 1.0);
  }
`;

const vertex = /* glsl */ `
  attribute vec3 aColour;
  attribute vec4 aMeta;
  attribute vec2 aLimb;
  uniform float uTime, uPixel, uDim, uBuild, uLit, uSize, uDust, uBoost;
  uniform vec3 uMoon;
  varying vec4 vColour;
  varying float vSoft;

  const vec3 KEY = vec3(-0.41, 0.62, 0.67);
  const vec3 GOLD = vec3(1.0, 0.74, 0.32);
  const vec3 HAZE = vec3(0.15, 0.23, 0.46);

  void main() {
    float seed = aMeta.x;
    float order = aMeta.y;
    float kind = aMeta.z;
    vec3 p = position;

    // Kiyiklarning yugurishi
    float gait = uTime * 6.5 + aLimb.x;
    p.x += sin(gait) * aLimb.y * 0.5;
    p.y += max(0.0, cos(gait)) * aLimb.y * 0.22;

    // Havodagi tarqoq zarralardan navbat bilan shaklga yig‘ilish
    float t = clamp(uBuild * 2.5 - order * 1.5, 0.0, 1.0);
    float away = (1.0 - t) * (1.0 - t);
    vec3 dir = normalize(fract(vec3(seed * 17.13, seed * 91.7, seed * 53.1)) - 0.499);
    dir.y = abs(dir.y);
    p += dir * away * (2.0 + seed * 4.5);
    float turn = away * 2.4;
    p.xz = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p.xz;
    p += away * 0.35 * sin(uTime * vec3(0.5, 0.7, 0.6) + seed * vec3(40.0, 70.0, 90.0));

    vec4 world = modelMatrix * vec4(p, 1.0);
    vec4 view = viewMatrix * world;
    vec3 n = mat3(modelMatrix) * normal;
    float hasNormal = step(0.0001, dot(n, n));
    n = normalize(n + vec3(0.0, 1e-5, 0.0));
    float facing = dot(n, normalize(cameraPosition - world.xyz));
    float rim = pow(1.0 - abs(facing), 3.0) * 0.5;
    float moon = max(0.0, dot(n, uMoon));

    float on = smoothstep(order, order + 0.07, uLit * 1.08);
    float beat = 0.5 + 0.5 * sin(uTime * (1.2 + seed * 2.5) + seed * 60.0);
    float size = aMeta.w;
    vec3 colour = mix(GOLD, aColour, smoothstep(0.35, 0.95, t));
    // Hali yig‘ilmagan zarralarning bir qismi oltin chang bo‘lib suzadi.
    float dust = uDust * step(fract(seed * 7.7), 0.4) * (0.35 + 0.65 * beat);
    float shown = max(smoothstep(0.0, 0.35, t), dust);

  #ifdef SOLID
    float light = mix(1.0, 0.56 + 0.62 * max(0.0, dot(n, KEY)) + 0.22 * moon + rim * 0.5, hasNormal);
    float glow = light * mix(0.62, 1.0, on) * (0.93 + 0.14 * beat) * uBoost * mix(1.0, uDim, 0.6);
    size *= shown;
    float px = size * uSize * uPixel / max(0.1, -view.z);
    float haze = 1.0 - exp(-max(0.0, -view.z - 13.0) * 0.022);
    vColour = vec4(mix(colour * glow, HAZE, haze * 0.8), 1.0);
    vSoft = smoothstep(3.0, 7.0, px);
    gl_Position = projectionMatrix * view;
    if (shown < 0.02) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = clamp(px, 1.5, 200.0);
  #else
    float seen = mix(1.0, mix(0.05, 1.0, smoothstep(-0.2, 0.3, facing)), hasNormal);
    float light = mix(1.0, 0.36 + 0.75 * moon + 0.25 * max(0.0, facing) + rim, hasNormal);
    float glow = 1.0;
    vSoft = 0.0;
    if (kind < 0.5) {
      glow = light * mix(0.3, 1.0, on) * (0.82 + 0.36 * beat);
    } else if (kind < 1.5) {
      glow = mix(0.16, 1.5, on) * (0.6 + 0.4 * beat);
      size *= mix(0.5, 1.0, on) * (0.85 + 0.3 * beat);
    } else if (kind < 2.5) {
      float flash = pow(beat, 6.0);
      glow = mix(0.25, 1.0, on) * (0.25 + 1.5 * flash);
      size *= 0.6 + flash;
    } else {
      glow = mix(0.0, 0.92 + 0.08 * sin(uTime * 5.0 + seed * 40.0), on) * smoothstep(0.5, 1.0, t);
      vSoft = 1.0;
    }
    vColour = vec4(colour, glow * seen * uDim * shown * uBoost);
    gl_Position = projectionMatrix * view;
    float px = size * uSize * uPixel / max(0.1, -view.z);
    // Juda uzoqdagi zarra pikseldan kichraymaydi, uning o‘rniga xiralashadi.
    vColour.a *= clamp(px / 1.6, 0.25, 1.0);
    gl_PointSize = clamp(px, 1.6, 900.0);
  #endif
  }
`;

/** Bitta shaklning o‘z holati: yig‘ilish, chiroqlar, tarqoq chang va qo‘shimcha porlash. */
export interface StarState {
  uBuild: { value: number };
  uLit: { value: number };
  uDust: { value: number };
  uBoost: { value: number };
  uSize: { value: number };
}

/** Porlovchi zarralar: chiroq, uchqun, yulduz va yumshoq shu’la. */
export const createStarMaterial = (state: StarState) =>
  new ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: starFragment,
    uniforms: { ...common, ...state },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });

/** Sirt zarralari: rangi doim o‘zida, qorong‘ida ham qoraymaydi. */
export const createBeadMaterial = (state: StarState) =>
  new ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: beadFragment,
    uniforms: { ...common, ...state },
    defines: { SOLID: 1 },
  });
