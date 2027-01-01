// Release Smoosic: check the projects, bump the version, build release/ and types/, publish to npm,
// and move Demos to the new version.  See "Releases" in README.md.
//
//   node build/release.js check                   the checks only
//   node build/release.js prepare <patch|minor|major|x.y.z> [--dry-run] [--no-tests]
//       checks, version, release build, tests; pushes release-x.y.z and opens its pull request
//   node build/release.js publish [--dry-run] [--otp=123456] [--no-tests]
//       after that pull request is merged: rebuild, compare with release/, npm publish, tag vx.y.z,
//       then 'demos'
//   node build/release.js demos [--no-tests]
//       Demos uses the published smoosic: install it, build demo.js, run the checks, open a pull request
//       (run again after a failure: it carries on from the smoosic-x.y.z branch)
//
// Programs are run without a shell, so no argument is ever read as a command.
const path = require('path');
const fs = require('fs');
const os = require('os');
const { spawnSync } = require('child_process');

const BASE_DIR = path.join(__dirname, '..');
const DEMOS_DIR = path.resolve(process.env.DEMOS_DIR ?? path.join(BASE_DIR, '..', 'Demos'));
const ORG = 'Smoosic';
// Repositories where all development must be merged before a release.  vex5_smoosic is left out: it
// is a fork of vexflow/vexflow, and its branches are VexFlow's.
const REPOS = ['Smoosic', 'Demos', 'SmoSchema', 'SmoScores', 'SmoSounds'];
const WINDOWS = process.platform === 'win32';

const [command, ...rest] = process.argv.slice(2);
const flags = new Set(rest.filter((a) => a.startsWith('--')));
const positional = rest.filter((a) => !a.startsWith('--'));
const otp = rest.find((a) => a.startsWith('--otp='));
const dryRun = flags.has('--dry-run');
const noTests = flags.has('--no-tests');

// ---- running programs
// Runs a program and returns { ok, out }.  'npm' and 'npx' are .cmd files on Windows, which Node runs
// only through cmd.exe; their arguments here are fixed words and version numbers.
function run(program, args, opts = {}) {
  const viaCmd = WINDOWS && (program === 'npm' || program === 'npx');
  const res = spawnSync(viaCmd ? 'cmd.exe' : program, viaCmd ? ['/d', '/s', '/c', program, ...args] : args, {
    cwd: opts.cwd ?? BASE_DIR, encoding: 'utf8', stdio: opts.show ? 'inherit' : 'pipe', maxBuffer: 1 << 28
  });
  return { ok: res.status === 0, out: (res.stdout ?? '').trim(), err: (res.stderr ?? '').trim() };
}
function must(program, args, opts = {}) {
  const res = run(program, args, opts);
  if (!res.ok) {
    throw new Error(`${program} ${args.join(' ')} failed${res.err ? ':\n' + res.err : ''}`);
  }
  return res.out;
}
const git = (args, cwd = BASE_DIR) => run('git', args, { cwd });
let ghPath;
function gh() {
  if (ghPath === undefined) {
    const candidates = [process.env.GH, 'gh', WINDOWS ? 'C:/Program Files/GitHub CLI/gh.exe' : null].filter(Boolean);
    ghPath = candidates.find((c) => run(c, ['--version']).ok) ?? null;
  }
  return ghPath;
}

// ---- versions
const parse = (v) => v.split('-')[0].split('.').map(Number);
function compare(a, b) {
  const [x, y] = [parse(a), parse(b)];
  for (let i = 0; i < 3; ++i) {
    if (x[i] !== y[i]) return x[i] - y[i];
  }
  return 0;
}
const higher = (a, b) => (compare(a, b) >= 0 ? a : b);
function bump(base, kind) {
  const [major, minor, patch] = parse(base);
  if (kind === 'major') return `${major + 1}.0.0`;
  if (kind === 'minor') return `${major}.${minor + 1}.0`;
  if (kind === 'patch') return `${major}.${minor}.${patch + 1}`;
  if (/^\d+\.\d+\.\d+$/.test(kind ?? '')) return kind;
  throw new Error('say which version: patch, minor, major or x.y.z');
}
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const smoosicPackage = () => readJson(path.join(BASE_DIR, 'package.json'));
function npmVersion(spec) {
  const res = run('npm', ['view', spec, 'version', '--json']);
  if (!res.ok || !res.out) return null;
  const v = JSON.parse(res.out);
  return Array.isArray(v) ? v[v.length - 1] : v;
}

