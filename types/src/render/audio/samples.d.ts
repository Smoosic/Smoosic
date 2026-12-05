import { SmoOscillatorInfo } from '../../smo/data/staffModifiers';
import { Soundfont } from 'smplr';
import type { StorageResponse } from 'smplr';
export declare const instrumentSampleMap: Record<string, string>;
/**
 * The samplers that are ready to play, by Smoosic instrument key.  Only {@link SuiSampleMedia}
 * adds to or removes from this.  It has no prototype, so an instrument key such as
 * 'constructor' from a score file finds nothing.
 */
export declare const loadedSoundfonts: Record<string, Soundfont>;
/**
 * A set of parameters from the instrument interface used to create audio from samples.
 * @category SuiAudio
 */
export interface SampleChooserParams {
    family?: string;
    instrument: string;
    frequency: number;
    duration: number;
    gain: number;
    articulation?: string;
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
    sample: AudioBuffer;
    frequency: number;
    patch: string;
    gain: number;
}
/**
 * Interface for a chooser function and a set of samples
 * @category SuiAudio
 */
export interface InstrumentSampleChooser {
    instrument: string;
    sampleChooser: SampleChooser;
    samples: SmoOscillatorInfo[];
}
/**
 * What the sample loader holds and is fetching, for checks and debugging.
 * @category SuiAudio
 */
export interface SampleLoaderStatus {
    /** instruments that should be loaded */
    needed: string[];
    /** instruments that are ready to play */
    loaded: string[];
    /** instruments that are being fetched, or waiting their turn */
    loading: string[];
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
export declare class SuiSampleMedia {
    static sampleFiles: SmoOscillatorInfo[];
    static sampleBufferMap: Record<string, AudioBuffer>;
    static sampleOscMap: Record<string, SmoOscillatorInfo[]>;
    static instrumentChooser: Record<string, InstrumentSampleChooser>;
    static receivedBuffer: boolean;
    private static _audio;
    private static _reverb;
    private static autoLoad;
    private static scoreKeys;
    private static heldKeys;
    private static pinnedKeys;
    /**
     * The longest a sample download may go without receiving any data, in milliseconds.  After
     * that it counts as failed, and the next instrument loads.
     */
    static maxDownloadStall: number;
    private static loading;
    private static loadEnded;
    private static activeKey;
    private static endHoldWait;
    static getFamilyForInstrument(instKey: string): string;
    /**
     * The audio context that every sampler plays on.  Note start times are taken from this
     * context's clock, so there must be only one.  Created the first time it is asked for.
     */
    static get audio(): AudioContext;
    /**
     * Turn on (or off) loading the instruments that the score and the player ask for.
     * It is off until the application turns it on.
     */
    static setAutoLoad(on: boolean): void;
    /**
     * Say which instruments the whole score uses.  This replaces what was said before, so an
     * instrument that is no longer named is released.
     * @param keys instrument keys, as in `SmoInstrument.instrument`.  Keys with no samples, such as 'none', are ignored.
     */
    static setScoreInstruments(keys: string[]): void;
    /**
     * Keep these instruments loaded until {@link SuiSampleMedia.releaseHold}, whatever the
     * score says in the meantime.  The player does this for the music it is playing.
     * @param keys instrument keys.  Keys with no samples are ignored.
     * @param onProgress called with a percentage, and only if some instrument is not ready yet
     * @returns a promise that resolves once none of these instruments is still loading, or the hold is released
     */
    static holdInstruments(keys: string[], onProgress?: (percent: number) => void): Promise<void>;
    /**
     * End the hold from {@link SuiSampleMedia.holdInstruments}.  Instruments it was keeping
     * that the score no longer uses are released.
     */
    static releaseHold(): void;
    /**
     * @returns a promise that resolves when no instrument is loading
     */
    static settled(): Promise<void>;
    static status(): SampleLoaderStatus;
    /**
     * Create the sampler for an instrument.  It starts fetching its samples at once.
     * This and {@link SuiSampleMedia.connectEffects} are the only places that touch the audio
     * library, so a test can replace them.
     */
    static createSampler(key: string): Soundfont;
    /**
     * Download a sample file for the audio library, giving up if no data arrives for
     * {@link SuiSampleMedia.maxDownloadStall}.  The limit is on the time without data and not on
     * the whole download, so a slow connection that keeps delivering is left to finish.
     * @returns the response once all of it has arrived.  Rejects if the download fails or stalls.
     */
    static fetchSamples(url: string): Promise<StorageResponse>;
    /**
     * Send a loaded sampler to the reverb.  There is one reverb for all instruments: a reverb
     * cannot be removed once created, so one per instrument would pile up as instruments
     * come and go.
     */
    static connectEffects(sampler: Soundfont): void;
    /**
     * Load the samples for every instrument, and keep them.  A page that wants only the
     * instruments in its score should call {@link SuiSampleMedia.setAutoLoad} instead.
     * @param audio not used.  Samplers play on {@link SuiSampleMedia.audio}.
     * @param setProgress called with a percentage as each instrument finishes
     * @returns - promise, resolved when every instrument has loaded or failed to
     */
    static samplePromise(audio: AudioContext, setProgress: (percent: number) => void): Promise<any>;
    private static sampledKeys;
    private static neededKeys;
    private static finishHoldWait;
    private static reconcile;
    private static startNextLoad;
    private static endLoad;
    private static loadInstrument;
    private static releaseSampler;
}
