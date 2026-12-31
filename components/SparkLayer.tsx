"use client";

import { useEffect, useRef } from "react";
import { attachSparks } from "@/lib/sparks";

/** Butun sahifa ustidagi shaffof qatlam: uchqunlar shu yerga chiziladi. */
export function SparkLayer() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => (canvasRef.current ? attachSparks(canvasRef.current) : undefined), []);
  return <canvas ref={canvasRef} className="sparks" aria-hidden="true" />;
}
