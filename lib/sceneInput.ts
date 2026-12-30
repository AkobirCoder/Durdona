/**
 * Sahna (WebGL) bilan sahifa (DOM) o‘rtasidagi umumiy qiymatlar.
 * React holatida emas: har piksel harakatda qayta render bo‘lmasligi kerak.
 */
const pointer = { x: 0, y: 0 };
const portrait = { x: 0, y: 0, width: 0, height: 0 };
const listeners = new Set<() => void>();

/** Ko‘rsatkich o‘rni: ekran markazidan -1..1, y yuqoriga qaragan. */
export const readPointer = (): Readonly<typeof pointer> => pointer;

/** Portret egallagan joy, ekran piksellarida. */
export const readPortraitRect = (): Readonly<typeof portrait> => portrait;

export function trackPointer() {
  const move = (event: PointerEvent) => {
    pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.y = 1 - (event.clientY / window.innerHeight) * 2;
  };
  window.addEventListener("pointermove", move, { passive: true });
  window.addEventListener("pointerdown", move, { passive: true });
  return () => {
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerdown", move);
  };
}

export function writePortraitRect(rect: DOMRect) {
  portrait.x = rect.x;
  portrait.y = rect.y;
  portrait.width = rect.width;
  portrait.height = rect.height;
  listeners.forEach((listener) => listener());
}

export function onPortraitRect(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
