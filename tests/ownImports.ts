/**
 * Checks that the source doesn't import from the package itself ('smoosic').  The package's types are the
 * build's own output, so such an import fails with TS2307 whenever they aren't found.
 *
 * Run with: npm run test:own-imports
 */
import * as fs from 'fs';
import * as path from 'path';

const srcRoot = path.resolve(__dirname, '..', 'src');
const sourceFiles = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const full = path.join(dir, entry.name);
  return entry.isDirectory() ? sourceFiles(full) : (/\.(ts|vue|js)$/.test(entry.name) ? [full] : []);
});
const files = sourceFiles(srcRoot);
const ownImport = /(\bfrom\s*|\bimport\s*\(?\s*|\brequire\s*\(\s*)['"]smoosic['"/]/;
const found = files.filter((file) => ownImport.test(fs.readFileSync(file, 'utf8')));
const enough = files.length > 100 && files.some((file) => file.endsWith('.vue'));
console.log(`${enough ? 'PASS' : 'FAIL'} I1 the source files are found (${files.length})`);
console.log(`${found.length === 0 ? 'PASS' : 'FAIL'} I2 no file imports from 'smoosic' ${found.map((file) => path.relative(srcRoot, file)).join()}`);
if (!enough || found.length > 0) {
  process.exitCode = 1;
} else {
  console.log('all checks passed');
}
