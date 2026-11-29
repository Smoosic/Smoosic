# Before and After Results: Remove Unused Legacy Dialogs

## Before the change (2026-11-28, T001)

- `npx tsc --noEmit -p .`: clean (exit 0).
- Unit suites: all 27 `test:*` scripts other than `test:demos` passed (exit 0).
  - The suites: attached-text, global-layout-reposition, staff-line-geometry, multimeasure-rest, select-voice, time-range-select, voice-copy-paste, promise-helpers, score-change-state, page-divisions, text-drag-placement, rehearsal-measure-number, key-distance-transposition, create-part, move-part, beam-dotted, beam-groups, quick-beam, measure-fill, rebar-measures, dynamics-font-size, delete-special, time-signature-display, autosave, paste-special, score-archive, paste-into-measure.
- `npm run test:demos` (Demos check:local against Smoosic 2.0.6 local): exit 0.
  - Pages: 9 passed.
  - Logic: 2 passed. `logic.html` 35/35 QUnit; `fileConversionDemo.html` 5/5 QUnit.
  - Visual: 12 passed.

## After the change (2026-11-28, T021–T027)

- `npx tsc --noEmit -p .`: clean.
- `npx tsc --noEmit --noUnusedLocals -p .`: no reports left in the files whose class was removed. In the other touched files, the old-framework imports are gone. Unrelated unused imports that were already there are left as they were.
- `npm run build`: compiled.
- Unit suites: all 27 passed, the same as before.
- `npm run test:demos`: exit 0, with the same counts as before.
  - Pages: 9 passed.
  - Logic: 2 passed (35/35 and 5/5 QUnit).
  - Visual: 12 passed.
  - `typecheck:local` compiled the custom-dialog example against the regenerated `types/`.
- Guaranteed names (contracts/public-api.md): all still declared in `types/`.
- Search check: the only remaining mentions of removed names are `ctor:` label strings, "Vue-based replacement for …" comments and the language text data.

### Dialogs opened in Chromium (T024)

These were opened from the Demos `demo.html` page (local build) through the ribbon or menus, and cancelled. Each opened with OK and Cancel, and none caused page or console errors:
- key signature (ribbon)
- tempo (ribbon)
- time signature (ribbon)
- library (left column)
- add measures (Measure menu)
- custom tuplet (Tuplets menu, after entering a note)
- tab stave (Parts menu)

### Follow-up: marking dialogs without adapters, tie dialog in Vue (2026-11-28)

After the slur, hairpin, pedal marking, volta, text bracket and rehearsal mark dialogs were changed to keep their own state, and the tie dialog was rewritten in the Vue style:
- `npx tsc --noEmit -p .`: clean. `npm run build`: compiled (run after `npm run types`).
- Unit suites: all 27 passed.
- `npm run test:demos`: exit 0; pages 9, logic 2 (35/35 and 5/5 QUnit), visual 12, the same as before.
- In Chromium, on the Demos `demo.html` page (local build), each marking was added from the Lines, Measure or Text menu, selected with Alt+Right and opened with Enter. Each dialog opened, one field was changed, and Cancel closed it, with no page or console errors:
  - slur (thickness), hairpin (height), tie (control point 1, and line 1 set to No Line), pedal marking (depress text), text bracket (superscript), volta (Y offset), rehearsal mark (symbol).
  - For the tie, the arc disappeared from the score when the line was set to No Line, and came back after Cancel.

### Found along the way (not caused by this feature)

- `npm run types` also rebuilds `build/smoosic.js` using `tsconfig-types.json`, and that bundle is broken: the `library.vue` template module contains the compiled `tools/parseSoundXml.js` (it calls `fs.readFileSync`). Any page using that bundle fails while loading. The same thing happens at the last commit (checked in a temporary worktree), so it was already there. Run `npm run build` after `npm run types`. The first Demos run in this feature failed for this reason; it passed after rebuilding.
- `npm run types` does not delete declarations of removed modules. The stale `types/src/ui/dialogs/{library,tabNote,audioSettings}.d.ts` were deleted by hand.
- The committed `types/` folder was out of date with the source before this feature. Regenerating it also updates about 20 unrelated declarations and adds 4 that were missing (`pageDivisions`, `scoreChangeState`, `staffLineGeometry`, `unsavedChanges`).
