/**
 * Headless checks for loading only the instruments a score uses: listing a score's instruments,
 * and the sample loader keeping what is loaded in step with what is needed.  The loader's two
 * calls into the audio library are replaced with fakes whose loads the test finishes by hand.
 *
 * Run with: npm run test:sample-loader
 */
import { SmoScore } from '../src/smo/data/score';
import { SmoSystemStaff } from '../src/smo/data/systemStaff';
import { SmoInstrument, staffModifierDynamicCtorInit } from '../src/smo/data/staffModifiers';
import { scoreModifierDynamicCtorInit } from '../src/smo/data/scoreModifiers';
import { noteModifierDynamicCtorInit } from '../src/smo/data/noteModifiers';
import { measureModifierDynamicCtorInit } from '../src/smo/data/measureModifiers';
import { SmoSelection } from '../src/smo/xform/selections';
import { SmoOperation } from '../src/smo/xform/operations';
import { SuiSampleMedia, loadedSoundfonts, instrumentSampleMap } from '../src/render/audio/samples';

// The smo layer registers its deserialization factories at app start; do the same here
// without pulling in any UI.
noteModifierDynamicCtorInit();
measureModifierDynamicCtorInit();
staffModifierDynamicCtorInit();
scoreModifierDynamicCtorInit();

let failures = 0;
const check = (name: string, condition: boolean, detail?: string) => {
  if (condition) {
    console.log(`PASS ${name}`);
  } else {
    failures += 1;
    console.log(`FAIL ${name}${detail ? ' -- ' + detail : ''}`);
  }
};

// --- the instruments in a score ---
const instrument = (key: string) => {
  const params = SmoInstrument.defaults;
  params.instrument = key;
  return new SmoInstrument(params);
};
const addStaff = (score: SmoScore, key: string) => {
  const params = SmoSystemStaff.defaults;
  params.staffId = score.staves.length;
  params.measureInstrumentMap[0] = instrument(key);
  return score.addStaff(params);
};
const measures = (score: SmoScore, staff: number, from: number, to: number): SmoSelection[] => {
  const rv: SmoSelection[] = [];
  for (let ii = from; ii <= to; ++ii) {
    rv.push(SmoSelection.measureSelection(score, staff, ii)!);
  }
  return rv;
};
const keysOf = (score: SmoScore) => score.getInstrumentKeys().slice().sort().join(',');
{
  const score = SmoScore.getDefaultScore(SmoScore.defaults, null);
  // a default score has one measure; a change for part of a staff needs a few
  for (let ii = 1; ii < 4; ++ii) {
    score.addMeasure(ii);
  }
  const last = score.staves[0].measures.length - 1;
  check('K1 a default score uses the piano', last === 3 && keysOf(score) === 'piano', keysOf(score));
  addStaff(score, 'violin');
  check('K2 a second staff adds its instrument', keysOf(score) === 'piano,violin', keysOf(score));
  addStaff(score, 'violin');
  check('K3 an instrument on two staves is listed once', keysOf(score) === 'piano,violin', keysOf(score));
  SmoOperation.changeInstrument(instrument('flute'), score, measures(score, 0, 1, 2));
  check('K4 a change for part of a staff keeps both', keysOf(score) === 'flute,piano,violin', keysOf(score));
  SmoOperation.changeInstrument(instrument('cello'), score, measures(score, 0, 0, last));
  check('K5 a change for the whole staff drops the old ones', keysOf(score) === 'cello,violin', keysOf(score));
  SmoOperation.changeInstrument(instrument('none'), score, measures(score, 1, 0, last));
  check('K6 a staff with no instrument is listed as none', keysOf(score) === 'cello,none,violin', keysOf(score));
  const back = SmoScore.deserialize(JSON.stringify(score.serialize()));
  check('K7 the list survives saving and loading', keysOf(back) === 'cello,none,violin', keysOf(back));
}

