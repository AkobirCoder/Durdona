import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { type BufferGeometry, MathUtils, type Points, type ShaderMaterial } from "three";
import { createStarMaterial, step } from "./shared";

interface Props {
  geometry: BufferGeometry;
  calm: boolean;
  /** Bitta yulduzchaning sahnadagi o‘lchami. */
  size?: number;
  /** Shakl qanchalik yig‘ilgani va chiroqlar qanchalik yongani, 0 dan 1 gacha. */
  build?: () => number;
  lit?: () => number;
}

/** Yulduzchalardan terilgan bitta shakl. */
export function StarPoints({ geometry, calm, size = 0.05, build, lit }: Props) {
  const points = useRef<Points>(null);
  const animated = Boolean(build || lit);
  const material = useMemo(
    () => createStarMaterial(size, build ? 0 : 1, lit ? 0 : 1),
    // Boshlang‘ich qiymatlar; keyingisini har kadr useFrame yangilaydi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [size],
  );

  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  useFrame((_, delta) => {
    if (!animated || !points.current) return;
    const { uBuild, uLit } = (points.current.material as ShaderMaterial).uniforms;
    const dt = step(delta, calm);
    if (build) uBuild.value = MathUtils.damp(uBuild.value, build(), 7, dt);
    if (lit) uLit.value = MathUtils.damp(uLit.value, lit(), 7, dt);
    points.current.visible = uBuild.value > 0.002;
  });

  return <points ref={points} geometry={geometry} material={material} frustumCulled={false} />;
}
