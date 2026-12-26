// Read marks and the listening player for the course and glossary, after GymTracker's (its feat 274/275):
// an entry is marked read by a tap, or by hearing it to the end. Skipping or stopping never marks it.
// Stays small and content-free: the app shell loads it for the player bar, the lessons load on demand.
import { create } from "zustand";

const KEY = "mise.learnRead";
type ReadMap = Record<string, { at: string; src: "tap" | "listen" }>;
export interface Entry {
  key: string; // "term:Braise" | "lesson:salt"
  label: string;
  text: string;
}

function load(): ReadMap {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "{}");
    return v && typeof v === "object" && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

interface Study {
  read: ReadMap;
  queue: Entry[];
  idx: number;
  paused: boolean;
  failed: boolean;
}
export const useStudy = create<Study>(() => ({ read: load(), queue: [], idx: 0, paused: false, failed: false }));
const { getState: get, setState: set } = useStudy;

export function setRead(key: string, src: "tap" | "listen" | null): void {
  const read = { ...load(), ...get().read };
  if (src) read[key] = { at: new Date().toISOString(), src };
  else delete read[key];
  set({ read });
  try {
    localStorage.setItem(KEY, JSON.stringify(read));
  } catch {
    /* storage full or blocked: the mark lasts until the app closes */
  }
}

/** Written text to words a voice can say. */
export function speakable(s: string): string {
  return s
    .replace(/(\d)\s*[-–]\s*(?=\d)/g, "$1 to ")
    .replace(/°F/g, " degrees Fahrenheit")
    .replace(/°C/g, " degrees Celsius")
    .replace(/%/g, " percent")
    .replace(/\s*\(([^)]*)\)/g, ", $1,")
    .replace(/,\s*([,.;:])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

type Hold = { appFont?: { cloud?: { hold?: (why: string) => () => void } } };
let release: (() => void) | null = null;
let gen = 0; // a skip, pause or stop bumps this, so events from the superseded speech are ignored
const keep: { u?: SpeechSynthesisUtterance } = {}; // Chrome drops onend if the utterance is garbage-collected
export const canSpeak = () => typeof speechSynthesis !== "undefined";

// One utterance per sentence: Chrome cuts some voices off after about 15 seconds.
function play(idx: number): void {
  const entry = get().queue[idx];
  if (!entry) return stop();
  const mine = ++gen;
  speechSynthesis.cancel();
  set({ idx, paused: false });
  const parts = speakable(entry.text).split(/(?<=[.!?])\s+/);
  const say = (i: number) => {
    if (i >= parts.length) {
      setRead(entry.key, "listen");
      return play(idx + 1);
    }
    const u = (keep.u = new SpeechSynthesisUtterance(parts[i]));
    u.lang = "en"; // the lessons are English whatever language the app shows
    u.onend = () => mine === gen && say(i + 1);
    u.onerror = () => {
      if (mine !== gen) return;
      stop();
      set({ failed: true });
    };
    speechSynthesis.speak(u);
  };
  say(0);
}

export function listen(entries: Entry[]): void {
  if (!entries.length) return;
  if (!canSpeak()) return set({ failed: true });
  // keeps the screen on (phones stop the voice when they lock) and shared sync waiting
  release ??= (globalThis as Hold).appFont?.cloud?.hold?.("listening") ?? null;
  set({ queue: entries, failed: false });
  play(0);
}
export const skip = () => play(get().idx + 1);
// ponytail: pause cancels and resume restarts the entry, because speechSynthesis.pause() is broken on Android
export function togglePause(): void {
  if (get().paused) return play(get().idx);
  gen++;
  speechSynthesis.cancel();
  set({ paused: true });
}
export function stop(): void {
  if (!get().queue.length) return;
  gen++;
  speechSynthesis.cancel();
  release?.();
  release = null;
  set({ queue: [], idx: 0, paused: false });
}
