import { site } from "@/config/durdona";

/**
 * Fon musiqasi. Web Audio ishlatiladi, chunki u musiqani uzilishsiz aylantiradi.
 * Brauzerlar ovozni faqat foydalanuvchi ekranni bosgandan keyin yoqishga ruxsat beradi.
 */
type Listener = () => void;

let context: AudioContext | null = null;
let volume: GainNode | null = null;
let loading: Promise<void> | null = null;
let wanted = true;
let failed = false;
const listeners = new Set<Listener>();

const notify = () => listeners.forEach((listener) => listener());

async function decode(audio: AudioContext) {
  for (const source of site.music.sources) {
    try {
      const response = await fetch(source);
      if (!response.ok) continue;
      return await audio.decodeAudioData(await response.arrayBuffer());
    } catch {
      // Safari ogg faylni o‘qiy olmasligi mumkin, keyingi fayl sinaladi.
    }
  }
  throw new Error("Musiqa ochilmadi");
}

async function begin(audio: AudioContext, gain: GainNode) {
  const buffer = await decode(audio);
  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.connect(gain);
  source.start();
}

function apply() {
  if (!context || !volume) return;
  const audible = wanted && !document.hidden;
  if (audible) void context.resume().catch(() => {});
  volume.gain.cancelScheduledValues(context.currentTime);
  volume.gain.setTargetAtTime(audible ? site.music.volume : 0, context.currentTime, audible ? 1.2 : 0.15);
  if (!audible) {
    const paused = context;
    window.setTimeout(() => {
      if (!wanted || document.hidden) void paused.suspend().catch(() => {});
    }, 600);
  }
}

/** Foydalanuvchi bosgan paytda chaqirilishi kerak. */
function unlock() {
  if (failed) return;
  if (!context) {
    try {
      const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
      // iPhone ovozsiz rejimda bo‘lsa ham musiqa eshitiladi.
      if (session) session.type = "playback";
      context = new AudioContext();
    } catch {
      failed = true;
      notify();
      return;
    }
    volume = context.createGain();
    volume.gain.value = 0;
    volume.connect(context.destination);
    document.addEventListener("visibilitychange", apply);
  }
  if (volume && !loading) {
    loading = begin(context, volume).catch(() => {
      failed = true;
      notify();
    });
  }
  apply();
}

/** Birinchi bosishda musiqani boshlaydi (o‘chirib qo‘yilmagan bo‘lsa). */
export function armMusic() {
  const events = ["pointerup", "keydown"] as const;
  const start = () => {
    if (wanted) unlock();
    if (context?.state === "running" || !wanted) stop();
  };
  const stop = () => events.forEach((name) => window.removeEventListener(name, start, true));
  events.forEach((name) => window.addEventListener(name, start, true));
  return stop;
}

export function toggleMusic() {
  wanted = !wanted;
  if (wanted) unlock();
  else apply();
  notify();
}

export function subscribeMusic(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const musicWanted = () => wanted && !failed;
