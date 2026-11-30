# Contract: library converter

```
npm run convert:library -- <file-or-folder> [<file-or-folder> ...]
```

Runs `tools/convertLibrary.ts` in Smoosic with ts-node.

- Finds every `*.json` and `*.smz` score under the given folders, or takes the given files. Skips `links/`, `legacy/`, `node_modules/` and `.git/`, and any `.json` that isn't a score (no `staves` and no `dictionary`).
- For each score it calls `SmoScoreArchive.load(bytes)` and then `SmoScoreArchive.pack(score)`, the same calls the app uses to open and to save, and writes `<same name>.smz` beside the source. An existing `.smz` is replaced by its re-saved version.
- Prints one line per file (`converted <src> -> <dest>` or `FAILED <src>: <reason>`) and a summary. Exit code 1 if any file failed.
- It doesn't move or delete source files. The library PR does that with `git mv`, so history follows the files.
