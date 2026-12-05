// [Smoosic](https://github.com/AaronDavidNewman/Smoosic)
// Copyright (c) Aaron David Newman 2021.
import { SmoAudioPitch } from '../../smo/data/music';
import { Ref } from 'vue';
import { SmoOscillatorInfo, SmoInstrument, SmoOscillatorInfoAllTypes,
  SmoOscillatorInfoNumberType, SmoOscillatorInfoNumberArType, SmoOscillatorInfoStringType, SmoOscillatorInfoStringNullType,
  SmoOscillatorInfoWaveformType, SmoOscillatorInfoSustainType, SmoOscillatorInfoOptionsType } from '../../smo/data/staffModifiers';
import {
  getSoundfontKits,
  Soundfont,
  getSoundfontNames,
  Reverb,
  Soundfont2Sampler,
} from 'smplr';
import type { StorageResponse } from 'smplr';

export const instrumentSampleMap: Record<string, string> = {
  'piano':'acoustic_grand_piano',
  'accordion': 'accordion',
  'electricPiano':'electric_piano_1',
  'bass':'acoustic_bass',
  'jazzBass': 'electric_bass_finger',
  'eGuitar': 'electric_guitar_jazz',
  'cello': 'cello',
  'violin': 'violin',
  'trumpet':'trumpet',
  'horn': 'french_horn',
  'trombone':'trombone',
  'tuba': 'tuba',
  'clarinet':'clarinet',
  'flute':'flute',
  'altoSax':'alto_sax',
  'tenorSax':'tenor_sax',
  'bariSax':'baritone_sax',
   'pad': 'pad_3_polysynth',
   'percussion':'timpani'
};
/**
 * The samplers that are ready to play, by Smoosic instrument key.  Only {@link SuiSampleMedia}
 * adds to or removes from this.  It has no prototype, so an instrument key such as
 * 'constructor' from a score file finds nothing.
 */
export const loadedSoundfonts: Record<string, Soundfont> = Object.create(null);
const percussionSampleUrl = 'https://smoosic.github.io/SmoSounds/drumfont/percussion-ogg.js';

/**
 * A set of parameters from the instrument interface used to create audio from samples.
 * @category SuiAudio
 */
  export interface SampleChooserParams {
  family?: string,
  instrument: string,
  frequency: number,
  duration: number,
  gain: number,
  articulation?: string
}
/**
 * A function prototype that chooses from among samples to return the correct one for that note
 */
export type SampleChooser = (params: SampleChooserParams, samples: SmoOscillatorInfo[]) => AudioSample | null;
/**
 * A specific audio sample that can be converted into an audio node
 * @category SuiAudio
 */
export interface AudioSample {
  sample: AudioBuffer,
  frequency: number,
  patch: string,
  gain: number
}
/**
 * Interface for a chooser function and a set of samples
 * @category SuiAudio
 */
export interface InstrumentSampleChooser {
  instrument: string,
  sampleChooser: SampleChooser,
  samples: SmoOscillatorInfo[]
}

/**
 * What the sample loader holds and is fetching, for checks and debugging.
 * @category SuiAudio
 */
export interface SampleLoaderStatus {
  /** instruments that should be loaded */
  needed: string[],
  /** instruments that are ready to play */
  loaded: string[],
  /** instruments that are being fetched, or waiting their turn */
  loading: string[]
}
/**
 * Loads the audio samples for instruments, and releases them again.
 *
 * Each instrument decodes to about 100 MB of audio, so only the instruments that are
 * needed are kept.  An instrument is needed if any of these names it:
 * - the score, as reported by the view through {@link SuiSampleMedia.setScoreInstruments}
 * - the player, while it plays, through {@link SuiSampleMedia.holdInstruments}
 * - {@link SuiSampleMedia.samplePromise}, which asks for all of them
 *
 * The first two count only once {@link SuiSampleMedia.setAutoLoad} has turned loading on, so
 * a page that only displays a score downloads nothing.
 *
 * Instruments load one at a time.  When one finishes, the next is chosen from those still
 * waiting: the player's first, then the score's.  A download that receives no data for
 * {@link SuiSampleMedia.maxDownloadStall} is given up, so it cannot hold back the rest.
 * @category SuiAudio
 */