// ---- checks.  Each adds { level: 'fail' | 'warn' | 'ok', text }.
class Report {
  constructor() { this.items = []; }
  add(level, text) { this.items.push({ level, text }); }
  ok(text) { this.add('ok', text); }
  warn(text) { this.add('warn', text); }
  fail(text) { this.add('fail', text); }
  get failed() { return this.items.some((i) => i.level === 'fail'); }
  print() {
    const mark = { ok: '  ok  ', warn: ' warn ', fail: ' FAIL ' };
    for (const i of this.items) console.log(`${mark[i.level]} ${i.text}`);
  }
}

// Files under 'paths' whose content differs from HEAD, and new files git does not ignore.  This compares
// contents, as git diff does, after line-ending conversion.  'git status' is not used: with
// core.autocrlf, older git lists a file whose line endings alone differ from the checkout (the build
// writes LF where checkout wrote CRLF) as modified, though its content is what is committed.
function changedFiles(dir, paths = []) {
  const changed = git(['diff', 'HEAD', '--name-status', '--', ...paths], dir).out;
  const added = git(['ls-files', '--others', '--exclude-standard', '--', ...paths], dir).out;
  return [changed, added.split('\n').filter(Boolean).map((f) => `?\t${f}`).join('\n')].filter(Boolean).join('\n');
}

// A checkout is on main, has no changes, and is at origin/main.
function checkCheckout(report, name, dir) {
  if (!fs.existsSync(path.join(dir, '.git'))) {
    report.fail(`${name}: no checkout at ${dir}${name === 'Demos' ? ' (set DEMOS_DIR)' : ''}`);
    return;
  }
  git(['fetch', '-q', '-p', 'origin'], dir);
  const branch = git(['rev-parse', '--abbrev-ref', 'HEAD'], dir).out;
  if (branch !== 'main') report.fail(`${name}: the checkout is on ${branch}, not main`);
  const changes = changedFiles(dir);
  if (changes) report.fail(`${name}: the checkout has changes:\n${changes.split('\n').slice(0, 10).map((l) => '         ' + l).join('\n')}`);
  const counts = git(['rev-list', '--left-right', '--count', 'HEAD...origin/main'], dir).out.split(/\s+/).map(Number);
  if (counts[0]) report.fail(`${name}: ${counts[0]} commit(s) not pushed to origin/main`);
  if (counts[1]) report.fail(`${name}: ${counts[1]} commit(s) on origin/main not pulled`);
  const local = git(['branch', '--format=%(refname:short)', '--no-merged', 'origin/main'], dir).out;
  if (local) report.fail(`${name}: local branches not merged into main: ${local.split('\n').join(', ')}`);
  if (branch === 'main' && !changes && !counts[0] && !counts[1] && !local) report.ok(`${name}: on main, clean, up to date`);
}

// No open pull requests, and no branch with commits that main does not have.
function checkDevelopment(report) {
  if (!gh()) {
    report.warn('GitHub CLI (gh) not found, so open pull requests and branches on GitHub were not checked (set GH)');
    return;
  }
  for (const repo of REPOS) {
    const full = `${ORG}/${repo}`;
    const prs = run(gh(), ['pr', 'list', '--repo', full, '--state', 'open', '--json', 'number,title,headRefName']);
    if (!prs.ok) {
      report.warn(`${repo}: could not list pull requests (${prs.err.split('\n')[0]})`);
      continue;
    }
    const open = JSON.parse(prs.out || '[]');
    for (const pr of open) report.fail(`${repo}: pull request #${pr.number} is open: ${pr.title} (${pr.headRefName})`);
    const branches = run(gh(), ['api', `repos/${full}/branches`, '--paginate', '-q', '.[].name']);
    const unmerged = [];
    for (const b of branches.out.split('\n').filter((b) => b && b !== 'main')) {
      const cmp = run(gh(), ['api', `repos/${full}/compare/main...${encodeURIComponent(b)}`, '-q', '.ahead_by']);
      if (cmp.ok && Number(cmp.out) > 0) unmerged.push(`${b} (${cmp.out} ahead)`);
    }
    for (const b of unmerged) report.fail(`${repo}: branch ${b} has commits that main does not`);
    if (!open.length && !unmerged.length) report.ok(`${repo}: no open pull requests, every branch merged`);
  }
}

