# Tasks: Enharmonic key choice for transposed parts

**Input**: Design documents from `specs/052-enharmonic-key/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/key-naming.md, quickstart.md

**Tests**: Requested by the spec. They are unit tests in a new suite, plus Demos dialog and logic checks.

## Phase 1: Setup

- [X] T001 In ../SmoSchema, on a new branch `enharmonic-key`:
  - add `SmoInstrument.properties.enharmonicKey` (`{ "description": "use the other name of a transposed part key in C#/Db or F#/Gb", "type": "boolean", "default": false }`) to smoosic-schema.json;
  - set version 2.4.0 in package.json;
  - run `npm test`.
- [X] T002 Create tests/enharmonicKey.ts, with:
  - the dynamic constructor inits and a `check` helper;
  - a `clarinetScore(concertKey, enharmonic)` builder: a default score whose staff has an instrument with `keyOffset` 2, mapped through `updateInstrumentOffsets`, with the concert key set by `addKeySignature`;
  - a `partKey(score, measure)` reader.

  Add `"test:enharmonic-key"` to package.json.

## Phase 2: Foundational

- [X] T003 In src/smo/data/music.ts, rewrite `vexKeySigWithOffset(vexKey, offset, enharmonic = false)` to the contract in contracts/key-naming.md: the pair map, offset 0 keeps the key as written, the direction default, and the flag swap. Give `vexKeySignatureTranspose` the same optional `enharmonic` argument.
- [X] T004 In src/smo/data/staffModifiers.ts:
  - add `enharmonicKey` to `SmoInstrumentParams`, `SmoInstrumentBooleanParams`, `defaults` (false) and the constructor (`params.enharmonicKey ?? false`);
  - make `eq()` compare `SmoInstrumentBooleanParams` (research D9).
- [X] T005 In src/smo/data/measure.ts, add the `enharmonicKey` display attribute (research D3):
  - a field (default false) in `defaults`, `defaultAttributes` and `displayAttributes`, read from params in the constructor;
  - the constructor names the key with `vexKeySigWithOffset(key, transposeIndex, this.enharmonicKey)`;
  - `getDefaultMeasure` passes `obj.enharmonicKey` when it converts to concert;
  - `clone` copies the flag.

## Phase 3: User Story 1 - A transposed part reads in the expected key (P1)

**Goal**: The default naming follows the concert key, and an untransposed staff keeps Gb (FR-002, FR-004, FR-006).
**Independent test**: The US1 checks in tests/enharmonicKey.ts pass.

- [X] T006 [US1] In tests/enharmonicKey.ts, check:
  - the contract table, and the round trip for every key in the key dialog, offsets −12 to 24, and both flags;
  - US1 scenarios 1 to 6: clarinet in concert B reads in C# with notes in sharps; Ab with −2 reads in Gb; E with 2 reads in F#; C with 1 and 6 reads in Db and F#; Gb on an untransposed staff stays Gb, including when drawn by `vexKeySignatureTranspose(key, 0)`.
- [X] T007 [US1] Make the US1 checks pass. With T003 in place, fix whatever the checks find in src/smo/data/score.ts `addKeySignature` and src/smo/data/systemStaff.ts `updateInstrumentOffsets`, passing the measure's and the instrument's flag (research D4 table).

## Phase 4: User Story 2 - The user picks the other spelling for an instrument (P1)

**Goal**: The instrument setting renames the part key and respells the notes, from the dialog, as one undo step (FR-001, FR-003, FR-005, FR-009).
**Independent test**: The US2 checks pass.

- [X] T008 [US2] In tests/enharmonicKey.ts, check US2 scenarios 1 to 7 with `SmoOperation.changeInstrument`:
  - B with 2 → Db, with notes in flats;
  - Ab with −2 → F#;
  - a part key with one name (F) is unchanged;
  - a key change from C# to F# gives Db then Gb;
  - two instruments on one staff each keep their own choice;
  - turning the setting off goes back to C# and sharps;
  - an untransposed instrument is unchanged.
- [X] T009 [US2] In src/smo/data/systemStaff.ts `updateInstrumentOffsets`:
  - get the concert key with the measure's old flag, and the target key with the new instrument's flag;
  - respell through `transposeToOffset`, and set `measure.enharmonicKey`.
- [X] T010 [US2] In src/render/sui/scoreViewOperations.ts `changeInstrument`, record a whole-score undo step (`_undoScore`) instead of measure buffers (research D6).
- [X] T011 [US2] In src/ui/components/dialogs/instrumentProperties.vue, add a toggle with domId `getId('enharmonic-key')`, labelled "Enharmonic key (Db for C#, Gb for F#)", bound to `instrument.enharmonicKey`, beside the transposition field.

## Phase 5: User Story 3 - The choice lasts (P1)

**Goal**: The flag and the key names survive every rebuild, and the concert key never changes (FR-007, FR-008).
**Independent test**: The US3 checks pass.

- [X] T012 [US3] In tests/enharmonicKey.ts, check US3 scenarios 1 to 8 with the flag on, for a clarinet in concert B and a horn (+7) in concert Gb. After each step, check the part key, the note spellings and the concert key:
  - save and load (`serialize` and `SmoScore.deserialize`);
  - undo of a note edit (MEASURE, COLUMN and RECTANGLE buffers);
  - paste (`PasteBuffer`);
  - adding a measure;
  - a key change;
  - an instrument change, and its undo through a SCORE buffer;
  - `setTransposing` then `setNonTransposing`;
  - a part view (`SmoSystemStaff.deserialize` of a serialized staff);
  - an old score with no flag loads with the flag off.
- [X] T013 [US3] Pass the flag at every conversion site in the research D4 table:
  - src/smo/data/systemStaff.ts `deserialize`: set `measureObj.enharmonicKey` from the instrument at that measure index before the constructor;
  - src/smo/data/score.ts: `serializeColumnMapped`, `setTransposing`, `setNonTransposing` (also set the measure flag) and `addStaff`;
  - src/smo/xform/undo.ts: `addMeasureDisplayState` carries `enharmonicKey`; the column and measure branches convert with the JSON flag;
  - src/smo/xform/copypaste.ts: the copy conversion uses the source measure's flag; `pasteSelections` converts with it and sets `ser.enharmonicKey`;
  - src/render/sui/scoreView.ts `replaceMeasureView`: convert with `serialized.enharmonicKey`.

## Phase 6: User Story 4 - MusicXML keeps the key a part is written in (P2)

**Goal**: Import reads Db and Gb, sets the flag from the file, and export round-trips (FR-010, FR-011).
**Independent test**: The US4 checks pass.

- [X] T014 [US4] (Done as: unit checks of `XmlToSmo.keyForFifths` and `SmoSystemStaff.enharmonicKeysFromPartKeys` in tests/enharmonicKey.ts, because the MusicXML code needs a browser DOM; the whole import and export goes in the Demos logic check, T019.) In tests/enharmonicKey.ts, build small MusicXML strings (one part, `<transpose><chromatic>-2</chromatic>`, `<fifths>`) and check:
  - fifths −5 imports in Db with the flag on;
  - fifths 7 imports in C# with the flag off;
  - fifths −6 with no transposition imports in Gb;
  - export of the Db part writes `<fifths>-5</fifths>`, and importing it again gives Db.
- [X] T015 [US4] In src/smo/mxml/xmlToSmo.ts:
  - map fifths −5 → `db` and −6 → `gb`;
  - after a staff is built, set each transposing instrument's flag from the first measure it covers whose key is on a pair (research D7), and set that instrument's measures' flags.

## Phase 7: Polish and cross-cutting

- [X] T016 In tests/featureScore.ts, give the feature score an instrument with `enharmonicKey: true`. Point the Smoosic lock at the SmoSchema branch, run `test:schema-features`, `test:schema-library` and `test:schema-default`, and check the feature score uses the new property.
- [X] T017 [P] Add a changes.md entry, and regenerate types/ (`npm run types`, then `npm run build`). Keep only the types diffs this feature causes.
- [X] T018 Run tsc, all unit suites and `npm run build`.
- [X] T019 In Demos:
  - add an Instrument dialog entry in checks/dialogCatalog.ts that sets the `enharmonic-key` toggle and reads `measureInstrumentMap[0].enharmonicKey`, local only;
  - add a logic check in src/checks/logicChecks.ts: a Bb part in concert B reads in C#, in Db after `changeInstrument` with the flag, and in C# after undo; skipped for the published Smoosic.

  Run `npm run test:demos`, check no picture changed, restore `Demos/build`, and type-check against the published Smoosic.
- [ ] T020 Commit, push and open PRs: SmoSchema, then Smoosic, then Demos, with the merge order noted. Before the PR, set Smoosic's lock back to the SmoSchema main after it merges, or note the step in the PR.

## Dependencies

- T001 comes before T016. T002 comes before the story phases.
- T003 to T005 (foundational) come before every story.
- US1 comes before US2 and US3, which change the same functions. US4 depends only on the foundational tasks.
- The polish tasks come after the stories.

## Parallel opportunities

- T001 (SmoSchema) can run alongside T002 to T005.
- T017 can run alongside T018's preparation.
- The test tasks share one file, so they run in sequence.

## Implementation strategy

US1 with the foundational tasks fixes the default naming and the Gb bug. US2 adds the setting the user asked for. US3 makes it last, and is needed before release. US4 keeps MusicXML parts in their written keys.
