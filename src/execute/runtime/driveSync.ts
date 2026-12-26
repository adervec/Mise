// Cloud sync for the cook log, through font.js's shared door (appFont.cloud, house standards 1 and 30):
// one sign-in and one private folder for every app by this maker. Nothing passes through a server of ours.
// Imports only cookLog.ts, so the eager app bundle can use it without the lazy execute engine.
import { readCookLog, writeCookLog, mergeCookLog, type CookLogEntry } from "./cookLog";

const FILE_NAME = "mise-cook-log.json";
const ENABLED_KEY = "mise.driveSync.enabled";
const LAST_KEY = "mise.driveSync.lastAt";

interface Cloud {
  signIn(o?: { silent?: boolean }): Promise<unknown>;
  signedIn(): boolean;
  signOut(): void;
  hold(why: string): () => void;
  syncDoc(name: string, h: { load(): unknown; save(d: unknown): void; merge(local: unknown, cloud: unknown): unknown }): Promise<unknown>;
}
interface House { cloud: Cloud; getAccount(): { name: string; email: string; picture: string } | null }
const house = () => (globalThis as unknown as { appFont?: House }).appFont;

/** Google only honours the sign-in from the maker's site and a local dev server. */
export function driveOriginAllowed(): boolean {
  return ["localhost", "127.0.0.1", "[::1]", "adervec.github.io"].includes(location.hostname);
}

/** Has the user ever connected? Boot only talks to the cloud if so. */
export function syncEnabled(): boolean {
  try { return localStorage.getItem(ENABLED_KEY) === "1"; } catch { return false; }
}
export function lastSyncedAt(): number | null {
  try { return Number(localStorage.getItem(LAST_KEY)) || null; } catch { return null; }
}
export const driveProfile = () => house()?.getAccount() ?? null;

export interface SyncResult {
  total: number;
  pulled: number; // entries this device did not have
}

const CORRUPT = "The cook log in Drive is corrupt, so it was left alone.";

// Cooks are never edited or deleted, so a union is the whole record merge: no updatedAt or tombstones needed.
const doc = {
  load: readCookLog,
  // merge again when saving: a cook may have finished while the cloud was answering
  save: (d: unknown) => writeCookLog(mergeCookLog(readCookLog(), d as CookLogEntry[])),
  merge: (local: unknown, cloud: unknown) => {
    if (!Array.isArray(cloud)) throw new Error(CORRUPT);
    return mergeCookLog(local as CookLogEntry[], cloud);
  },
};

// syncDoc skips reading a cloud copy it has already seen. If this device's log was erased or restored since,
// that would write the shorter log over the full one, so forget what was seen and always read first.
function forgetSeen() {
  Object.keys(localStorage)
    .filter((k) => k.startsWith("maker-sync:") && k.endsWith(":" + FILE_NAME))
    .forEach((k) => localStorage.removeItem(k));
}

let running: Promise<SyncResult> | null = null;
async function run(silent: boolean): Promise<SyncResult> {
  const cloud = house()?.cloud;
  if (!cloud || !driveOriginAllowed()) throw new Error("Cloud sync isn't available here.");
  await cloud.signIn({ silent }); // silent never shows a window
  const before = readCookLog().length;
  forgetSeen();
  await cloud.syncDoc(FILE_NAME, doc).catch((e) => { throw e instanceof SyntaxError ? new Error(CORRUPT) : e; });
  localStorage.setItem(ENABLED_KEY, "1");
  localStorage.setItem(LAST_KEY, String(Date.now()));
  const total = readCookLog().length;
  return { total, pulled: total - before };
}
/** Read, merge, then write. One at a time: a second call waits for the first, then runs. */
export function syncCookLog({ silent = false } = {}): Promise<SyncResult> {
  const next = (running ? running.catch(() => {}) : Promise.resolve()).then(() => run(silent));
  running = next;
  return next;
}

export function disconnectDrive(): void {
  house()?.cloud.signOut();
  try { localStorage.removeItem(ENABLED_KEY); localStorage.removeItem(LAST_KEY); } catch { /* private mode */ }
}

/** Fire-and-forget silent sync (app start, after a cook). Never prompts, never throws. */
export function autoSyncCookLog(): void {
  if (!syncEnabled() || !driveOriginAllowed()) return;
  void syncCookLog({ silent: true }).catch(() => {
    /* offline or signed out: the Settings button still works */
  });
}

/** Sync now, and again when the reader comes back to the app or the network returns. */
export function startAutoSync(): void {
  autoSyncCookLog();
  const again = () => { if (house()?.cloud.signedIn()) autoSyncCookLog(); };
  addEventListener("focus", again);
  addEventListener("online", again);
}

/** While cooking: sync waits and the screen stays on (house standards 34 and 37). Returns the release. */
export const holdWhileCooking = (): (() => void) | undefined => house()?.cloud.hold("cooking");
