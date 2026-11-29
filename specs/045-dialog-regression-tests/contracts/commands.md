# Contract: Commands and Test Hook

## Commands (Demos `package.json`)

| Command | Behaviour |
|---------|-----------|
| `npm run check:dialogs` | Runs `checks/dialogs.spec.ts` against whatever Smoosic the Demos were last built with (`build/smoosic-source.json`). Exit code non-zero if any dialog check fails (a known issue that still happens counts as passing). |
| `npm run check:dialogs -- --grep "Lines: slur"` | Runs only the matching dialog check(s). |
| `npm run check` | build (published) → typecheck → pages → logic → **dialogs** → visual. |
| `npm run check:local` | build:local → typecheck:local → pages → logic → **dialogs** → visual. |
| Smoosic `npm run test:demos` | Unchanged script (`npm --prefix ../Demos run check:local`); now includes the dialog checks. |

The report (`checks/report`) lists each dialog check by `name`, with its steps; a failure shows the step and the error text (FR-017). Each run prints which Smoosic it checks (existing `announceSource`).

## Test hook (Demos `src/demoStatus.ts`)

- After a page's entry returns its `SuiApplication`, `runDemo` sets `window.smoApp` to it. Pages whose entry returns nothing leave it undefined.
- Only checks read it. It is not part of the demos' public example code, and nothing in a page uses it.
- Checks use only the public Smoosic API through it: `smoApp.view.score`, `smoApp.view.renderer.updatePromise()`, and `smoApp.view.tracker` for reading the selection.

## Page stubs used by the dialog checks

- `window.print` is replaced before the page loads with a function that counts calls (`window.__printCalls`).
