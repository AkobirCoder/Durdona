import { useEffect, useMemo } from "react";
import { BufferAttribute, BufferGeometry, NormalBlending, ShaderMaterial } from "three";
import { seededRandom } from "@/lib/random";
import { commonUniforms } from "./shared";

/** Qor yog‘adigan quti kamera bilan birga yuradi, shuning uchun zarralar kam, qor esa hamma joyda. */
const vertex = /* glsl */ `
  attribute vec4 aSeed;
  uniform float uTime, uPixel, uDim;
  varying float vAlpha;
  varying float vBlur;
  varying vec3 vTurn;
  const vec3 BOX = vec3(28.0, 17.0, 30.0);
  void main() {
    float speed = 0.55 + aSeed.w * 0.9;
    vec3 p = aSeed.xyz * BOX;
    p.y -= uTime * speed;
    p.x += sin(uTime * 0.5 * speed + aSeed.w * 40.0) * 0.55 + uTime * 0.16;
    p.z += cos(uTime * 0.4 * speed + aSeed.x * 40.0) * 0.4;
    vec3 centre = cameraPosition + vec3(0.0, 0.0, -13.0);
    vec3 local = mod(p - centre, BOX) - BOX * 0.5;
    vec4 view = viewMatrix * vec4(centre + local, 1.0);
    float depth = -view.z;
    float near = smoothstep(4.0, 0.8, depth);
    vec3 edge = smoothstep(vec3(0.5), vec3(0.4), abs(local) / BOX);
    vBlur = near;
    vAlpha = edge.x * edge.y * edge.z * mix(0.85, 0.2, near) * smoothstep(0.3, 1.0, depth);
    vAlpha *= mix(0.75, 1.0, uDim);
    gl_Position = projectionMatrix * view;
    gl_PointSize = clamp((0.032 + aSeed.w * aSeed.w * 0.085) * uPixel / max(0.3, depth), 1.4, 54.0);
    float turn = aSeed.x * 6.28 + uTime * (aSeed.y - 0.5) * 1.6;
    // Yirik ko‘ringan parchalar olti qirrali, uzoqdagilari oddiy nuqta.
    vTurn = vec3(cos(turn), sin(turn), smoothstep(7.0, 12.0, gl_PointSize));
  }
`;

const fragment = /* glsl */ `
  varying float vAlpha;
  varying float vBlur;
  varying vec3 vTurn;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float flake = mix(smoothstep(1.0, 0.25, d), smoothstep(1.0, 0.0, d), vBlur);
    vec2 q = mat2(vTurn.x, vTurn.y, -vTurn.y, vTurn.x) * (gl_PointCoord - 0.5) * 2.0;
    float sector = 1.0471976;
    float a = mod(atan(q.y, q.x) + sector * 0.5, sector) - sector * 0.5;
    vec2 arm = length(q) * vec2(cos(a), abs(sin(a)));
    float shape = smoothstep(0.1, 0.03, arm.y);
    float twig = min(abs(arm.y - (arm.x - 0.38) * 0.9), abs(arm.y - (arm.x - 0.62) * 0.9));
    shape = max(shape, smoothstep(0.09, 0.02, twig) * step(arm.y, 0.24) * step(0.36, arm.x));
    shape = max(shape, smoothstep(0.24, 0.12, d)) * smoothstep(1.0, 0.86, d);
    flake = mix(flake, max(shape, flake * 0.16), vTurn.z * (1.0 - vBlur * 0.7));
    gl_FragColor = vec4(0.92, 0.96, 1.0, flake * vAlpha);
  }
`;

export function SnowParticles({ light }: { light: boolean }) {
  const { geometry, material } = useMemo(() => {
    const random = seededRandom(1231);
    const count = light ? 1100 : 2600;
    const seeds = Float32Array.from({ length: count * 4 }, random);
    return {
      geometry: new BufferGeometry()
        .setAttribute("position", new BufferAttribute(new Float32Array(count * 3), 3))
        .setAttribute("aSeed", new BufferAttribute(seeds, 4)),
      material: new ShaderMaterial({
        vertexShader: vertex,
        fragmentShader: fragment,
        uniforms: commonUniforms,
        transparent: true,
        depthWrite: false,
        blending: NormalBlending,
      }),
    };
  }, [light]);

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={5} />;
}
