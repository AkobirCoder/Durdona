import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { type Group, MathUtils, Vector3 } from "three";
import { INTRO, progress } from "@/lib/director";
import { giftTime, onGifts, OPENING, writeGiftSpot } from "@/lib/gifts";
import { festive } from "@/lib/shapes/builder";
import { buildGift, GIFTS } from "@/lib/shapes/gifts";
import { SparkFountain } from "./SparkFountain";
import { StarPoints } from "./StarPoints";
import { FOV } from "./shared";

interface Props {
  index: number;
  calm: boolean;
  light: boolean;
  /** Hozir bosib ochsa bo‘ladimi. */
  active: boolean;
}

const centre = new Vector3();
const OPEN_ANGLE = -1.95;

/** Bitta sovg‘a: quti, orqa qirrasidan ochiladigan qopqoq va uchqunlar favvorasi. */
export function GiftBox({ index, calm, light, active }: Props) {
  const gift = GIFTS[index];
  const [, height] = gift.size;
  const box = useRef<Group>(null);
  const lid = useRef<Group>(null);
  const invalidate = useThree((state) => state.invalidate);
  const shape = useMemo(() => buildGift(gift, 700 + index, light), [gift, index, light]);

  // Harakat kamaytirilganda sahna faqat o‘zgarish bo‘lganda qayta chiziladi.
  useEffect(() => {
    if (!calm) return;
    let timers: number[] = [];
    const off = onGifts(() => {
      timers.forEach(clearTimeout);
      timers = [30, OPENING.wish[1] * 1000 + 60].map((ms) => window.setTimeout(invalidate, ms));
    });
    return () => {
      off();
      timers.forEach(clearTimeout);
    };
  }, [calm, invalidate]);

  const span = INTRO.gifts[1] - INTRO.gifts[0];
  const from = INTRO.gifts[0] + index * span * 0.1;
  const build = () => {
    const t = giftTime(index);
    if (calm) return 1;
    if (t >= OPENING.gather[0]) return progress(OPENING.gather, t);
    if (t >= 0) return 1 - progress(OPENING.scatter, t);
    return progress([from, from + span * 0.6]);
  };
  const boost = () => {
    const t = giftTime(index);
    return t < 0 || t > 3.4 ? 1 : 1 + 1.1 * progress(OPENING.glow, t) * (1 - progress([1.6, 3.4], t));
  };
  const since = () => {
    const t = giftTime(index);
    return t < OPENING.fountain[0] || calm ? -1 : t - OPENING.fountain[0];
  };

  useFrame(({ camera, size }) => {
    if (!box.current || !lid.current) return;
    const t = giftTime(index);
    const opened = calm ? (t >= 0 && t < OPENING.wish[1] ? 1 : 0) : t < 0 || t > OPENING.scatter[1] ? 0 : progress(OPENING.lid, t);
    // Sekinlashib, biroz oshib qaytadigan ochilish
    const u = 1 - opened;
    const eased = opened === 0 ? 0 : 1 - u * u * u * (1 - 2.2 * opened);
    lid.current.rotation.x = OPEN_ANGLE * MathUtils.clamp(eased, 0, 1.08);
    const shake = !calm && t >= 0 && t < 0.6 ? Math.sin(t * 42) * 0.045 * (1 - t / 0.6) : 0;
    box.current.rotation.set(0, gift.turn, shake);

    if (!active) return;
    centre.set(0, height * 0.6, 0);
    box.current.localToWorld(centre);
    const distance = centre.distanceTo(camera.position);
    centre.project(camera);
    if (centre.z > 1) return;
    const pixels = size.height / (2 * Math.tan((FOV * Math.PI) / 360) * distance);
    writeGiftSpot(
      index,
      size.left + ((centre.x + 1) / 2) * size.width,
      size.top + ((1 - centre.y) / 2) * size.height,
      Math.max(24, height * 0.75 * pixels),
    );
  });

  return (
    <group ref={box} position={gift.at} rotation-y={gift.turn}>
      <StarPoints geometry={shape.body} calm={calm} size={0.03} build={build} boost={boost} />
      <group ref={lid} position={shape.hinge}>
        <StarPoints geometry={shape.lid} calm={calm} size={0.03} build={build} boost={boost} />
      </group>
      <group position={[0, height * 0.6, 0]}>
        <SparkFountain since={since} tint={festive[gift.colour].light} count={light ? 90 : 170} spread={gift.size[0] * 0.5} />
      </group>
    </group>
  );
}
