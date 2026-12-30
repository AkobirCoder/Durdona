import { useThree } from "@react-three/fiber";

/** Kamera kirishdan keyin shu masofada to‘xtaydi. */
export const REST_Z = 10;
export const FOV = 45;

/** Ko‘rinadigan maydonning balandligi (z = 0 tekisligida). */
export const VIEW_HEIGHT = 2 * Math.tan((FOV * Math.PI) / 360) * REST_Z;

export const colours = {
  champagne: [0.96, 0.84, 0.62],
  violet: [0.68, 0.5, 0.95],
  white: [1, 0.96, 0.92],
} as const;

/** Kadr orasidagi vaqt. Harakat kamaytirilgan bo‘lsa, holat birdaniga oxiriga yetadi. */
export const step = (delta: number, calm: boolean) => (calm ? 60 : Math.min(delta, 0.05));

export function useViewWidth() {
  return useThree((state) => VIEW_HEIGHT * (state.size.width / state.size.height));
}

export const dotFragment = /* glsl */ `
  varying vec4 vColour;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float glow = pow(max(0.0, 1.0 - d), 2.2);
    float core = smoothstep(0.34, 0.12, d);
    gl_FragColor = vec4(vColour.rgb, vColour.a * (glow * 0.6 + core * 0.8));
  }
`;
