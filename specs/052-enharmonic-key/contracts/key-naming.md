# Contract: key naming for transposed parts

## `SmoMusic.vexKeySigWithOffset(vexKey: string, offset: number, enharmonic = false): string`

Returns a lower-case key name:
1. Work out the key `offset` half steps from `vexKey`, as today. The name is normalised by `toValidKeySignature` (a#→bb, g#→ab, d#→eb, cb→b).
2. If the result is not on an enharmonic pair (`c#`/`db`, `f#`/`gb`), return it.
3. If `offset === 0`:
   - return `vexKey` as written (lower case) if it is on a pair, so `gb` stays `gb`;
   - otherwise return the result.
4. Otherwise:
   - the default is the sharp name when `keyFifths(vexKey) > 0`, the flat name when `< 0`, and today's name (`c#`, `f#`) when 0;
   - if `enharmonic`, return the other name of the pair, else the default.

**Round trip**: for every key `k`, every offset `o` and either flag `e`:
`vexKeySigWithOffset(vexKeySigWithOffset(k, o, e), -o, e)` names the same key as `k`. The only exception is a concert key on a pair whose part key has one name after the normalisation in step 1: concert C# +2 gives Eb, which comes back as Db. That is today's behaviour.

| Concert | Offset | `enharmonic: false` | `enharmonic: true` |
|---|---|---|---|
| b | 2 | c# | db |
| e | 2 | f# | gb |
| ab | -2 | gb | f# |
| eb | 3 | gb | f# |
| f# | 7 | c# | db |
| gb | 7 | db | c# |
| c | 1 | c# | db |
| c | 6 | f# | gb |
| gb | 0 | gb | gb |
| eb | 2 | f | f |

## `SmoMusic.vexKeySignatureTranspose(key, transposeIndex, enharmonic = false)`

The same as above, with the first letter capitalised, as today.

## `SmoInstrument.enharmonicKey: boolean`

Default false, and saved only when true. Changing it through `SuiScoreViewOperations.changeInstrument`:
- renames the part key of every measure the instrument covers that is on a pair;
- respells those measures' notes;
- is one undo step.

## Instrument Properties dialog

A toggle labelled "Enharmonic key (Db for C#, Gb for F#)", with dom id `<dialog>-enharmonic-key`. It sets `instrument.enharmonicKey` on commit.