// The vexflow dependency is an exact release of vexflow-debug (or vexflow), installed as the lockfile says.
function checkVexflow(report) {
  const spec = smoosicPackage().dependencies?.vexflow ?? smoosicPackage().devDependencies?.vexflow;
  const m = /^(?:npm:(vexflow-debug|vexflow)@)?(\d+\.\d+\.\d+)$/.exec(spec ?? '');
  if (!m) {
    report.fail(`vexflow: package.json has "${spec}", not an exact release such as npm:vexflow-debug@5.12.0`);
    return;
  }
  const [pkgName, version] = [m[1] ?? 'vexflow', m[2]];
  const lock = readJson(path.join(BASE_DIR, 'package-lock.json')).packages?.['node_modules/vexflow'];
  if (!lock || lock.version !== version || (lock.name ?? 'vexflow') !== pkgName) {
    report.fail(`vexflow: package-lock.json does not have ${pkgName} ${version} (run npm install)`);
  }
  const installedFile = path.join(BASE_DIR, 'node_modules', 'vexflow', 'package.json');
  const installed = fs.existsSync(installedFile) ? readJson(installedFile) : null;
  if (!installed || installed.name !== pkgName || installed.version !== version) {
    report.fail(`vexflow: node_modules has ${installed ? installed.name + ' ' + installed.version : 'nothing'}, ` +
      `not ${pkgName} ${version} (run npm ci)`);
  }
  if (!npmVersion(`vexflow@${version}`)) report.fail(`vexflow: ${version} is not a VexFlow release on npm`);
  const latest = npmVersion(pkgName);
  if (latest && compare(latest, version) > 0) {
    report.warn(`vexflow: ${pkgName} ${latest} is out; Smoosic uses ${version}`);
  } else if (!report.items.some((i) => i.level === 'fail' && i.text.startsWith('vexflow'))) {
    report.ok(`vexflow: ${pkgName} ${version}, the latest, installed as the lockfile says`);
  }
}

// The schema the tests use is SmoSchema's main.
function checkSchema(report) {
  const lock = readJson(path.join(BASE_DIR, 'package-lock.json')).packages?.['node_modules/smoschema'];
  const locked = /#([0-9a-f]{40})$/.exec(lock?.resolved ?? '')?.[1];
  const head = git(['ls-remote', `https://github.com/${ORG}/SmoSchema.git`, 'refs/heads/main']).out.split(/\s/)[0];
  if (!locked || !head) {
    report.warn('smoschema: could not compare the locked commit with SmoSchema main');
  } else if (locked !== head) {
    report.fail(`smoschema: locked at ${locked.slice(0, 7)}, SmoSchema main is ${head.slice(0, 7)} (run npm install smoschema)`);
  } else {
    report.ok(`smoschema: at SmoSchema main (${head.slice(0, 7)})`);
  }
}

function checkInstall(report) {
  const res = run('npm', ['ls', '--depth=0']);
  if (res.ok) report.ok('npm ls: the dependencies are installed as package.json says');
  else report.fail(`npm ls: ${(res.err || res.out).split('\n').filter((l) => /ERR|invalid|missing/.test(l)).slice(0, 5).join('; ') || 'failed'} (run npm ci)`);
}

