import { expect, test, vi } from "vitest";
import { syncCookLog } from "./driveSync";
import type { CookLogEntry } from "./cookLog";

const cook = (id: string, day: number): CookLogEntry => ({ recipeId: id, title: id, finishedAt: `2026-01-0${day}T10:00:00.000Z`, elapsedMin: 30, steps: { total: 1, completed: 1, skipped: 0 }, simulate: false, speed: 1 });
const LOG = "mise.cookLog.v1", SEEN = "maker-sync:Mise:mise-cook-log.json";

function setup(local: CookLogEntry[], cloud: unknown, during = () => {}) {
  const ls: Record<string, string> = { [LOG]: JSON.stringify(local), [SEEN]: "{}" };
  // methods stay off Object.keys(), as on the real localStorage
  Object.defineProperties(ls, {
    getItem: { value: (k: string) => ls[k] ?? null },
    setItem: { value: (k: string, v: string) => { ls[k] = v; } },
    removeItem: { value: (k: string) => { delete ls[k]; } },
  });
  vi.stubGlobal("localStorage", ls);
  vi.stubGlobal("location", { hostname: "localhost" });
  const state = { cloud, seenAtSync: true };
  vi.stubGlobal("appFont", { cloud: { signIn: async () => {}, syncDoc: async (_: string, h: any) => {
    state.seenAtSync = SEEN in ls;
    const merged = h.merge(h.load(), state.cloud);
    during();
    h.save(merged);
    state.cloud = merged;
  } } });
  return state;
}
const ids = (l: unknown) => (l as CookLogEntry[]).map((e) => e.recipeId);
const local = () => JSON.parse(localStorage.getItem(LOG)!);

test("an erased log gets the cloud's cooks back and never empties the cloud", async () => {
  const s = setup([], [cook("chili", 1), cook("dal", 2)]);
  expect(await syncCookLog()).toEqual({ total: 2, pulled: 2 });
  expect(s.seenAtSync).toBe(false); // so syncDoc must read the cloud before it writes
  expect(ids(s.cloud)).toEqual(["chili", "dal"]);
});

test("a cook that finishes during a sync is kept", async () => {
  setup([cook("chili", 1)], [cook("dal", 2)], () => localStorage.setItem(LOG, JSON.stringify([cook("chili", 1), cook("ribs", 3)])));
  await syncCookLog();
  expect(ids(local())).toEqual(["chili", "dal", "ribs"]);
});

test("a damaged cloud file is left alone", async () => {
  const s = setup([cook("chili", 1)], { nope: 1 });
  await expect(syncCookLog()).rejects.toThrow("corrupt");
  expect(s.cloud).toEqual({ nope: 1 });
  expect(ids(local())).toEqual(["chili"]);
});
