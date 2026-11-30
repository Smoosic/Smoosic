/**
 * Shared code for the schema suites: find the SMO schema package, validate score documents with it,
 * and walk the SmoScores library.
 *
 * The schema lives in SmoSchema.  When that repository is checked out beside this one (../SmoSchema),
 * the suites use it, so a schema change can be tested before it is published; otherwise they use the
 * smoschema dev dependency in node_modules.
 */
import * as fs from 'fs';
import * as path from 'path';
import { SmoScore } from '../src/smo/data/score';
import { noteModifierDynamicCtorInit } from '../src/smo/data/noteModifiers';
import { measureModifierDynamicCtorInit } from '../src/smo/data/measureModifiers';
import { staffModifierDynamicCtorInit } from '../src/smo/data/staffModifiers';
import { scoreModifierDynamicCtorInit } from '../src/smo/data/scoreModifiers';

// The smo layer registers its deserialization factories at app start; do the same here.
noteModifierDynamicCtorInit();
measureModifierDynamicCtorInit();
staffModifierDynamicCtorInit();
scoreModifierDynamicCtorInit();
// In the application JSZip is a global from a script tag.
(global as any).JSZip = require('../src/common/jszip.js');

export interface ValidationResult {
  valid: boolean,
  errors: any[]
}
interface SmoSchemaPackage {
  schema: any,
  createValidator: (options: { strict: boolean }) => (score: any) => ValidationResult,
  formatErrors: (errors: any[], max?: number) => string[]
}

/** The folder beside this repository's root, e.g. ../SmoSchema */
export const siblingFolder = (name: string): string => path.resolve(__dirname, '..', '..', name);

const loadSchemaPackage = (): { pkg: SmoSchemaPackage, source: string } => {
  const sibling = siblingFolder('SmoSchema');
  const siblingPackage = path.join(sibling, 'package.json');
  if (fs.existsSync(siblingPackage) && JSON.parse(fs.readFileSync(siblingPackage, 'utf8')).name === 'smoschema') {
    return { pkg: require(path.join(sibling, 'index.js')), source: sibling };
  }
  let resolved = '';
  try {
    resolved = require.resolve('smoschema');
  } catch (e) {
    throw new Error('The smoschema package was not found.  Check out SmoSchema beside Smoosic, or run npm install.');
  }
  return { pkg: require(resolved), source: path.dirname(resolved) };
}
const loaded = loadSchemaPackage();
/** where the schema came from, for the suite's first line */
export const schemaSource: string = loaded.source;
/** the schema's $id */
export const schemaId: string = loaded.pkg.schema['$id'];
const strictCheck = loaded.pkg.createValidator({ strict: true });
const lenientCheck = loaded.pkg.createValidator({ strict: false });

/** Validate a score document in strict mode */
export const validateStrict = (doc: any): ValidationResult => strictCheck(doc);
/** Validate a score document in lenient mode */
export const validateLenient = (doc: any): ValidationResult => lenientCheck(doc);
/** Readable error lines */
export const formatErrors = (errors: any[], max: number = 10): string[] => loaded.pkg.formatErrors(errors, max);

/** The options the app uses for a full save (.smz and the 'Validation' .json) */
export const fullSaveOptions = { skipStaves: false, useDictionary: false, preserveStaffIds: false };
/** The score document as the app saves it */
export const saveDocument = (score: SmoScore): any => JSON.parse(JSON.stringify(score.serialize(fullSaveOptions)));

/**
 * A small check counter shared by the suites: prints PASS/FAIL lines and exits non-zero at the end
 * if anything failed.
 */
export class Checks {
  failures: number = 0;
  passes: number = 0;
  check(name: string, condition: boolean, detail?: string | string[]) {
    if (condition) {
      this.passes += 1;
      console.log(`PASS ${name}`);
    } else {
      this.failures += 1;
      const lines = Array.isArray(detail) ? detail : (detail ? [detail] : []);
      console.log(`FAIL ${name}`);
      lines.forEach((line) => console.log(`    ${line}`));
    }
  }
  /** Validate a document strictly and record the result */
  strict(name: string, doc: any) {
    const result = validateStrict(doc);
    this.check(name, result.valid, formatErrors(result.errors));
    return result.valid;
  }
  finish() {
    console.log(this.failures ? `${this.failures} failed, ${this.passes} passed` : `all ${this.passes} checks passed`);
    process.exit(this.failures ? 1 : 0);
  }
}

/** Every value in a document, with its path, for checks such as 'no numbers where names belong' */
export const walkDocument = (value: any, visit: (path: string, key: string, value: any) => void, at: string = '') => {
  if (Array.isArray(value)) {
    value.forEach((item, ix) => walkDocument(item, visit, `${at}/${ix}`));
  } else if (value !== null && typeof (value) === 'object') {
    Object.keys(value).forEach((key) => {
      visit(`${at}/${key}`, key, value[key]);
      walkDocument(value[key], visit, `${at}/${key}`);
    });
  }
}

/**
 * Ids like 'smo1234' come from a counter that moves on every load, so number them in order of
 * appearance before comparing two documents.
 */
export const canonicalIds = (text: string): string => {
  const seen: Record<string, string> = {};
  return text.replace(/\b(smo|auto)\d+\b/g, (id) => {
    if (!seen[id]) {
      seen[id] = 'id' + Object.keys(seen).length;
    }
    return seen[id];
  });
}

export interface LibraryLink {
  /** the link file it came from */
  from: string,
  format: string,
  name: string,
  url: string,
  /** the file in the repository the url names */
  file: string
}
export const libraryUrlPrefix = 'https://smoosic.github.io/SmoScores/';
/**
 * Follow every link from links/smoLibrary.json.
 * @param root the SmoScores folder
 * @returns the links found (scores and link files), and links whose file doesn't exist
 */
export const walkLibrary = (root: string): { links: LibraryLink[], missing: LibraryLink[], linkFiles: string[] } => {
  const links: LibraryLink[] = [];
  const missing: LibraryLink[] = [];
  const linkFiles: string[] = [];
  const toFile = (url: string) => path.join(root, decodeURI(url.substring(libraryUrlPrefix.length)));
  const visitFile = (file: string) => {
    if (linkFiles.includes(file)) {
      return;
    }
    linkFiles.push(file);
    const lib = JSON.parse(fs.readFileSync(file, 'utf8'));
    (lib.children ?? []).forEach((child: any) => {
      const url: string = child.url ?? '';
      const link: LibraryLink = {
        from: path.relative(root, file), format: child.format, name: child.metadata?.name ?? '', url,
        file: url.startsWith(libraryUrlPrefix) ? toFile(url) : ''
      };
      links.push(link);
      if (!link.file || !fs.existsSync(link.file)) {
        missing.push(link);
      } else if (child.format === 'library') {
        visitFile(link.file);
      }
    });
  }
  visitFile(path.join(root, 'links', 'smoLibrary.json'));
  return { links, missing, linkFiles };
}