export class SuiSampleMedia {
  static sampleFiles: SmoOscillatorInfo[] = [];
  static sampleBufferMap: Record<string, AudioBuffer> = {};
  static sampleOscMap: Record<string, SmoOscillatorInfo[]> = {};
  static instrumentChooser: Record<string, InstrumentSampleChooser> = {};
  static receivedBuffer: boolean = false;
  private static _audio: AudioContext | null = null;
  private static _reverb: Reverb | null = null;
  private static autoLoad: boolean = false;
  private static scoreKeys: string[] = [];
  private static heldKeys: string[] = [];
  private static pinnedKeys: string[] = [];
  /**
   * The longest a sample download may go without receiving any data, in milliseconds.  After
   * that it counts as failed, and the next instrument loads.
   */
  static maxDownloadStall: number = 10000;
  // The instrument being fetched, and those waiting their turn.  Each promise resolves when
  // that instrument is loaded, has failed, or is no longer needed.  These promises never reject.
  private static loading: Record<string, Promise<void>> = Object.create(null);
  // resolves the promise in `loading` for the same key
  private static loadEnded: Record<string, () => void> = Object.create(null);
  // the one instrument being fetched.  Instruments load one at a time: each decodes to about 100 MB.
  private static activeKey: string | null = null;
  private static endHoldWait: (() => void) | null = null;
  static getFamilyForInstrument(instKey: string): string {
    const sound = SuiSampleMedia.instrumentChooser[instKey];
    if (sound && sound.samples.length) {
      return sound.samples[0].family;
    }
    return 'keyboard';
  }
  /**
   * The audio context that every sampler plays on.  Note start times are taken from this
   * context's clock, so there must be only one.  Created the first time it is asked for.
   */
  static get audio(): AudioContext {
    if (!SuiSampleMedia._audio) {
      SuiSampleMedia._audio = new AudioContext();
    }
    return SuiSampleMedia._audio;
  }
  /**
   * Turn on (or off) loading the instruments that the score and the player ask for.
   * It is off until the application turns it on.
   */
  static setAutoLoad(on: boolean) {
    SuiSampleMedia.autoLoad = on;
    SuiSampleMedia.reconcile();
  }
  /**
   * Say which instruments the whole score uses.  This replaces what was said before, so an
   * instrument that is no longer named is released.
   * @param keys instrument keys, as in `SmoInstrument.instrument`.  Keys with no samples, such as 'none', are ignored.
   */
  static setScoreInstruments(keys: string[]) {
    SuiSampleMedia.scoreKeys = SuiSampleMedia.sampledKeys(keys);
    SuiSampleMedia.reconcile();
  }
  /**
   * Keep these instruments loaded until {@link SuiSampleMedia.releaseHold}, whatever the
   * score says in the meantime.  The player does this for the music it is playing.
   * @param keys instrument keys.  Keys with no samples are ignored.
   * @param onProgress called with a percentage, and only if some instrument is not ready yet
   * @returns a promise that resolves once none of these instruments is still loading, or the hold is released
   */
  static holdInstruments(keys: string[], onProgress?: (percent: number) => void): Promise<void> {
    SuiSampleMedia.finishHoldWait();
    SuiSampleMedia.heldKeys = SuiSampleMedia.sampledKeys(keys);
    SuiSampleMedia.reconcile();
    const pending = SuiSampleMedia.heldKeys
      .filter((key) => !!SuiSampleMedia.loading[key])
      .map((key) => SuiSampleMedia.loading[key]);
    if (pending.length === 0) {
      return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      let waiting = true;
      let arrived = 0;
      SuiSampleMedia.endHoldWait = () => {
        waiting = false;
        resolve();
      };
      const report = () => {
        if (waiting && onProgress) {
          onProgress(Math.round((arrived / pending.length) * 100));
        }
      };
      report();
      pending.forEach((load) => load.then(() => {
        arrived += 1;
        report();
        if (waiting && arrived === pending.length) {
          SuiSampleMedia.finishHoldWait();
        }
      }));
    });
  }
  /**
   * End the hold from {@link SuiSampleMedia.holdInstruments}.  Instruments it was keeping
   * that the score no longer uses are released.
   */
  static releaseHold() {
    SuiSampleMedia.finishHoldWait();
    SuiSampleMedia.heldKeys = [];
    SuiSampleMedia.reconcile();
  }
  /**
   * @returns a promise that resolves when no instrument is loading
   */
  static async settled(): Promise<void> {
    let pending = Object.values(SuiSampleMedia.loading);
    while (pending.length > 0) {
      await Promise.all(pending);
      pending = Object.values(SuiSampleMedia.loading);
    }
  }
  static status(): SampleLoaderStatus {
    return {
      needed: SuiSampleMedia.neededKeys(),
      loaded: Object.keys(loadedSoundfonts),
      loading: Object.keys(SuiSampleMedia.loading)
    };
  }
  /**
   * Create the sampler for an instrument.  It starts fetching its samples at once.
   * This and {@link SuiSampleMedia.connectEffects} are the only places that touch the audio
   * library, so a test can replace them.
   */
  static createSampler(key: string): Soundfont {
    const source = key === 'percussion' ?
      { instrumentUrl: percussionSampleUrl } : { instrument: instrumentSampleMap[key] };
    return new Soundfont(SuiSampleMedia.audio, { ...source, storage: { fetch: SuiSampleMedia.fetchSamples } });
  }
  /**
   * Download a sample file for the audio library, giving up if no data arrives for
   * {@link SuiSampleMedia.maxDownloadStall}.  The limit is on the time without data and not on
   * the whole download, so a slow connection that keeps delivering is left to finish.
   * @returns the response once all of it has arrived.  Rejects if the download fails or stalls.
   */
  static async fetchSamples(url: string): Promise<StorageResponse> {
    const limit = SuiSampleMedia.maxDownloadStall;
    const stalled = new Error(`no data for ${limit / 1000} seconds`);
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined = undefined;
    const dataArrived = () => {
      clearTimeout(timer);
      timer = setTimeout(() => abort.abort(stalled), limit);
    };
    try {
      dataArrived();
      const response = await fetch(url, { signal: abort.signal });
      const chunks: BlobPart[] = [];
      const reader = response.body ? response.body.getReader() : null;
      while (reader) {
        dataArrived();
        const part = await reader.read();
        if (part.done) {
          break;
        }
        chunks.push(part.value);
      }
      const body = new Blob(chunks);
      return {
        status: response.status,
        text: () => body.text(),
        arrayBuffer: () => body.arrayBuffer(),
        json: async () => JSON.parse(await body.text())
      };
    } catch (err) {
      // an abort is reported in different ways; say what happened
      throw abort.signal.aborted ? stalled : err;
    } finally {
      clearTimeout(timer);
    }
  }
  /**
   * Send a loaded sampler to the reverb.  There is one reverb for all instruments: a reverb
   * cannot be removed once created, so one per instrument would pile up as instruments
   * come and go.
   */
  static connectEffects(sampler: Soundfont) {
    if (!SuiSampleMedia._reverb) {
      SuiSampleMedia._reverb = new Reverb(SuiSampleMedia.audio);
    }
    sampler.output.addEffect('reverb', SuiSampleMedia._reverb, 0.1);
  }
  /**
   * Load the samples for every instrument, and keep them.  A page that wants only the
   * instruments in its score should call {@link SuiSampleMedia.setAutoLoad} instead.
   * @param audio not used.  Samplers play on {@link SuiSampleMedia.audio}.
   * @param setProgress called with a percentage as each instrument finishes
   * @returns - promise, resolved when every instrument has loaded or failed to
   */
  static async samplePromise(audio: AudioContext, setProgress: (percent: number) => void): Promise<any> {
    const keys = Object.keys(instrumentSampleMap);
    let finished = 0;
    SuiSampleMedia.pinnedKeys = keys;
    SuiSampleMedia.reconcile();
    await Promise.all(keys.map(async (key) => {
      await SuiSampleMedia.loading[key];
      finished += 1;
      setProgress(Math.round((finished / keys.length) * 100));
    }));
  }
  // the keys that have samples, each once.
  private static sampledKeys(keys: string[]): string[] {
    const rv: string[] = [];
    keys.forEach((key) => {
      if (Object.prototype.hasOwnProperty.call(instrumentSampleMap, key) && rv.indexOf(key) < 0) {
        rv.push(key);
      }
    });
    return rv;
  }
  // the player's instruments come first, since it is waiting for them.
  private static neededKeys(): string[] {
    const asked = SuiSampleMedia.autoLoad ? SuiSampleMedia.heldKeys.concat(SuiSampleMedia.scoreKeys) : [];
    return SuiSampleMedia.sampledKeys(asked.concat(SuiSampleMedia.pinnedKeys));
  }
  private static finishHoldWait() {
    const endWait = SuiSampleMedia.endHoldWait;
    SuiSampleMedia.endHoldWait = null;
    if (endWait) {
      endWait();
    }
  }
  // Make what is loaded match what is needed: release the rest, and queue what is missing.
  private static reconcile() {
    const needed = SuiSampleMedia.neededKeys();
    Object.keys(loadedSoundfonts).forEach((key) => {
      if (needed.indexOf(key) < 0) {
        const sampler = loadedSoundfonts[key];
        delete loadedSoundfonts[key];
        SuiSampleMedia.releaseSampler(key, sampler);
      }
    });
    needed.forEach((key) => {
      if (!loadedSoundfonts[key] && !SuiSampleMedia.loading[key]) {
        SuiSampleMedia.loading[key] = new Promise<void>((resolve) => {
          SuiSampleMedia.loadEnded[key] = resolve;
        });
      }
    });
    // An instrument that is waiting and no longer needed is never fetched.  The one being
    // fetched is left to finish: see loadInstrument.
    Object.keys(SuiSampleMedia.loading).forEach((key) => {
      if (key !== SuiSampleMedia.activeKey && needed.indexOf(key) < 0) {
        SuiSampleMedia.endLoad(key);
      }
    });
    SuiSampleMedia.startNextLoad();
  }
  // Start fetching the next instrument, unless one is being fetched.  The order is decided here
  // and not when an instrument is queued, so one the player asks for later still goes ahead of
  // the score's: neededKeys lists the player's first.
  private static startNextLoad() {
    if (SuiSampleMedia.activeKey !== null) {
      return;
    }
    const next = SuiSampleMedia.neededKeys().find((key) => !!SuiSampleMedia.loading[key]);
    if (next !== undefined) {
      SuiSampleMedia.activeKey = next;
      SuiSampleMedia.loadInstrument(next);
    }
  }
  // The load for this instrument is over, whatever came of it.
  private static endLoad(key: string) {
    const ended = SuiSampleMedia.loadEnded[key];
    delete SuiSampleMedia.loading[key];
    delete SuiSampleMedia.loadEnded[key];
    if (ended) {
      ended();
    }
  }
  // Fetch one instrument, then start the next.  What is needed can change during the fetch, so
  // it is checked again afterwards.  A failure is logged, and the next reconcile tries again.
  // This never rejects.
  private static async loadInstrument(key: string): Promise<void> {
    let sampler: Soundfont | null = null;
    try {
      sampler = SuiSampleMedia.createSampler(key);
      await sampler.load;
    } catch (err) {
      console.warn(`could not load the samples for ${key}: ${err}`);
      if (sampler) {
        SuiSampleMedia.releaseSampler(key, sampler);
      }
      sampler = null;
    }
    // A sampler is only released once its load has finished.  Released sooner, it would go on
    // filling its buffers, and they could not be freed.
    if (sampler && SuiSampleMedia.neededKeys().indexOf(key) < 0) {
      SuiSampleMedia.releaseSampler(key, sampler);
    } else if (sampler) {
      try {
        SuiSampleMedia.connectEffects(sampler);
      } catch (err) {
        console.warn(`could not add reverb to ${key}: ${err}`);
      }
      loadedSoundfonts[key] = sampler;
    }
    SuiSampleMedia.activeKey = null;
    SuiSampleMedia.endLoad(key);
    SuiSampleMedia.startNextLoad();
  }
  // stop() first: it clears the notes the sampler has scheduled.  disconnect() alone frees the
  // buffers and leaves those notes to throw when their time comes.
  private static releaseSampler(key: string, sampler: Soundfont) {
    try {
      sampler.stop();
      sampler.disconnect();
    } catch (err) {
      console.warn(`could not release the samples for ${key}: ${err}`);
    }
  }
}
