# Data Model: Adapt Smoosic and Demos for Regression Testing and Feature Demos

This feature stores no data inside Smoosic scores. Its "data" is the files in the Demos project that describe and record the checks. All paths are relative to `../Demos`.

## Reference score manifest: `scores/manifest.json`

One entry per reference score.

| Field | Type | Rule |
|-------|------|------|
| `name` | string | Unique; letters, digits and `-` only; used in picture names and `--grep` |
| `file` | string | Path under `scores/`; `.json` (SMO), `.xml` (MusicXML) or `.mid` |
| `title` | string | For the report |
| `covers` | string[] | Values from the FR-017 list: `staves`, `voices`, `tuplets`, `chords`, `ornaments`, `articulations`, `lyrics`, `text`, `repeats`, `endings`, `time-signatures`, `key-signatures`, `clefs`, `multi-page` |
| `pages` | number[] | Pages compared visually (0-based); may be empty for a logic-only score |
| `roundTrip` | (`smo` \| `xml` \| `midi`)[] | Formats checked by the logical checks |
| `source` | string | Where the copy came from (for example `SmoScores/hymns/Precious Lord.json`) |

**Validation**: every `file` exists. The union of all `covers` includes every FR-017 value (checked by a logic test, so SC-006 can't regress). There are at least 6 entries with `pages` not empty.

## Page status: `window.smoDemo`

Set by every page (see [contracts/page-contract.md](contracts/page-contract.md)).

| Field | Type | Meaning |
|-------|------|---------|
| `status` | `'running'` \| `'done'` \| `'error'` | Starts `running`; ends `done` or `error` |
| `error` | string? | Message when `status` is `error` |
| `pages` | number? | Count of `#smoosic-svg-div-N` elements when done |
| `qunit` | object? | QUnit pages only: `{ total, passed, failed, failures: [{ module, name, message, expected, actual }] }` |
| `smoosic` | object | Copy of `build/smoosic-source.json` |

**Transitions**: `running → done` or `running → error`, once. The runner treats a page still `running` after 60 seconds as a failure.

## Smoosic source record: `build/smoosic-source.json`

Written by every build.

| Field | Type | Meaning |
|-------|------|---------|
| `source` | `'published'` \| `'local'` | Which Smoosic was bundled |
| `version` | string | `version` from that Smoosic's `package.json` |
| `path` | string | `node_modules/smoosic` or the resolved `../Smoosic` path |
| `builtAt` | string | ISO time of the build |

## Visual baseline

A PNG per compared page, kept by Playwright in `checks/visual.spec.ts-snapshots/`.
- Reference scores are named `<name>-p<N>-<browser>-<platform>.png`.
- Scripted and feature demos are named `<demo>-p<N>-...`.

Baselines are created or replaced only by `npm run check:approve` (an explicit `--update-snapshots` run, optionally with `-- --grep <name>`).

## Difference report

Playwright's HTML report in `checks/report/`, which is not committed. For each failing picture it has the expected, actual and diff images, under a test titled `<name> page <N>`. The first lines of the report show the Smoosic source record and any aborted network requests.

## Relationships

- A **demo page** shows one demo. Scripted demos and feature demos also appear in the visual checks; feature demos also get a logical check.
- A **reference score** is drawn by `test/reference.html?score=<name>` for the visual checks and loaded by the logical checks.
- Each run uses one **Smoosic source**, recorded in the report.
