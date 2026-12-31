import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import type { Group } from "three";
import { INTRO, isHeld, now, type Phase, progress } from "@/lib/director";
import { buildTree, TIERS } from "@/lib/shapes/tree";
import { buildEnvelope, buildGift, GIFTS } from "@/lib/shapes/world";
import { StarPoints } from "./StarPoints";
import { TREE } from "./shared";

/** Shakllar ichidagi qorong‘i hajm: orqa tomondagi yulduzchalarni to‘sadi. */
const INSIDE = "#150f08";

interface Props {
  phase: Phase;
  calm: boolean;
  light: boolean;
}

/** Yulduzchali archa, ostidagi sovg‘alar va uchib turgan maktub. */
export function ChristmasTree({ phase, calm, light }: Props) {
  const gifts = useRef<Group>(null);
  const envelope = useRef<Group>(null);
  const shapes = useMemo(
    () => ({
      tree: buildTree(light),
      gifts: GIFTS.map((gift, i) => buildGift(gift, 700 + i, light)),
      envelope: buildEnvelope(light),
    }),
    [light],
  );

  const treeLit = () => (calm ? 1 : progress(INTRO.tree));
  const giftsLit = () => (calm ? 1 : 0.5 + 0.5 * progress(INTRO.tree));
  const letterBuild = () => (phase === "letter" ? 0 : calm ? 1 : progress([INTRO.tree[1] - 1, INTRO.phrase[1]]));

  useFrame((_, delta) => {
    if (isHeld()) return;
    if (!calm) {
      gifts.current?.children.forEach((gift, i) => {
        gift.rotation.y += Math.min(delta, 0.05) * GIFTS[i].spin * 1.5;
      });
    }
    if (envelope.current) {
      const t = calm ? 0 : now();
      envelope.current.position.y = 1.62 + Math.sin(t * 1.1) * 0.08;
      envelope.current.rotation.set(Math.sin(t * 0.8) * 0.08, Math.sin(t * 0.6) * 0.4, Math.sin(t * 0.9) * 0.06);
    }
  });

  return (
    <group position={TREE}>
      {TIERS.map(({ base, height, radius }) => (
        <mesh key={base} position-y={base + height * 0.44} renderOrder={-5}>
          <coneGeometry args={[radius * 0.8, height * 0.86, 20]} />
          <meshBasicMaterial color={INSIDE} toneMapped={false} />
        </mesh>
      ))}
      <StarPoints geometry={shapes.tree} calm={calm} size={0.058} lit={treeLit} />
      <group ref={gifts}>
        {GIFTS.map(({ at, size: [w, h, d] }, i) => (
          <group key={i} position={at} rotation-y={i * 0.7}>
            <mesh position-y={h / 2} renderOrder={-5}>
              <boxGeometry args={[w * 0.97, h * 0.97, d * 0.97]} />
              <meshBasicMaterial color={INSIDE} toneMapped={false} />
            </mesh>
            <StarPoints geometry={shapes.gifts[i]} calm={calm} size={0.045} lit={giftsLit} />
          </group>
        ))}
      </group>
      <group ref={envelope} position={[0.95, 1.62, 1.9]}>
        <StarPoints geometry={shapes.envelope} calm={calm} size={0.032} build={letterBuild} />
      </group>
    </group>
  );
}
