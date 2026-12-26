# Mise — Claude/Cowork guide

Interactive cookbook PWA (React + Vite). Recipes execute as scheduled step
DAGs. See README.md for architecture.

## Commands

- `npm run build` — type-check + production build (must pass before done)
- `npm test` — scheduler/runtime/DAG-validation tests
- `npm run extract && node scripts/mergeDags.mjs` — regenerate `public/data/`
  after recipe changes
- `npm run deploy` — build with base `/Mise/` and push to the `gh-pages`
  branch (public site: https://adervec.github.io/Mise/). Deploys are manual;
  pushing `main` alone does not update the site.

## Progress reports

The app logs every finished cook. The user exports it from **Settings →
Cook log → Export** as `mise-cook-log.json` (usually saved to the repo root
or `~/Downloads`). Entry fields: `recipeId`, `title`, `finishedAt`,
`elapsedMin`, `steps {total, completed, skipped}`, `simulate`, `speed`.

The log can also sync through **Settings → Google Drive sync** (private Drive
appDataFolder, merged by union so two devices converge). It goes through font.js
(`appFont.cloud.syncDoc`), whose one sign-in and Drive folder every app shares, so
revoking access in the Google account page cuts off all of them. After changing
sync, run `node ../CoworkSyncHub/sync-check.mjs Mise --dir dist` on a build made
with `GHPAGES_BASE=/Mise/`; `sync-recipe.mjs` drives the app for it.

When asked to report on progress:
- **Exclude** entries with `simulate: true` or `speed > 1` — those are previews.
- Interesting angles: cooking frequency over time, repeat recipes, skipped-step
  rate (recipes with many skips may have bad DAGs worth fixing), unexplored
  areas of the 134-recipe catalog, elapsed vs planned time.

## Adding or updating recipes

Never edit `public/data/*.json` directly — it's generated. New/changed recipes
go in two committed source files (copy the shape of existing entries):

1. `src/data/extra-recipes.json` — catalog items. Despite the name it takes any
   `cat` from `src/data/types.ts` (`recipe`, `technique`, `reference`,
   `equipment`, …); only `cat: "recipe"` entries need a DAG and a `checklist`.
2. `src/data/extra-dags.json` — the step DAG: steps with `id`, `label`,
   `detail`, `durationMin`, `attention` (`active` | `passive` | `wait`),
   `station`, `dependsOn`. Valid stations are in
   `src/execute/model/stations.ts`.

Then: `npm run extract && node scripts/mergeDags.mjs && npm test && npm run build`.
Invalid DAGs fail validation in mergeDags and fall back to linear — fix them
rather than shipping a fallback.

## The course and glossary

`src/learn/course.ts` (lessons) and `src/learn/glossary.ts` (terms) are edited by hand: no extract step.
Lessons link to catalogue ids and glossary terms, and `learn.test.ts` fails on a link that does not exist.
Read marks are keyed by lesson `id` and by the term itself, so renaming either makes it unread again.

## Constraints

- Keep the execute engine a lazy chunk — nothing in `src/app/` may import from
  `src/execute/` except zero-dependency modules like `cookLog.ts` and
  `driveSync.ts` (it imports only `cookLog.ts`, so it stays a leaf).
- Catalog JSON is fetched at startup, not bundled.
- The user launches via `Mise.cmd` (or the installed PWA). After changing
  recipes, tell them to run it once so the service worker picks up the update.

## House standards (shared across every app by this maker)

@../CoworkSyncHub/HOUSE-STANDARDS.md

For this app:
- Check the standards: `node ../CoworkSyncHub/standards.mjs mise -v`. Keep it all `ok` before pushing.
- Test: `npm test && npm run build`
- Deploy: `npm run deploy` tests, builds, pushes gh-pages, live-checks and tags
- Work on `main`, push your own work when it passes, and add user-visible changes to `whatsnew.json`.
