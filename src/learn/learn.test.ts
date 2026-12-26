import { readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { LESSONS } from "./course";
import { TERMS } from "./glossary";

const items: { id: string; cat: string }[] = JSON.parse(readFileSync("public/data/items.json", "utf8"));

test("every lesson points at recipes, cards and glossary terms that exist, and nothing is listed twice", () => {
  const cat = new Map(items.map((i) => [i.id, i.cat]));
  const terms = new Set(TERMS.map((g) => g.term));
  for (const l of LESSONS) {
    expect(l.practice.filter((id) => cat.get(id) !== "recipe"), l.id).toEqual([]);
    expect(l.more.filter((id) => !cat.has(id) || cat.get(id) === "recipe"), l.id).toEqual([]);
    expect(l.terms.filter((w) => !terms.has(w)), l.id).toEqual([]);
  }
  expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
  expect(LESSONS.map((l) => l.id)).not.toContain("glossary"); // that address is the glossary page
  expect(terms.size).toBe(TERMS.length);
});

// A pretend voice: speak() holds the utterance until the test finishes or fails it.
type U = { text: string; onend?: () => void; onerror?: () => void };
let said: U[] = [];
let store: Record<string, string> = {};
const end = () => said[said.length - 1].onend!();
beforeEach(() => {
  said = [];
  store = {};
  vi.resetModules();
  vi.stubGlobal("localStorage", { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; } });
  vi.stubGlobal("SpeechSynthesisUtterance", class { constructor(public text: string) {} });
  vi.stubGlobal("speechSynthesis", { speak: (u: U) => said.push(u), cancel: () => {} });
});
afterEach(() => vi.unstubAllGlobals());
const A = { key: "term:A", label: "A", text: "A. One." };
const B = { key: "term:B", label: "B", text: "B." };
const saved = () => Object.keys(JSON.parse(store["mise.learnRead"] ?? "{}"));

test("an entry is marked read only once it has been heard to the end", async () => {
  const s = await import("./study");
  s.listen([A, B]);
  end();
  expect(saved()).toEqual([]); // half way through A
  end();
  expect(saved()).toEqual(["term:A"]);
  s.skip(); // B skipped, queue over
  expect(saved()).toEqual(["term:A"]);
  expect(s.useStudy.getState().queue).toEqual([]);
});

test("pause ignores the cancelled speech, and play says the same entry again", async () => {
  const s = await import("./study");
  s.listen([A, B]);
  const old = said[0];
  s.togglePause();
  old.onerror!(); // browsers report a cancel as an error
  expect(s.useStudy.getState()).toMatchObject({ paused: true, failed: false, idx: 0 });
  s.togglePause();
  expect(said.map((u) => u.text)).toEqual(["A.", "A."]);
});

test("a voice that fails stops, says so and marks nothing", async () => {
  const s = await import("./study");
  s.listen([A, B]);
  said[0].onerror!();
  expect(s.useStudy.getState()).toMatchObject({ failed: true, queue: [] });
  expect(saved()).toEqual([]);
});

test("damaged storage starts empty, and a mark can be taken back", async () => {
  store["mise.learnRead"] = "[oops";
  const s = await import("./study");
  s.setRead("term:A", "tap");
  expect(saved()).toEqual(["term:A"]);
  s.setRead("term:A", null);
  expect(saved()).toEqual([]);
});

test("temperatures and ranges read out as words", async () => {
  const { speakable } = await import("./study");
  expect(speakable("Hold 40–60°F (4°C), 50%.")).toBe("Hold 40 to 60 degrees Fahrenheit, 4 degrees Celsius, 50 percent.");
});
