import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { type Group, Vector3 } from "three";
import { INTRO, now, type Phase, progress } from "@/lib/director";
import { ENVELOPE_SPOT, writeGiftSpot } from "@/lib/gifts";
import { closeLetter, letterTime, onLetter, UNSEAL } from "@/lib/letter";
import { buildEnvelope, buildPaper } from "@/lib/shapes/gifts";
import { SparkFountain } from "./SparkFountain";
import { StarPoints } from "./StarPoints";
import { ENVELOPE, FOV } from "./shared";

const TINT = [1, 0.9, 0.62];

/** Archa yonidagi oltin muhrli maktub: muhr porlaydi, qopqog‘i ochiladi, ichidan qog‘oz ko‘tariladi. */
const centre = new Vector3();

export function Envelope({ phase, calm, light }: { phase: Phase; calm: boolean; light: boolean }) {
  const root = useRef<Group>(null);
  const flap = useRef<Group>(null);
  const paper = useRef<Group>(null);
  const invalidate = useThree((state) => state.invalidate);
  const shape = useMemo(() => ({ ...buildEnvelope(light), paper: buildPaper(light) }), [light]);

  useEffect(() => {
    if (phase !== "letter") closeLetter();
  }, [phase]);
  useEffect(() => (calm ? onLetter(() => invalidate()) : undefined), [calm, invalidate]);

  const at = (span: readonly [number, number]) => {
    const t = letterTime();
    return t < 0 ? 0 : calm ? 1 : progress(span, t);
  };
  const build = () => (calm ? 1 : progress(INTRO.envelope));
  const boost = () => 1 + 1.2 * at(UNSEAL.seal) * (1 - at([1.4, 2.6]));
  const since = () => (calm || letterTime() < UNSEAL.flap[0] ? -1 : letterTime() - UNSEAL.flap[0]);

  useFrame(({ camera, size }) => {
    if (!root.current || !flap.current || !paper.current) return;
    const t = calm ? 0 : now();
    // Maktub o‘qilayotganda konvert tinch turadi.
    const drift = phase === "letter" ? 0.35 : 1;
    root.current.position.set(ENVELOPE[0], ENVELOPE[1] + Math.sin(t * 1.1) * 0.06 * drift, ENVELOPE[2]);
    root.current.rotation.set(Math.sin(t * 0.8) * 0.06 * drift, Math.sin(t * 0.6) * 0.3 * drift, Math.sin(t * 0.9) * 0.05 * drift);
    const open = at(UNSEAL.flap);
    flap.current.rotation.x = -2.75 * open * open * (3 - 2 * open);
    const rise = at(UNSEAL.paper);
    paper.current.position.y = 0.72 * (1 - (1 - rise) ** 3);
    paper.current.visible = rise > 0;

    // Ekrandagi o‘rni: konvertni bevosita sahnada bosish mumkin.
    if (phase !== "portrait" && phase !== "gifts") return;
    root.current.getWorldPosition(centre);
    const distance = centre.distanceTo(camera.position);
    centre.project(camera);
    if (centre.z > 1) return;
    const pixels = size.height / (2 * Math.tan((FOV * Math.PI) / 360) * distance);
    writeGiftSpot(
      ENVELOPE_SPOT,
      size.left + ((centre.x + 1) / 2) * size.width,
      size.top + ((1 - centre.y) / 2) * size.height,
      Math.max(24, 0.7 * pixels),
    );
  });

  return (
    <group ref={root} position={ENVELOPE}>
      <StarPoints geometry={shape.body} calm={calm} size={0.019} build={build} boost={boost} />
      <group ref={flap} position={[0, 0.38, 0]}>
        <StarPoints geometry={shape.flap} calm={calm} size={0.019} build={build} boost={boost} />
      </group>
      <group ref={paper} visible={false}>
        <StarPoints geometry={shape.paper} calm={calm} size={0.019} />
      </group>
      <SparkFountain since={since} tint={TINT} count={light ? 70 : 130} spread={0.9} />
    </group>
  );
}