function checkVersions(report) {
  const version = smoosicPackage().version;
  const published = npmVersion('smoosic');
  report.ok(`smoosic: package.json ${version}, npm ${published ?? 'none'}`);
  const demosLock = path.join(DEMOS_DIR, 'package-lock.json');
  if (fs.existsSync(demosLock)) {
    const used = readJson(demosLock).packages?.['node_modules/smoosic']?.version;
    if (published && used !== published) {
      report.warn(`Demos: uses smoosic ${used}, npm has ${published}; publishing moves Demos to the new version`);
    } else {
      report.ok(`Demos: uses smoosic ${used}`);
    }
  }
  return { version, published };
}

function checkNpmLogin(report, needed) {
  const res = run('npm', ['whoami']);
  if (res.ok) report.ok(`npm: logged in as ${res.out}`);
  else (needed ? report.fail : report.warn).call(report, 'npm: not logged in; run npm login before publishing');
}

function preflight() {
  const report = new Report();
  console.log('Checking the projects...');
  checkCheckout(report, 'Smoosic', BASE_DIR);
  checkCheckout(report, 'Demos', DEMOS_DIR);
  checkDevelopment(report);
  checkVexflow(report);
  checkSchema(report);
  checkInstall(report);
  const versions = checkVersions(report);
  checkNpmLogin(report, false);
  report.print();
  return { report, ...versions };
}

// ---- tests
function runTests() {
  const scripts = Object.entries(smoosicPackage().scripts)
    .filter(([name, cmd]) => name.startsWith('test:') && cmd.startsWith('ts-node'))
    .map(([name]) => name);
  const failed = [];
  for (const s of scripts) {
    process.stdout.write(`  ${s} ... `);
    const res = run('npm', ['run', '-s', s]);
    console.log(res.ok ? 'passed' : 'FAILED');
    if (!res.ok) failed.push(s);
  }
  if (failed.length) throw new Error(`unit suites failed: ${failed.join(', ')}`);
  console.log(`${scripts.length} unit suites passed.  Demos checks against this build (several minutes)...`);
  const demos = run('npm', ['run', 'check:local'], { cwd: DEMOS_DIR, show: true });
  git(['checkout', '--', 'build'], DEMOS_DIR);  // check:local builds demo.js with this Smoosic: put it back
  if (!demos.ok) throw new Error('the Demos checks failed');
}

function writeTemp(name, text) {
  const file = path.join(os.tmpdir(), `smoosic-${process.pid}-${name}`);
  fs.writeFileSync(file, text);
  return file;
}
function openPullRequest(repo, cwd, branch, title, body) {
  if (!gh()) {
    console.log(`Open a pull request for ${branch}: https://github.com/${ORG}/${repo}/compare/main...${branch}`);
    return;
  }
  console.log(must(gh(), ['pr', 'create', '--repo', `${ORG}/${repo}`, '--base', 'main', '--head', branch,
    '--title', title, '--body-file', writeTemp('pr.md', body)], { cwd }));
}

// ---- commands
function prepare() {
  const { report, version, published } = preflight();
  if (report.failed) throw new Error('fix the failures above, then run prepare again');
  const next = bump(higher(version, published ?? version), positional[0]);
  if (compare(next, higher(version, published ?? '0.0.0')) <= 0) {
    throw new Error(`${next} is not above ${higher(version, published ?? '0.0.0')}`);
  }
  console.log(`\nReleasing smoosic ${next}`);
  must('npm', ['version', next, '--no-git-tag-version', '--allow-same-version']);
  // The declarations are built again from scratch, so ones for removed sources go.
  fs.rmSync(path.join(BASE_DIR, 'types', 'src'), { recursive: true, force: true });
  if (!run(process.execPath, [path.join(__dirname, 'build.js'), 'release'], { show: true }).ok) {
    throw new Error('the release build failed; undo with: git checkout -- . && git clean -fd release types');
  }
  if (noTests) console.log('--no-tests: the unit suites and Demos checks were not run');
  else runTests();
  if (dryRun) {
    console.log(`\n--dry-run: ${next} is built in the working tree, not committed.  See it with git status; ` +
      'undo with: git checkout -- . && git clean -fd release types');
    return;
  }
  const branch = `release-${next}`;
  must('git', ['checkout', '-b', branch]);
  must('git', ['add', '--all', 'package.json', 'package-lock.json', 'release', 'types']);
  must('git', ['commit', '-q', '-F', writeTemp('commit.txt',
    `Release ${next}\n\nVersion ${next} in package.json; release/ and types/ built from this commit.\n`)]);
  must('git', ['push', '-q', '-u', 'origin', branch]);
  const stat = must('git', ['diff', '--stat', 'HEAD~1', 'HEAD']).split('\n').pop();
  openPullRequest('Smoosic', BASE_DIR, branch, `Release ${next}`,
    `Release ${next}, made by \`npm run release:prepare\`.\n\n` +
    `- \`package.json\`: version ${next} (npm has ${published ?? 'none'}).\n` +
    `- \`release/\`: the application on the GitHub site, with \`smoosic.js\`, its map and the styles.\n` +
    `- \`types/\`: the declarations, built from scratch.\n\n` +
    `${stat.trim()}\n\n` +
    `Checks: ${noTests ? 'not run (--no-tests)' : 'the unit suites and the Demos checks against this build passed'}.\n\n` +
    `After this is merged, run \`npm run release:publish\` on main to publish ${next} to npm, tag v${next} and move Demos to it.\n`);
  console.log(`\nWhen the pull request is merged: git checkout main && git pull && npm run release:publish`);
}

