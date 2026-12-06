# Contract: MIDI import

The public interface is unchanged:

```ts
new MidiToSmo(midi /* output of parseMidi */, quantizeTicks /* 512, 1024 or 2048 */).convert(): SmoScore
```

It is used by the file dialog (`src/ui/dialogs/fileDialogs.ts`), the library export list, and the Demos checks.

## What `convert()` returns

- **Staves**: one per track that has notes. In a format 0 file, one per channel.
- **Voices**: each staff has up to 4 voices. Voice numbers are the same in every measure (research D4).
  - **Voice 1** is in every measure.
  - **Voices 2 to 4** are in a measure when they have a note there, or when a higher voice does.
- **Measure length**: every voice in a measure adds up to the measure's length (spec FR-012).
- **Ties**: `SmoTie` modifiers on the staff. The start and end selectors carry the voice the tied notes are in.
- **Triplets**: `SmoTupletTree`s on the measure, with `voice` set to the triplet's voice.
- **Metadata**: the time signature, key and tempo in effect at the start of each measure, taken from the file (FR-016).
- **No notes**: a file with no notes still returns an empty score, as today.

## Unchanged

- The constructor's arguments and `convert()`'s result type.
- A track with one part at a time gives the same score as before, apart from the time signature fix and the rests that fill a short last measure.
- MIDI export (`SmoToMidi`).
