# Quickstart: Checking the Legacy Dialog Removal

## Prerequisites

- Smoosic and Demos are checked out side by side (`../Demos`), with `npm install` done in both.
- Playwright's Chromium is installed in Demos (`npx playwright install chromium`).

## 1. Record the results before the change (before editing)

From the Smoosic folder:

```sh
npx tsc --noEmit -p .
npm run test:<suite>          # each test:* script except test:demos
npm run test:demos            # Demos check:local: pages, logic, visual
```

Write down which commands passed or failed, the QUnit totals and the Playwright counts.

## 2. After the change

From the Smoosic folder:

```sh
npx tsc --noEmit -p .                     # must be clean
npx tsc --noEmit --noUnusedLocals -p .    # no reports in the files this feature touched
npm run types                             # regenerate declarations
npm run build
npm run test:<suite>                      # same results as step 1
npm run test:demos                        # same counts as step 1
```

What to expect:
- The type check is clean.
- The unit suites give the same results as before.
- The Demos local check passes with the same page, logic and visual counts. This includes `customMenuDialog.html` and `typecheck:local`, which proves the framework API is still there.

## 3. Search check (SC-001)

Search `src/` and `types/` for each name in [contracts/public-api.md](contracts/public-api.md) under "Removed". The only remaining matches should be:
- `ctor:` label strings,
- comments in the `*Vue.ts` files,
- the `language_*.js/json` text data.

## 4. In the app (SC-002)

Run `npm run server` in Smoosic, open the app, and with a note or measure selected, open each dialog and apply one change, then cancel once:

| Dialog | How to open it |
|--------|----------------|
| Tempo | ribbon tempo button, or `t` key binding |
| Key signature | ribbon key-signature button, or `/` then `k` |
| Time signature | ribbon time button |
| Insert measures | measure menu |
| Library | ribbon library button |
| Custom tuplet | tuplet menu |
| Tab stave | parts menu |
| Slur, hairpin, pedal marking, volta, text bracket, rehearsal mark | select the item, then edit it (modifier dialog) |
| Tie | select a tie, then edit it; this is the dialog that still uses the old framework |

Each dialog should open, apply its change, and leave the score unchanged when cancelled, exactly as before.
