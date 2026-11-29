# GitHub issues for the dialog problems (feature 045)

One section per issue: the title, then the body. Found by the dialog checks in the Demos project (`checks/dialogs.spec.ts`); the ids (DLG-nnn) match `issues.md` in this folder and the `knownIssue` marks in `Demos/checks/dialogCatalog.ts`.

---

## Score Layout: note spacing, zoom and measures per system are not saved, and Cancel does not undo them

**What happens**

In **Score › Score Layout**, changing Note Spacing, Zoom or Measures/System changes the score on screen, but:
- the change is not saved with the score, and
- **Cancel** does not undo it.

Page width, page height and note size work.

**Steps**

1. Parts › Create New Part/Stave › OK, so that the Score menu shows Score Layout.
2. Score › Score Layout, change Note Spacing to 2.
3. Click Cancel. Note spacing stays 2.

**Cause**

The dialog edits the score's live global layout through `reactive`, then calls `SuiScoreViewOperations.setGlobalLayout(layout, previousLayout)`. That function returns at once unless `svgScale`, `pageWidth` or `pageHeight` changed (`src/render/sui/scoreViewOperations.ts`). For any other attribute it:
- does not update `storeScore`, so the change is not saved, and
- on Cancel, does not put the old values back.

**Expected**

Every layout attribute is applied to both scores, and Cancel restores all of them. Only the repositioning of text should depend on the scale or page size changing.

The Demos check `Score: global layout` is marked as a known issue (DLG-006).

---

## Cancel keeps the text typed in the lyric, chord and annotation editors

**What happens**

In the **Lyrics**, **Chord Changes** and **Annotation** dialogs, text you type stays in the score after you click **Cancel**.

**Steps**

1. Enter a note and select it.
2. Text › Lyrics, type `la`.
3. Click Cancel. The note has the lyric.

The same happens with Text › Chord Changes and Text › Annotation.

**Cause**

The three dialogs have empty OK and Cancel handlers (`src/ui/dialogs/lyricVue.ts`, `chordChangeVue.ts`, `annotationVue.ts`). The editor puts the text in the score when editing ends, so Cancel has nothing to undo.

**Expected**

Cancel removes what was typed since the dialog opened, as Cancel does in the other dialogs. If the editors are meant to apply as you go, the dialog could offer only a Close button.

The Demos checks `Text: lyrics`, `Text: chords` and `Text: annotations` are marked as known issues (DLG-007).

---

## Pitches dialog changes the next note instead of the selected one

**What happens**

Opening **Notes › Pitches** moves the selection one note to the right. The dialog's buttons (1/2 step, octave, intervals) then change the next note, not the one you selected.

**Steps**

1. Enter a C and select it.
2. Notes › Pitches, click **1/2 step Up**.
3. The C is unchanged, and the next note changes.

**Cause**

`SuiPitchDialogVue` calls `parameters.view.tracker.moveSelectionRight()` when it opens (`src/ui/dialogs/pitch.ts`).

**Expected**

The dialog acts on the selected notes. If moving right is meant for entering letters one after another, that belongs to the letter buttons.

Also in this dialog, the **Cursor Left** and **Grow Left** buttons share the id `moveLeft`.

The Demos check `Notes: pitch` is marked as a known issue (DLG-008).

---

## Library does nothing when the library index cannot be loaded

**What happens**

When the library index (`https://smoosic.github.io/SmoScores/links/smoLibrary.json`) cannot be fetched, for example offline, clicking **Library** does nothing. No dialog opens and no message is shown.

**Steps**

1. Go offline.
2. Click Library in the left column.

**Expected**

The dialog opens with a message that the library could not be loaded, or a message is shown.

The Demos check answers the request with a local copy, so it is not affected (DLG-003).

---

## Page Layout dialog gives several fields the ids of other fields

**What happens**

In the **Page Layout** dialog (Score › Page Margins), the margin and gap fields use the ids of page-size fields:
- `page-width-input`, `page-height-input` and `svg-scale-input` for margins and gaps;
- `zoom-scale-input` twice, so two elements share the id `…-zoom-scale-input-text`.

Labels, assistive technology and tests cannot address those fields reliably.

**Expected**

Each field has its own id, for example `left-margin`, `right-margin`, `top-margin`, `bottom-margin`, `inter-gap` and `intra-gap`.

The Demos check finds these fields by their labels (DLG-004).

---

## Text bracket Cancel moves the bracket to a different list

**What happens**

After changing a text bracket (for example Cresc. Bracket) in its dialog and clicking **Cancel**, the bracket is no longer in the staff's `modifiers` list, where the Lines menu put it. It is in the staff's `textBrackets` list instead. The bracket is still drawn and saved, since both lists are drawn and saved.

**Steps**

1. Select two notes, Lines › Cresc. Bracket.
2. Select the bracket (Alt+Right) and press Enter.
3. Change Sub Text, then click Cancel.
4. `score.staves[0].modifiers` no longer has the bracket; `textBrackets` does.

**Cause**

Cancel removes the edited bracket and puts the saved copy back with `addOrReplaceTextBracket`, which adds to `textBrackets` (`src/ui/dialogs/textBracketVue.ts`, `SmoOperation.addOrReplaceBracket`).

Related: `SmoSystemStaff.removeTextBracket` adds the bracket instead of removing it. The dialog does not call it.

**Expected**

Text brackets live in one list, or Cancel puts the copy back in the list it came from; and `removeTextBracket` removes.

The Demos check reads both lists and passes (DLG-005).

---

## Durations and Grace Notes dialog buttons have no id

**What happens**

The buttons in the **Durations** and **Grace Notes** dialogs have no `id`. The templates write `:domId="getId('add-button')"`, which sets a `domid` attribute. The labels' `for` attributes therefore point at nothing.

**Expected**

`:id="getId(...)"` in `src/ui/components/dialogs/durations.vue` and `graceNotes.vue`.

Minor. The Demos checks find these buttons by their labels (DLG-011).

---

## Chord Changes menu entry tests for an existing chord the wrong way round

**What happens**

In the Text menu's **Chord Changes** entry (`src/ui/menus/text.ts`):

```ts
const lyrics = note.getChords();
const lyric = lyrics.length > 0 ? null : lyrics[0];
```

The dialog gets no chord when the note has one, and `undefined` when it has none.

**Expected**

`lyrics.length > 0 ? lyrics[0] : null`, as in the Lyrics entry.

Found by reading the code. The Demos chord check does not reach a second opening, so it is not confirmed in the UI (DLG-012).
