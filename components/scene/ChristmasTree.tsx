import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import type { Group } from "three";
import { INTRO, isHeld, type Phase, progress } from "@/lib/director";
import { clearGiftSpots } from "@/lib/gifts";
import { GIFTS } from "@/lib/shapes/gifts";
import { buildFireflies, buildTree } from "@/lib/shapes/tree";
import { Envelope } from "./Envelope";
import { GiftBox } from "./GiftBox";
import { StarPoints } from "./StarPoints";
import { TREE } from "./shared";

interface Props {
  phase: Phase;
  calm: boolean;
  light: boolean;
}

/** Yon archalar: o‘rni (asosiysiga nisbatan), kattaligi, burilishi va film ichida kechikishi. */
const SIDE_TREES = [
  { at: [-5.2, 0, -2.6], scale: 0.86, turn: 0.8, late: 0.5 },
  { at: [5, 0, -2.2], scale: 0.74, turn: 2.6, late: 0.8 },
  // Portret sahnasida o‘ng tomonni to‘ldiradi
  { at: [11.4, 0, 0.2], scale: 0.94, turn: 4.4, late: 0.8 },
] as const;

/** Zarralardan yig‘iladigan archalar, sovg‘alar va muhrli maktub. */
export function ChristmasTree({ phase, calm, light }: Props) {
  const fireflies = useRef<Group>(null);
  const shapes = useMemo(
    () => ({
      tree: buildTree(light),
      side: buildTree(light, { seed: 88, density: 0.5 }),
      fireflies: buildFireflies(light),
    }),
    [light],
  );
  const reachable = phase === "portrait" || phase === "gifts";

  useEffect(() => (reachable ? clearGiftSpots : undefined), [reachable]);

  const build = (late = 0) => () => (calm ? 1 : progress([INTRO.tree[0] + late, INTRO.tree[1] + late]));
  const lit = (late = 0) => () => (calm ? 1 : progress([INTRO.lights[0] + late, INTRO.lights[1] + late]));
  // Yig‘ilib bo‘lgach, havoda chang qolmaydi.
  const dust = () => (calm ? 0 : progress(INTRO.dust) * (1 - progress([INTRO.tree[1] - 1, INTRO.tree[1] + 1])));

  useFrame((_, delta) => {
    if (calm || isHeld() || !fireflies.current) return;
    fireflies.current.rotation.y += Math.min(delta, 0.05) * 0.12;
  });

  return (
    <group position={TREE}>
      <StarPoints geometry={shapes.tree} calm={calm} size={0.05} build={build()} lit={lit()} dust={dust} />
      <group ref={fireflies}>
        <StarPoints geometry={shapes.fireflies} calm={calm} size={0.05} lit={lit()} />
      </group>
      {SIDE_TREES.map(({ at, scale, turn, late }) => (
        <group key={at[0]} position={at} scale={scale} rotation-y={turn}>
          <StarPoints geometry={shapes.side} calm={calm} size={0.066} build={build(late)} lit={lit(late)} dust={dust} />
        </group>
      ))}
      {GIFTS.map((gift, i) => (
        <GiftBox key={gift.colour} index={i} calm={calm} light={light} active={reachable} />
      ))}
      <Envelope phase={phase} calm={calm} light={light} />
    </group>
  );
}
