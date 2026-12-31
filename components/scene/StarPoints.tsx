import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { type BufferGeometry, MathUtils, type Points, type ShaderMaterial } from "three";
import { createBeadMaterial, createStarMaterial, step } from "./shared";

interface Props {
  geometry: BufferGeometry;
  calm: boolean;
  /** Bitta zarraning sahnadagi o‘lchami. */
  size?: number;
  /** Shakl qanchalik yig‘ilgani va chiroqlar qanchalik yongani, 0 dan 1 gacha. */
  build?: () => number;
  lit?: () => number;
  /** Yig‘ilmagan zarralar havoda oltin chang bo‘lib ko‘rinsinmi, 0 dan 1 gacha. */
  dust?: () => number;
  /** Qo‘shimcha porlash, odatda 1. */
  boost?: () => number;
}

/** Zarralardan terilgan bitta shakl. */
export function StarPoints({ geometry, calm, size = 0.05, build, lit, dust, boost }: Props) {
  const points = useRef<Points>(null);
  const animated = Boolean(build || lit || dust || boost);
  const materials = useMemo(
    () => {
      const state = {
        uBuild: { value: build ? 0 : 1 },
        uLit: { value: lit ? 0 : 1 },
        uDust: { value: 0 },
        uBoost: { value: 1 },
        uSize: { value: size },
      };
      return geometry.groups.length
        ? [createBeadMaterial(state), createStarMaterial(state)]
        : [createStarMaterial(state)];
    },
    // Boshlang‘ich qiymatlar; keyingisini har kadr useFrame yangilaydi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [size, geometry],
  );

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => materials.forEach((material) => material.dispose()), [materials]);

  useFrame((_, delta) => {
    if (!animated || !points.current) return;
    const own = points.current.material as ShaderMaterial | ShaderMaterial[];
    // Ikkala material bitta holatni bo‘lishadi.
    const { uBuild, uLit, uDust, uBoost } = (Array.isArray(own) ? own[0] : own).uniforms;
    const dt = step(delta, calm);
    if (build) uBuild.value = MathUtils.damp(uBuild.value, build(), 7, dt);
    if (lit) uLit.value = MathUtils.damp(uLit.value, lit(), 7, dt);
    if (dust) uDust.value = MathUtils.damp(uDust.value, dust(), 4, dt);
    if (boost) uBoost.value = MathUtils.damp(uBoost.value, boost(), 9, dt);
    points.current.visible = uBuild.value > 0.002 || uDust.value > 0.01;
  });

  return (
    <points
      ref={points}
      geometry={geometry}
      material={materials.length > 1 ? materials : materials[0]}
      frustumCulled={false}
    />
  );
}
