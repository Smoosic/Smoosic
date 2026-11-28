# Contract: Demo pages

Every HTML page in `../Demos/test/` follows these rules so the checks can drive it.

## Loading

- It loads `../build/demo.js` and calls one `demo.runner.<entry>()` on `DOMContentLoaded`.
- It loads Smoosic stylesheets from `/smoosic-styles/…`, served by `server.js` from the Smoosic source in use, and jQuery from `/vendor/jquery.slim.js`. It doesn't load stylesheets or scripts from another host.
- Scores and MIDI files come from `/scores/…`. `<audio>` sample tags may keep remote URLs. The checks block them, and the page must still render.

## Status signal

`demo.runner` wraps each entry so the page exposes `window.smoDemo` (see [../data-model.md](../data-model.md)):

1. It is set to `{ status: 'running', smoosic }` before the demo starts.
2. When the demo resolves, it awaits `view.renderPromise()` if the demo has a view, then `document.fonts.ready`, then sets `status: 'done'` and `pages`.
3. When the demo throws, or an unhandled rejection or `error` event happens, it sets `status: 'error'` and `error`.
4. QUnit pages set `done` in `QUnit.on('runEnd')` and fill `qunit`. A failed QUnit test is not `error`; it is reported through `qunit.failures`.

## Entries

| Page | Entry | Checked by |
|------|-------|------------|
| `demo.html` | `main` (application mode) | pages |
| `syncDemo.html` | `syncDemoMain` | pages, visual |
| `asyncDemo.html` | `asyncDemoMain` | pages, visual |
| `demoMenuDialog.html` | `demoMenuDialog` | pages |
| `fileConversionDemo.html` | `runFileConversionDemo` (QUnit) | pages, logic |
| `loadFileDemo.html` | `asyncLoadFile` | pages |
| `loadXml.html` | `asyncLoadXml` | pages |
| `reference.html?score=<name>` (new) | `referenceScore` | visual |
| `logic.html` (new, QUnit) | `logicChecks` | logic |
| `timeSignatureDemo.html` (new) | `timeSignatureDemo` | pages, visual, logic |
| `beamGroupsDemo.html` (new) | `beamGroupsDemo` | pages, visual, logic |

## Picture targets

The visual checks take a picture of each `#smoosic-svg-div-N` element after `status` is `done`. A page that draws nothing (`pages` is 0) fails the visual check.