// --- the loader ---
interface FakeSampler {
  key: string,
  calls: string[],
  load: Promise<FakeSampler>,
  finish: () => void,
  fail: () => void,
  done: boolean
}
// every sampler the loader created, in order
const made: FakeSampler[] = [];
SuiSampleMedia.createSampler = (key: string) => {
  const sampler: any = { key, calls: [], done: false };
  sampler.stop = () => sampler.calls.push('stop');
  sampler.disconnect = () => sampler.calls.push('disconnect');
  sampler.load = new Promise((resolve, reject) => {
    sampler.finish = () => { sampler.done = true; resolve(sampler); };
    sampler.fail = () => { sampler.done = true; reject(new Error('no network')); };
  });
  made.push(sampler);
  return sampler;
};
SuiSampleMedia.connectEffects = (sampler: any) => {
  sampler.calls.push('effects');
};
const warnings: string[] = [];
console.warn = (...args: any[]) => {
  warnings.push(args.join(' '));
};
/** Let the loader's pending steps run */
const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
const madeKeys = () => made.map((sampler) => sampler.key).join(',');
const theOne = (key: string) => made.filter((sampler) => sampler.key === key);
const loaded = () => Object.keys(loadedSoundfonts).sort().join(',');
const loading = () => SuiSampleMedia.status().loading.slice().sort().join(',');
/** Finish every load that is running or starts as a result, then return */
const finishAll = async () => {
  await tick();
  let open = made.filter((sampler) => !sampler.done);
  while (open.length > 0) {
    open.forEach((sampler) => sampler.finish());
    await tick();
    open = made.filter((sampler) => !sampler.done);
  }
};
/** Back to nothing asked for and nothing loaded */
const reset = async () => {
  SuiSampleMedia.releaseHold();
  SuiSampleMedia.setScoreInstruments([]);
  SuiSampleMedia.setAutoLoad(false);
  await finishAll();
  made.length = 0;
  warnings.length = 0;
};

