# Contract: SmoScores link files

The format is unchanged. Each link file:

```json
{
  "format": "library",
  "metadata": { "name": "...", "type": "collection", "tags": ["..."] },
  "children": [
    {
      "format": "smoosic | mxml | library",
      "metadata": { "name": "...", "composer": "...", "tags": ["..."] },
      "url": "https://smoosic.github.io/SmoScores/<path>"
    }
  ]
}
```

- `smoLibrary.json` is the root. Every link file must be reachable from it.
- `smoosic` entries point at `.smz` files; `mxml` entries at `.xml`, `.mxl` or `.musicxml` files; `library` entries at other link files. (The library dialog expands a folder by its URL, so a section must be its own link file; an inline `children` list without a URL can't be opened.)
- Every URL, with `https://smoosic.github.io/SmoScores/` removed, must name a file in the repository.
- `tags` belong inside `metadata`.
- New: `links/shows.json`, linked from `smoLibrary.json`, with one section per show folder: `links/lotr.json` (LOTR) and `links/peterpan.json` (Peter Pan). Names and composers come from each score's own score info.
- Removed: `links/samples.json`.
- Not linked: `miditest/`, `legacy/`, the root-level duplicate scores, `trumpet/BeethovenOp21-old`.
