import { SmoMeasure } from '../../smo/data/measure';
import { SmoScore } from '../../smo/data/score';
export declare const fontStacks: Record<string, string[]>;
export declare const getVoiceId: (smoMeasure: SmoMeasure, voiceIx: number) => string;
/**
 * Simple serialize class that produced VEX note and voice objects
 * for vex EasyScore (for easier bug reports and test cases)
 * @category SuiRender
 */
export declare class SmoToVex {
    static convert(smoScore: SmoScore, options: any): string;
}