function publish() {
  const report = new Report();
  checkCheckout(report, 'Smoosic', BASE_DIR);
  const version = smoosicPackage().version;
  const published = npmVersion('smoosic');
  if (published && compare(version, published) <= 0) {
    report.fail(`smoosic: package.json has ${version}, npm already has ${published}; run release:prepare first`);
  } else {
    report.ok(`smoosic: publishing ${version} (npm has ${published ?? 'none'})`);
  }
  const tag = `v${version}`;
  if (git(['rev-parse', '-q', '--verify', `refs/tags/${tag}`]).ok || git(['ls-remote', '--exit-code', '--tags', 'origin', tag]).ok) {
    report.fail(`git: tag ${tag} already exists`);
  }
  checkNpmLogin(report, !dryRun);
  report.print();
  if (report.failed) throw new Error('nothing was published');

  // build/ is not in git, and npm publishes build/smoosic.js.  Make the release again: release/ and
  // types/ must come out as they are committed, so the package is the build that release/ holds.
  if (!run(process.execPath, [path.join(__dirname, 'build.js'), 'release'], { show: true }).ok) {
    throw new Error('the release build failed');
  }
  const changed = changedFiles(BASE_DIR, ['release', 'types']);
  if (changed) {
    throw new Error(`the release build changed release/ or types/, so they were not built from this commit ` +
      `(run release:prepare):\n${changed.split('\n').slice(0, 10).join('\n')}`);
  }
  console.log('release/ and types/ are as committed');
  const args = ['publish'];
  if (dryRun) args.push('--dry-run');
  if (otp) args.push(otp);
  if (!run('npm', args, { show: true }).ok) throw new Error('npm publish failed');
  if (dryRun) {
    console.log(`--dry-run: nothing was published, tagged or pushed.  Demos would move to smoosic ${version}.`);
    return;
  }
  must('git', ['tag', '-a', tag, '-m', `smoosic ${version}`]);
  must('git', ['push', '-q', 'origin', tag]);
  console.log(`published smoosic ${version} and pushed tag ${tag}`);
  demos(version);
}

// The files the Demos commit for a new smoosic holds.
const DEMOS_FILES = ['package.json', 'package-lock.json', 'build/demo.js', 'build/demo.js.map'];

