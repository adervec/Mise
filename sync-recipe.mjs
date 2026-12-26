// How the house two-device sync test (CoworkSyncHub/sync-check.mjs) drives Mise. The test supplies a pretend cloud.
const LOG = "mise.cookLog.v1";

async function sync(page) {
  await page.locator(".settings-backdrop, .controls").first().waitFor();
  if (!(await page.locator(".settings-panel").count())) await page.getByRole("button", { name: "Settings" }).first().click();
  await page.getByRole("button", { name: /^(Connect Google Drive|Sync now)$/ }).click();
  await page.getByText(/in Drive/).first().waitFor();
}

export const signIn = sync;

// one finished cook, then a sync
export async function edit(page, tag) {
  await page.evaluate(([k, id]) => localStorage.setItem(k, JSON.stringify([...JSON.parse(localStorage.getItem(k) || "[]"),
    { recipeId: id, title: id, finishedAt: new Date().toISOString(), elapsedMin: 30, steps: { total: 1, completed: 1, skipped: 0 }, simulate: false, speed: 1 }])), [LOG, tag]);
  await sync(page);
}

export const has = (page, tag) => page.evaluate(([k, id]) => JSON.parse(localStorage.getItem(k) || "[]").some((e) => e.recipeId === id), [LOG, tag]);
