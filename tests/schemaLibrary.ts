/**
 * The score library in SmoScores: every link from links/smoLibrary.json works, every link file is
 * reachable, and every linked Smoosic score is a current .smz whose document matches the SMO schema
 * in strict mode.  Skipped when SmoScores isn't checked out beside Smoosic.  See specs/046-schema-sync.
 *
 * Run with: npm run test:schema-library
 */
import * as fs from 'fs';
import * as path from 'path';
import { SmoScoreArchive } from '../src/ui/fileio/scoreArchive';
import { Checks, schemaSource, schemaId, siblingFolder, walkLibrary, validateStrict, formatErrors } from './schemaHelpers';

const root = siblingFolder('SmoScores');
if (!fs.existsSync(path.join(root, 'links', 'smoLibrary.json'))) {
  console.log(`SKIP the library suite: SmoScores is not checked out at ${root}`);
  process.exit(0);
}
console.log(`schema: ${schemaId} from ${schemaSource}`);
console.log(`library: ${root}`);
const checks = new Checks();

const main = async () => {
  const { links, missing, linkFiles } = walkLibrary(root);
  checks.check(`every link resolves to a file (${links.length} links)`, missing.length === 0,
    missing.map((link) => `${link.from}: ${link.name} -> ${link.url}`));

  // every link file can be reached from the library
  const allLinkFiles = fs.readdirSync(path.join(root, 'links')).filter((name) => name.endsWith('.json'))
    .map((name) => path.join(root, 'links', name));
  const unreachable = allLinkFiles.filter((file) => !linkFiles.includes(file));
  checks.check(`every link file is reachable from smoLibrary.json (${linkFiles.length} files)`, unreachable.length === 0,
    unreachable.map((file) => path.relative(root, file)));

  // entries are well formed: only format, metadata, url and children; tags inside metadata
  const malformed: string[] = [];
  linkFiles.forEach((file) => {
    const lib = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (/""|''/.test(lib.metadata?.name ?? '')) {
      malformed.push(`${path.relative(root, file)}: its name ${lib.metadata.name} has a doubled quote`);
    }
    (lib.children ?? []).forEach((child: any) => {
      const extra = Object.keys(child).filter((key) => !['format', 'metadata', 'url', 'children'].includes(key));
      if (extra.length) {
        malformed.push(`${path.relative(root, file)}: ${child.metadata?.name} has ${extra.join(', ')}`);
      }
      if (!child.metadata || typeof (child.metadata.name) !== 'string' || !child.metadata.name.length) {
        malformed.push(`${path.relative(root, file)}: an entry has no name (${child.url})`);
      } else if (/""|''/.test(child.metadata.name)) {
        malformed.push(`${path.relative(root, file)}: ${child.metadata.name} has a doubled quote`);
      }
    });
  });
  checks.check('every library entry is well formed', malformed.length === 0, malformed);

  // the formats match the files
  const wrongFormat = links.filter((link) => link.file && (
    (link.format === 'smoosic' && !/\.smz$/i.test(link.file)) ||
    (link.format === 'mxml' && !/\.(xml|mxl|musicxml)$/i.test(link.file)) ||
    (link.format === 'library' && !/\.json$/i.test(link.file))));
  checks.check('Smoosic scores are .smz, MusicXML scores are .xml, .mxl or .musicxml', wrongFormat.length === 0,
    wrongFormat.map((link) => `${link.from}: ${link.name} (${link.format}) -> ${path.relative(root, link.file)}`));

  // every linked Smoosic score validates in strict mode, and loads
  const scores = links.filter((link) => link.format === 'smoosic' && link.file && fs.existsSync(link.file));
  const seen = new Set<string>();
  for (const link of scores) {
    if (seen.has(link.file)) {
      continue;
    }
    seen.add(link.file);
    const name = path.relative(root, link.file);
    const bytes = new Uint8Array(fs.readFileSync(link.file));
    let doc: any = null;
    try {
      doc = JSON.parse(await SmoScoreArchive.unpack(bytes));
    } catch (e: any) {
      checks.check(`${name} can be read`, false, e?.message);
      continue;
    }
    const result = validateStrict(doc);
    checks.check(`${name} validates in strict mode`, result.valid, formatErrors(result.errors, 5));
    let loaded = true;
    try {
      await SmoScoreArchive.load(bytes);
    } catch (e) {
      loaded = false;
    }
    checks.check(`${name} loads`, loaded);
  }
  checks.check(`the library links Smoosic scores (${seen.size})`, seen.size > 0);
  checks.finish();
}
main();
