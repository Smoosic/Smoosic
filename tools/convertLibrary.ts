/**
 * Convert library scores to the current .smz form, with the same code the app uses to open and
 * save a score (SmoScoreArchive.load and SmoScoreArchive.pack).
 *
 *   npm run convert:library -- <file-or-folder> [<file-or-folder> ...]
 *
 * Every .json and .smz score found is written as <same name>.smz beside the original.  The original
 * is not moved or deleted.  Folders named links, legacy, node_modules and .git are skipped, and so is
 * any .json file that isn't a score.  See specs/046-schema-sync/contracts/converter.md.
 */
import * as fs from 'fs';
import * as path from 'path';
import { noteModifierDynamicCtorInit } from '../src/smo/data/noteModifiers';
import { measureModifierDynamicCtorInit } from '../src/smo/data/measureModifiers';
import { staffModifierDynamicCtorInit } from '../src/smo/data/staffModifiers';
import { scoreModifierDynamicCtorInit } from '../src/smo/data/scoreModifiers';
import { SmoScoreArchive } from '../src/ui/fileio/scoreArchive';

// The app registers these when it starts, and loads JSZip with a script tag
noteModifierDynamicCtorInit();
measureModifierDynamicCtorInit();
staffModifierDynamicCtorInit();
scoreModifierDynamicCtorInit();
(global as any).JSZip = require('../src/common/jszip.js');

const skipFolders = ['links', 'legacy', 'node_modules', '.git'];

/** true if the text of a .json file is a score: it has staves, or the dictionary of the abbreviated form */
const isScoreJson = (file: string): boolean => {
  try {
    let text = fs.readFileSync(file, 'utf8');
    if (text.charCodeAt(0) === 0xfeff) {
      text = text.substring(1);
    }
    const json = JSON.parse(text);
    return json !== null && typeof (json) === 'object' && (Array.isArray(json.staves) || typeof (json.dictionary) === 'object');
  } catch (e) {
    return false;
  }
}
const findScores = (target: string, found: string[]) => {
  if (!fs.existsSync(target)) {
    throw new Error(`${target} does not exist`);
  }
  if (fs.statSync(target).isDirectory()) {
    fs.readdirSync(target).sort().forEach((name) => {
      const child = path.join(target, name);
      if (fs.statSync(child).isDirectory()) {
        if (!skipFolders.includes(name)) {
          findScores(child, found);
        }
      } else if (/\.smz$/i.test(name) || (/\.json$/i.test(name) && isScoreJson(child))) {
        found.push(child);
      }
    });
  } else {
    found.push(target);
  }
}

const main = async () => {
  const targets = process.argv.slice(2);
  if (targets.length === 0) {
    console.error('usage: npm run convert:library -- <file-or-folder> [<file-or-folder> ...]');
    process.exit(2);
  }
  const files: string[] = [];
  targets.forEach((target) => findScores(target, files));
  let converted = 0;
  let failed = 0;
  const destinations: Record<string, string> = {};
  for (const file of files) {
    const dest = file.replace(/\.(json|smz)$/i, '.smz');
    // a .json and a .smz with the same name would write the same file
    if (destinations[dest.toLowerCase()]) {
      failed += 1;
      console.log(`FAILED ${file}: ${destinations[dest.toLowerCase()]} is also converted to ${dest}`);
      continue;
    }
    destinations[dest.toLowerCase()] = file;
    try {
      const score = await SmoScoreArchive.load(new Uint8Array(fs.readFileSync(file)));
      const bytes = await SmoScoreArchive.pack(score);
      fs.writeFileSync(dest, bytes);
      converted += 1;
      console.log(`converted ${file} -> ${dest}`);
    } catch (e: any) {
      failed += 1;
      console.log(`FAILED ${file}: ${e?.message ?? e}`);
    }
  }
  console.log(`${converted} converted, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}
main();
