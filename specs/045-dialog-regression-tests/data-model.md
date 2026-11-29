# Data Model: Dialog Regression Tests

There is no stored data. The "model" is the catalog of dialog checks in the Demos project (`checks/dialogCatalog.ts`) and the issues list in this feature folder.

## DialogCheck (one per dialog in the coverage list)

| Field | Type | Meaning |
|-------|------|---------|
| `name` | string | Name used in the report and with `--grep`, for example `Lines: slur`. Unique. |
| `title` | string | Exact text of the dialog's `.dlg-title`, for example `Slur Properties`. |
| `prepare` | steps | Editor actions that put the score in the state the dialog needs (keys, menu entries). Empty for dialogs that need nothing. |
| `open` | steps | How a user opens it: menu (`menuId`, entry label), ribbon (`id`), key, or `marking` (Alt+Right/Enter until `title` appears). |
| `controls` | string[] | Id suffixes of controls that must be shown, for example `thickness-text`. |
| `current` | optional `{ control, read }` | A control that must show the value the score has now; `read` is a function run in the page that returns that value from `window.smoApp`. |
| `edit` | optional `{ control, value, read, expected }` | The setting to change, the value to enter, how to read the result from the score, and what it should be. |
| `applies` | `'live'` \| `'ok'` \| `'none'` | When the dialog changes the score (R7). |
| `remove` | optional `{ read }` | For dialogs with Remove: a function that returns whether the marking is still in the score. |
| `localOnly` | optional string | Reason to skip in published mode (R8). |
| `knownIssue` | optional string | `DLG-nnn: short text`; the check is expected to fail until the issue is fixed (R8). |

Rules:
- Every coverage-list dialog has exactly one entry (SC-001).
- `edit` is required when `applies` is `live` or `ok` (SC-002).
- `remove` is required when the dialog shows a Remove button; the check fails if a Remove button is shown and `remove` is missing, or the reverse.
- A `knownIssue` id must exist in `issues.md` (SC-006).

### Steps of one check

1. Load `demo.html` (fresh context), stub `window.print`, wait for `smoDemo` done, close the help card.
2. `prepare`.
3. `open`; dialog with `title` is shown with OK and Cancel (and Remove when expected), and `controls`.
4. `current`, if given.
5. If `applies` is `live`: `edit`, score has `expected`; Cancel; score has the starting value; dialog closed.
   If `applies` is `ok`: `edit`, score unchanged; Cancel; score unchanged.
6. If `applies` is not `none`: reopen, `edit`, OK; score has `expected`; dialog closed.
7. If `remove`: reopen, Remove; marking gone.
8. If `applies` is `none`: Cancel (or the dialog's own close); dialog closed.
9. Throughout: no page or console errors (apart from the one known published-mode sound error, R8).

## Known issue (issues.md)

| Field | Meaning |
|-------|---------|
| Id | `DLG-001`, `DLG-002`, … |
| Dialog | Catalog `name` |
| What happens / What should happen | Plain description |
| How to reproduce | Steps in the editor |
| Status | `open` (marked in the check) or `fixed in 045` |
