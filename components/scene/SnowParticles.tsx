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
    vAlpha = edge.x * edge.y * edge.z * mix(0.72, 0.16, near) * smoothstep(0.3, 1.0, depth);
    vAlpha *= mix(0.6, 1.0, uDim);
    gl_Position = projectionMatrix * view;
    gl_PointSize = clamp((0.028 + aSeed.w * aSeed.w * 0.05) * uPixel / max(0.3, depth), 1.4, 46.0);
  }
`;

const fragment = /* glsl */ `
  varying float vAlpha;
  varying float vBlur;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float flake = mix(smoothstep(1.0, 0.25, d), smoothstep(1.0, 0.0, d), vBlur);
    gl_FragColor = vec4(0.86, 0.91, 1.0, flake * vAlpha);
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
