# Contract: Demos commands

These are the commands a maintainer runs in `../Demos`. Existing commands keep their meaning.

| Command | Does | Exit code |
|---------|------|-----------|
| `npm run build` | Bundles the demos against the published `smoosic` in `node_modules` and writes `build/smoosic-source.json` with `source: "published"` | non-zero on any type or bundle error |
| `npm run build:local` | Same, against `../Smoosic` (its `build/smoosic.js` and `types/`) with `source: "local"` | non-zero on any type or bundle error, including a changed signature |
| `npm run typecheck` / `npm run typecheck:local` | `tsc --noEmit` with `tsconfig.json` or `tsconfig-local.json` | non-zero on any error |
| `npm run server` | Serves the folder on port 3001 (unchanged); `SMOOSIC_SOURCE=local` serves `/smoosic-styles/` from `../Smoosic/src/styles` | — |
| `npm run check:logic` | Opens the QUnit pages in the browser and reports every failed QUnit test | non-zero if any QUnit test fails, a page errors or times out, or a request left localhost |
| `npm run check:visual` | Opens the reference, scripted and feature demo pages and compares each page picture with its baseline | non-zero on any difference beyond tolerance, missing baseline, page error or time-out |
| `npm run check:pages` | Opens every demo page in `test/` and fails on an uncaught error, a console error, or a page that never reaches `done` | non-zero on any |
| `npm run check` | `build`, `typecheck`, `check:pages`, `check:logic`, `check:visual` against the published Smoosic; stops at the first failing step | non-zero if any step fails |
| `npm run check:local` | The same against `../Smoosic` | non-zero if any step fails |
| `npm run check:approve -- [--grep <name>]` | Runs the visual checks with `--update-snapshots`, replacing baselines (only the matching ones with `--grep`) | non-zero on a page error |
| `npm run check:report` | Opens the last HTML report | — |

## In Smoosic

| Command | Does |
|---------|------|
| `npm run test:demos` | `npm --prefix ../Demos run check:local`. Run after `npm run build`, before publishing. |

## Report header

Every check run prints, before the results:

```text
Smoosic source: local 2.0.5 (D:\github\org\Smoosic) built 2026-11-28T15:04:05Z
Blocked requests: none
```
