# Quickstart: checking the schema sync

All four repositories are checked out side by side, on the `schema-sync` branch:

```
d:\github\org\SmoSchema
d:\github\org\Smoosic
d:\github\org\SmoScores
d:\github\org\Demos
```

## 1. Schema and validator (SmoSchema)

```
cd SmoSchema
npm install
npm test                                                    # sample scores, lenient and strict
node tools/validate.js samples/jsonScores/invent.json       # lenient: PASS
node tools/validate.js --strict samples/jsonScores/invent.json   # strict: PASS
```

To see strict mode reject an undefined property, add `"misspelled": 1` to any note in a copy of the sample and validate it: lenient passes, strict fails and names `misspelled`.

## 2. Smoosic saves valid scores

```
cd Smoosic
npm install                 # installs smoschema from GitHub as a dev dependency
npx tsc --noEmit
npm run test:schema-default        # default score, strict
npm run test:schema-features       # every-feature score built in code, strict, and a save/load round trip
npm run test:schema-library        # every linked score in ../SmoScores, strict (skipped without ../SmoScores)
npm run test:enum-migration        # old numeric enumerations load and save as strings
```

Each suite prints which schema copy it used (`../SmoSchema` or `node_modules/smoschema`).

Then the rest of the checks: every other `test:*` suite in package.json, `npm run types`, `npm run build`, `npm run test:demos`.

## 3. Convert the library

```
cd Smoosic
npm run convert:library -- ../SmoScores
```

Writes a `.smz` beside every score. In SmoScores the old `.json` files then move to `legacy/` with `git mv`, and the link files are updated (see [contracts/library-links.md](contracts/library-links.md)).

## 4. Library links and validation

`npm run test:schema-library` in Smoosic follows every link from `links/smoLibrary.json`, checks that each target exists, and validates every linked `.smz` in strict mode.

## 5. Demos

```
cd Demos
npm run build && npm run check     # against the published smoosic package
cd ../Smoosic && npm run test:demos   # the same checks against this checkout
```

Picture comparisons must not change. If one does, find the cause; don't update the baseline.
