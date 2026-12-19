/**
 * Guards the move to VexFlow 5 (specs/053-vexflow-5, research D6 and D10).
 *
 * 1. VexFlow 5 renamed its snake_case options and properties to camelCase.  Code that reaches VexFlow
 *    through `any` still compiles with an old name, and the option is then silently ignored.  This
 *    suite fails if a VexFlow 4 name is used as a property or option in the render code.  A few of
 *    the names are also Smoosic's own saved fields (a tuplet's num_notes, a tie's y_shift); a line
 *    that reads Smoosic's field is marked with the comment `// smo name`.
 * 2. Only src/common/vex.ts imports VexFlow.
 * 3. Smoosic's TextFormatter measures text as it did with VexFlow 4.
 *
 * Run with: npm run test:vex5-names
 */
import * as fs from 'fs';
import * as path from 'path';
import { TextFormatter } from '../src/common/textformatter';
import { TimesFont } from '../src/styles/font_metrics/times_metrics';

let failures = 0;
const check = (name: string, condition: boolean, detail?: string) => {
  if (condition) {
    console.log(`PASS ${name}`);
  } else {
    failures += 1;
    console.log(`FAIL ${name}${detail ? ' -- ' + detail : ''}`);
  }
};

const root = path.join(__dirname, '..');
/** Every .ts and .vue file under a directory, as paths relative to the repo root */
const sourceFiles = (dir: string): string[] => {
  const rv: string[] = [];
  const walk = (d: string) => {
    fs.readdirSync(path.join(root, d), { withFileTypes: true }).forEach((entry) => {
      const rel = path.join(d, entry.name);
      if (entry.isDirectory()) {
        walk(rel);
      } else if (/\.(ts|vue)$/.test(entry.name)) {
        rv.push(rel);
      }
    });
  };
  walk(dir);
  return rv;
};

/** VexFlow 4 names that VexFlow 5 renamed (research D6) */
const vex4Names = ['render_options', 'stem_direction', 'auto_stem', 'num_notes', 'notes_occupied', 'num_beats',
  'beat_value', 'first_note', 'last_note', 'first_indices', 'last_indices', 'spacing_between_lines_px',
  'space_above_staff_ln', 'space_below_staff_ln', 'num_lines', 'y_shift', 'x_shift', 'line_shift', 'left_shift_px',
  'right_shift_px', 'glyph_font_scale', 'number_of_measures', 'canonical_notes', 'draw_stem',
  'draw_stem_through_stave', 'dot_shiftY', 'stave_line_distance', 'font_scale', 'text_line'];
// as a property (.name) or an option key (name:), not inside a string
const namePattern = new RegExp(`(\\.(${vex4Names.join('|')})\\b)|(\\b(${vex4Names.join('|')})\\s*:)`);

const renderFiles = ['src/common', 'src/render/vex', 'src/render/sui'].flatMap(sourceFiles);
const oldNames: string[] = [];
renderFiles.forEach((file) => {
  fs.readFileSync(path.join(root, file), 'utf8').split(/\r?\n/).forEach((line, ix) => {
    const code = line.replace(/\/\/.*$/, '').replace(/'[^']*'|"[^"]*"|`[^`]*`/g, '');
    if (namePattern.test(code) && !/\/\/ smo name/.test(line) && !/^\s*(\*|\/\*)/.test(line)) {
      oldNames.push(`${file}:${ix + 1}: ${line.trim()}`);
    }
  });
});
check('the render code uses no VexFlow 4 option or property names', oldNames.length === 0,
  '\n  ' + oldNames.join('\n  '));

const allFiles = ['src', 'tests'].flatMap(sourceFiles);
const vexImports: string[] = [];
allFiles.forEach((file) => {
  const text = fs.readFileSync(path.join(root, file), 'utf8');
  if (/from\s+['"]vexflow(_smoosic)?(\/[^'"]*)?['"]/.test(text) && path.normalize(file) !== path.normalize('src/common/vex.ts')) {
    vexImports.push(file);
  }
});
check('only src/common/vex.ts imports VexFlow', vexImports.length === 0, vexImports.join(', '));

// 3. Smoosic measures text itself (VexFlow 5 has no TextFormatter).  Its TextFormatter uses VexFlow's
//    Font helpers, which are the same in VexFlow 5, so text measures as it did with VexFlow 4.  These
//    numbers were computed on main with vexflow_smoosic 4.2.17 (research D4).
TextFormatter.registerInfo({ name: TimesFont.name, resolution: TimesFont.resolution, glyphs: TimesFont.glyphs,
  family: TimesFont.fontFamily, serifs: true, monospaced: false, italic: true, bold: true, maxSizeGlyph: 'H',
  superscriptOffset: 0.66, subscriptOffset: 0.66, description: 'Built-in serif font' });
const times12 = TextFormatter.create({ family: TimesFont.fontFamily, size: 12 });
const timesBold = TextFormatter.create({ family: TimesFont.fontFamily, size: '14pt', weight: 'bold' });
const yExtent = times12.getYForStringInPx('Precious Lord');
check('text is as wide as with VexFlow 4', times12.getWidthForTextInPx('Precious Lord') === 90.203125
  && timesBold.getWidthForTextInPx('take my hand') === 100.56119791666666,
  `${times12.getWidthForTextInPx('Precious Lord')} ${timesBold.getWidthForTextInPx('take my hand')}`);
check('text is as tall as with VexFlow 4', yExtent.yMin === -0.1640625 && yExtent.yMax === 10.9296875,
  JSON.stringify(yExtent));

if (failures > 0) {
  console.log(`${failures} check(s) failed`);
  process.exitCode = 1;
} else {
  console.log('all checks passed');
}