const loaderChecks = async () => {
  // L1: nothing is fetched until loading is turned on
  SuiSampleMedia.setScoreInstruments(['piano']);
  await tick();
  check('L1 nothing loads while auto-load is off', made.length === 0 && loaded() === '', madeKeys());
  check('L1 and nothing is needed', SuiSampleMedia.status().needed.length === 0);
  SuiSampleMedia.setAutoLoad(true);
  await tick();
  check('L1 turning it on starts what the score named', madeKeys() === 'piano' && loading() === 'piano', madeKeys());
  check('L1 it is not loaded until its samples arrive', loaded() === '');
  made[0].finish();
  await tick();
  check('L1 then it is loaded', loaded() === 'piano' && loading() === '', loaded());
  check('L1 and sent to the effects', made[0].calls.join(',') === 'effects', made[0].calls.join(','));
  await reset();

  // L2: keys with no samples
  SuiSampleMedia.setAutoLoad(true);
  SuiSampleMedia.setScoreInstruments(['none', 'bogus', 'constructor', 'toString', 'piano', 'piano']);
  await finishAll();
  check('L2 only keys with samples are asked for', madeKeys() === 'piano', madeKeys());
  check('L2 and needed', SuiSampleMedia.status().needed.join(',') === 'piano');
  check('L2 an unknown key finds no sampler', loadedSoundfonts['constructor'] === undefined && loadedSoundfonts['none'] === undefined);
  await reset();

  // L3: one at a time, and only what is missing
  SuiSampleMedia.setAutoLoad(true);
  SuiSampleMedia.setScoreInstruments(['piano']);
  await finishAll();
  SuiSampleMedia.setScoreInstruments(['piano', 'violin', 'cello']);
  await tick();
  check('L3 a loaded instrument is not fetched again, and one loads at a time', madeKeys() === 'piano,violin', madeKeys());
  check('L3 the rest wait their turn', loading() === 'cello,violin', loading());
  made[1].finish();
  await tick();
  check('L3 the next starts when one finishes', madeKeys() === 'piano,violin,cello' && loaded() === 'piano,violin', madeKeys());
  made[2].finish();
  await tick();
  check('L3 all three end loaded', loaded() === 'cello,piano,violin', loaded());

  // L4: release
  SuiSampleMedia.setScoreInstruments(['violin']);
  check('L4 an instrument the score drops is released at once', loaded() === 'violin', loaded());
  check('L4 stop comes before disconnect', made[0].calls.join(',') === 'effects,stop,disconnect', made[0].calls.join(','));
  check('L4 the one still used is untouched', made[1].calls.join(',') === 'effects', made[1].calls.join(','));
  await reset();

  // L5: dropped while its samples are arriving
  SuiSampleMedia.setAutoLoad(true);
  SuiSampleMedia.setScoreInstruments(['flute']);
  await tick();
  SuiSampleMedia.setScoreInstruments(['violin']);
  await tick();
  check('L5 a load in flight is left to finish', made[0].calls.length === 0 && madeKeys() === 'flute', made[0].calls.join(','));
  made[0].finish();
  await tick();
  check('L5 then it is discarded, not loaded', made[0].calls.join(',') === 'stop,disconnect' && loaded() === '', made[0].calls.join(','));
  check('L5 and the wanted one starts', madeKeys() === 'flute,violin', madeKeys());
  await reset();

  // L6: dropped and wanted again while arriving
  SuiSampleMedia.setAutoLoad(true);
  SuiSampleMedia.setScoreInstruments(['flute']);
  await tick();
  SuiSampleMedia.setScoreInstruments([]);
  SuiSampleMedia.setScoreInstruments(['flute']);
  await tick();
  check('L6 wanted again while loading: fetched once', theOne('flute').length === 1, madeKeys());
  made[0].finish();
  await tick();
  check('L6 and kept', loaded() === 'flute' && made[0].calls.join(',') === 'effects', loaded());
  await reset();

  // L7: dropped while waiting its turn
  SuiSampleMedia.setAutoLoad(true);
  SuiSampleMedia.setScoreInstruments(['trumpet', 'tuba']);
  await tick();
  SuiSampleMedia.setScoreInstruments(['trumpet']);
  made[0].finish();
  await tick();
  check('L7 an instrument dropped before its turn is never fetched', madeKeys() === 'trumpet' && loading() === '', madeKeys());
  SuiSampleMedia.setScoreInstruments(['trumpet', 'tuba']);
  await finishAll();
  check('L7 it loads if it is wanted later', loaded() === 'trumpet,tuba', loaded());
  await reset();

  // L8: a failed download
  SuiSampleMedia.setAutoLoad(true);
  SuiSampleMedia.setScoreInstruments(['horn', 'clarinet']);
  await tick();
  made[0].fail();
  await tick();
  check('L8 a failure is reported', warnings.length === 1 && warnings[0].indexOf('horn') >= 0, warnings.join('|'));
  check('L8 and does not stop the next instrument', madeKeys() === 'horn,clarinet', madeKeys());
  made[1].finish();
  await tick();
  check('L8 the failed one is not loaded or loading', loaded() === 'clarinet' && loading() === '', loaded() + '/' + loading());
  check('L8 nothing retries on its own', made.length === 2, madeKeys());
  SuiSampleMedia.setScoreInstruments(['horn', 'clarinet']);
  await tick();
  check('L8 the next report tries it again', madeKeys() === 'horn,clarinet,horn', madeKeys());
  made[2].finish();
  await tick();
  check('L8 and it loads', loaded() === 'clarinet,horn', loaded());
  await reset();

  // L9: the player's hold
  SuiSampleMedia.setAutoLoad(true);
  SuiSampleMedia.setScoreInstruments(['violin']);
  await finishAll();
  const progress: number[] = [];
  let ready = false;
  SuiSampleMedia.holdInstruments(['violin', 'cello', 'none'], (percent) => progress.push(percent)).then(() => { ready = true; });
  await tick();
  check('L9 holding an unloaded instrument starts it', madeKeys() === 'violin,cello', madeKeys());
  check('L9 the wait is not over until it arrives', !ready && progress.join(',') === '0', progress.join(','));
  made[1].finish();
  await tick();
  check('L9 the wait ends when it arrives', ready && progress.join(',') === '0,100', progress.join(','));
  SuiSampleMedia.setScoreInstruments(['piano']);
  await finishAll();
  check('L9 held instruments survive a score that omits them', loaded() === 'cello,piano,violin', loaded());
  SuiSampleMedia.releaseHold();
  check('L9 releasing the hold releases them', loaded() === 'piano', loaded());
  check('L9 with stop before disconnect', made[1].calls.join(',') === 'effects,stop,disconnect', made[1].calls.join(','));
  await reset();

  // L10: the hold's wait
  SuiSampleMedia.setAutoLoad(true);
  SuiSampleMedia.setScoreInstruments(['piano']);
  await finishAll();
  const calls: number[] = [];
  let ready2 = false;
  SuiSampleMedia.holdInstruments(['piano'], (percent) => calls.push(percent)).then(() => { ready2 = true; });
  await tick();
  check('L10 nothing to wait for: ready at once, no progress', ready2 && calls.length === 0, calls.join(','));
  let ready3 = false;
  SuiSampleMedia.holdInstruments(['tuba'], (percent) => calls.push(percent)).then(() => { ready3 = true; });
  await tick();
  SuiSampleMedia.releaseHold();
  await tick();
  check('L10 releasing the hold ends the wait', ready3 && !made[made.length - 1].done);
  made[made.length - 1].finish();
  await tick();
  check('L10 and no progress is reported after that', calls.join(',') === '0', calls.join(','));
  check('L10 what arrives after the release is discarded', loaded() === 'piano', loaded());
  await reset();

  // L11: a hold while auto-load is off does nothing
  let ready4 = false;
  SuiSampleMedia.holdInstruments(['piano']).then(() => { ready4 = true; });
  await tick();
  check('L11 a hold with auto-load off loads nothing and does not wait', ready4 && made.length === 0, madeKeys());
  await reset();

  // L12: settled
  SuiSampleMedia.setAutoLoad(true);
  SuiSampleMedia.setScoreInstruments(['piano', 'bass']);
  let quiet = false;
  SuiSampleMedia.settled().then(() => { quiet = true; });
  await tick();
  made[0].finish();
  await tick();
  check('L12 not settled while an instrument is still to come', !quiet);
  made[1].finish();
  await tick();
  await tick();
  check('L12 settled when the last one arrives', quiet && loaded() === 'bass,piano', loaded());
  await reset();

  // L13: samplePromise loads everything and keeps it.  Last, because it cannot be undone.
  const all = Object.keys(instrumentSampleMap);
  const percents: number[] = [];
  let everything = false;
  SuiSampleMedia.samplePromise(null as any, (percent) => percents.push(percent)).then(() => { everything = true; });
  await tick();
  check('L13 samplePromise loads without auto-load', madeKeys() === all[0], madeKeys());
  while (made.length < all.length || !made[made.length - 1].done) {
    const next = made[made.length - 1];
    if (next.key === 'tuba') {
      next.fail();
    } else {
      next.finish();
    }
    await tick();
  }
  await tick();
  check('L13 it asks for every instrument once, in order', madeKeys() === all.join(','), madeKeys());
  check('L13 it resolves even though one failed', everything);
  check('L13 progress reaches 100', percents.length === all.length && percents[percents.length - 1] === 100, percents.join(','));
  check('L13 the rest are loaded', Object.keys(loadedSoundfonts).length === all.length - 1 && !loadedSoundfonts['tuba'], loaded());
  SuiSampleMedia.setAutoLoad(true);
  SuiSampleMedia.setScoreInstruments(['piano']);
  await tick();
  check('L13 they stay loaded whatever the score uses', Object.keys(loadedSoundfonts).length === all.length - 1, loaded());
};

loaderChecks().then(() => {
  if (failures > 0) {
    console.log(`${failures} check(s) failed`);
    process.exitCode = 1;
  } else {
    console.log('all checks passed');
  }
}).catch((err) => {
  console.log(`FAIL the checks threw: ${err}`);
  process.exitCode = 1;
});
