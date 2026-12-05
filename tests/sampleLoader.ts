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

// --- the download that gives up when no data arrives ---
interface FakeDownload {
  /** the signal the loader passed to fetch */
  signal: AbortSignal,
  /** deliver the response, without any of its body */
  respond: () => void,
  /** make fetch itself fail */
  fail: (err: Error) => void,
  /** deliver one piece of the body */
  send: (text: string) => void,
  /** end the body */
  end: () => void
}
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
/**
 * Replace fetch with one download that the test delivers by hand.  Like the real one, it
 * fails with the signal's reason when the signal aborts.
 */
const fakeDownload = (): FakeDownload => {
  const download: any = {};
  const parts: any[] = [];
  let takePart: ((part: any) => void) | null = null;
  let failRead: ((err: any) => void) | null = null;
  const deliver = (part: any) => {
    const take = takePart;
    takePart = null;
    if (take) {
      take(part);
    } else {
      parts.push(part);
    }
  };
  download.send = (text: string) => deliver({ done: false, value: new TextEncoder().encode(text) });
  download.end = () => deliver({ done: true, value: undefined });
  const reader = {
    read: () => new Promise((resolve, reject) => {
      if (parts.length > 0) {
        resolve(parts.shift());
      } else {
        takePart = resolve;
        failRead = reject;
      }
    })
  };
  (globalThis as any).fetch = (url: string, init: any) => new Promise((resolve, reject) => {
    download.signal = init.signal;
    init.signal.addEventListener('abort', () => {
      reject(init.signal.reason);
      if (failRead) {
        failRead(init.signal.reason);
      }
    });
    download.respond = () => resolve({ status: 200, body: { getReader: () => reader } });
    download.fail = reject;
  });
  return download;
};
const fetchChecks = async () => {
  const realFetch = (globalThis as any).fetch;
  const realLimit = SuiSampleMedia.maxDownloadStall;
  const limit = 60;
  const url = 'https://example.invalid/violin-ogg.js';
  SuiSampleMedia.maxDownloadStall = limit;

  // F1: the limit is on the time without data, not on the whole download
  let download = fakeDownload();
  let response: any = null;
  let error: any = null;
  let started = Date.now();
  const whole = SuiSampleMedia.fetchSamples(url).then((got) => { response = got; }, (err) => { error = err; });
  await sleep(20);
  download.respond();
  await sleep(20);
  download.send('MIDI.');
  await sleep(20);
  download.send('Soundfont');
  await sleep(20);
  download.end();
  await whole;
  const text = response ? await response.text() : '';
  check('F1 a download that keeps delivering outlasts the limit', Date.now() - started > limit && error === null, `${error}`);
  check('F1 and returns all of it', text === 'MIDI.Soundfont' && response.status === 200, text);
  await sleep(limit + 30);
  check('F1 nothing is aborted once it is done', !download.signal.aborted);

  // F2: no answer at all
  download = fakeDownload();
  error = null;
  started = Date.now();
  await SuiSampleMedia.fetchSamples(url).then(() => {}, (err) => { error = err; });
  check('F2 no answer: it gives up after the limit', error !== null && Date.now() - started >= limit - 5, `${Date.now() - started}`);
  check('F2 says why', `${error}`.indexOf('no data for 0.06 seconds') >= 0, `${error}`);
  check('F2 and aborts the request', download.signal.aborted);

  // F3: the body stops part way
  download = fakeDownload();
  error = null;
  const partial = SuiSampleMedia.fetchSamples(url).then(() => {}, (err) => { error = err; });
  await sleep(20);
  download.respond();
  await sleep(20);
  download.send('MIDI.');
  started = Date.now();
  await partial;
  check('F3 a body that stops: it gives up after the limit', `${error}`.indexOf('no data') >= 0 && Date.now() - started >= limit - 5, `${error}`);
  check('F3 and aborts the request', download.signal.aborted);

  // F4: an ordinary failure is passed on
  download = fakeDownload();
  error = null;
  const noNetwork = new Error('no network');
  const failed = SuiSampleMedia.fetchSamples(url).then(() => {}, (err) => { error = err; });
  download.fail(noNetwork);
  await failed;
  check('F4 a failed request fails with its own error', error === noNetwork, `${error}`);
  await sleep(limit + 30);
  check('F4 and nothing is aborted afterwards', !download.signal.aborted);

  (globalThis as any).fetch = realFetch;
  SuiSampleMedia.maxDownloadStall = realLimit;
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
  check('L7 an instrument dropped before its turn stops waiting at once', loading() === 'trumpet', loading());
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

  // L14: the player's instruments go ahead of the score's that are still waiting
  SuiSampleMedia.setAutoLoad(true);
  SuiSampleMedia.setScoreInstruments(['piano', 'violin', 'cello', 'flute']);
  await tick();
  let fluteReady = false;
  SuiSampleMedia.holdInstruments(['flute']).then(() => { fluteReady = true; });
  await tick();
  check('L14 a hold does not cut in on the load in flight', madeKeys() === 'piano' && !fluteReady, madeKeys());
  check('L14 the held instrument is listed first', SuiSampleMedia.status().needed.join(',') === 'flute,piano,violin,cello',
    SuiSampleMedia.status().needed.join(','));
  made[0].finish();
  await tick();
  check('L14 the held instrument loads next', madeKeys() === 'piano,flute' && !fluteReady, madeKeys());
  made[1].finish();
  await tick();
  check('L14 the wait ends when it arrives, before the rest', fluteReady && loaded() === 'flute,piano', loaded());
  await finishAll();
  check('L14 the rest follow in score order', madeKeys() === 'piano,flute,violin,cello', madeKeys());
  check('L14 and all end loaded', loaded() === 'cello,flute,piano,violin', loaded());
  await reset();

  // L15: a hold that ends before its instrument's turn leaves the score's order
  SuiSampleMedia.setAutoLoad(true);
  SuiSampleMedia.setScoreInstruments(['piano', 'violin', 'cello', 'flute']);
  await tick();
  SuiSampleMedia.holdInstruments(['flute']);
  SuiSampleMedia.releaseHold();
  made[0].finish();
  await tick();
  check('L15 after the hold is released the score order is back', madeKeys() === 'piano,violin', madeKeys());
  await finishAll();
  check('L15 and the instrument still loads for the score', madeKeys() === 'piano,violin,cello,flute' && loaded() === 'cello,flute,piano,violin', madeKeys());
  await reset();

  await fetchChecks();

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