// Moves Demos to the published smoosic on the branch smoosic-x.y.z.  If that branch is already there (an
// earlier run stopped, for instance because the checks failed), it carries on from it: commit any fixes
// on the branch first, then run 'demos' again.
function demos(version = smoosicPackage().version) {
  const branch = `smoosic-${version}`;
  const report = new Report();
  const resume = git(['rev-parse', '--verify', '-q', `refs/heads/${branch}`], DEMOS_DIR).ok;
  if (!resume) {
    checkCheckout(report, 'Demos', DEMOS_DIR);
  } else {
    // Only the files this command writes may be uncommitted; other changes go in a commit of their own.
    const others = changedFiles(DEMOS_DIR).split('\n').filter((l) => l && !DEMOS_FILES.includes(l.split('\t').pop()));
    if (others.length) {
      report.fail(`Demos: commit or discard these changes, then run release:demos again:\n${others.slice(0, 10)
        .map((l) => '         ' + l).join('\n')}`);
    } else {
      git(['fetch', '-q', '-p', 'origin'], DEMOS_DIR);
      report.ok(`Demos: carrying on from ${branch}`);
    }
  }
  report.print();
  if (report.failed) throw new Error('Demos was not changed; run release:demos when it is ready');
  // The registry can take a moment to list a new version.
  for (let i = 0; !npmVersion(`smoosic@${version}`); ++i) {
    if (i === 12) throw new Error(`npm does not list smoosic ${version}; run release:demos later`);
    console.log('waiting for npm to list the new version...');
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10000);
  }
  if (!resume) {
    must('git', ['checkout', '-b', branch], { cwd: DEMOS_DIR });
  } else if (git(['rev-parse', '--abbrev-ref', 'HEAD'], DEMOS_DIR).out !== branch) {
    must('git', ['checkout', branch], { cwd: DEMOS_DIR });
  }
  // npm saves it as ^version.  (A ^ here would be lost: cmd.exe reads it as an escape.)
  must('npm', ['install', `smoosic@${version}`], { cwd: DEMOS_DIR });
  if (noTests) {
    if (!run('npm', ['run', 'build'], { cwd: DEMOS_DIR, show: true }).ok) throw new Error('the Demos build failed');
  } else if (!run('npm', ['run', 'check'], { cwd: DEMOS_DIR, show: true }).ok) {
    throw new Error(`the Demos checks failed with smoosic ${version}; the changes are on ${branch} in ${DEMOS_DIR}.\n` +
      'Fix the checks there and commit the fixes, then run release:demos again.');
  }
  must('git', ['add', '--', ...DEMOS_FILES], { cwd: DEMOS_DIR });
  // On a second run these may already be committed.
  if (!git(['diff', '--cached', '--quiet'], DEMOS_DIR).ok) {
    must('git', ['commit', '-q', '-F', writeTemp('demos-commit.txt',
      `Use smoosic ${version}\n\nThe demos are built against the published smoosic ${version}.\n`)], { cwd: DEMOS_DIR });
  }
  if (git(['rev-list', '--count', `origin/main..${branch}`], DEMOS_DIR).out === '0') {
    console.log(`${branch} is already merged into main; there is nothing to push.`);
    return;
  }
  must('git', ['push', '-q', '-u', 'origin', branch], { cwd: DEMOS_DIR });
  const open = gh() ? run(gh(), ['pr', 'list', '--repo', `${ORG}/Demos`, '--head', branch, '--state', 'open',
    '--json', 'url', '--jq', '.[0].url'], { cwd: DEMOS_DIR }) : { ok: false, out: '' };
  if (open.ok && open.out) {
    console.log(`The pull request for ${branch} is updated: ${open.out}`);
    return;
  }
  const commits = git(['log', '--reverse', '--format=- %s', `origin/main..${branch}`], DEMOS_DIR).out;
  openPullRequest('Demos', DEMOS_DIR, branch, `Use smoosic ${version}`,
    `Moves Demos to smoosic ${version}, published by \`npm run release:publish\`, and builds \`demo.js\` against it.\n\n` +
    `Commits:\n${commits}\n\n` +
    `Checks: ${noTests ? 'not run (--no-tests)' : '`npm run check` passed with the published package'}.\n`);
}

const commands = {
  check: () => { if (preflight().report.failed) process.exitCode = 1; },
  prepare, publish, demos: () => demos()
};
if (!commands[command]) {
  console.log('usage: node build/release.js check | prepare <patch|minor|major|x.y.z> [--dry-run] [--no-tests] | ' +
    'publish [--dry-run] [--otp=123456] [--no-tests] | demos [--no-tests]');
  process.exitCode = 1;
} else {
  try {
    commands[command]();
  } catch (e) {
    console.error(`\n${e.message}`);
    process.exitCode = 1;
  }
}
