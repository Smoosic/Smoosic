import { SmoScore } from '../data/score';
import { SmoNote, PlayedNote } from '../data/note';
import { SmoOrnament } from '../data/noteModifiers';
import { Pitch } from '../data/common';
import { ScoreRoadMapBuilder } from './roadmap';
/**
 * The upper (direction 1) or lower (direction -1) neighbour of a pitch, for an ornament.  With an
 * accidental, it is the next letter with that accidental; without one, the next step in the key.
 * @internal
 */
export declare const ornamentNeighbour: (pitch: Pitch, keySignature: string, direction: 1 | -1, accidental: string) => Pitch;
/**
 * The played notes of a note's grace notes, which sound on the beat.  Together they take half of the
 * note's written value, shared by their own values; when all of them are slashed, each takes a quarter
 * of its own value, and together at most a quarter of the note's.
 * @internal
 */
export declare const graceNotesPlayed: (note: SmoNote) => PlayedNote[];
/**
 * The ornament that plays when a note has more than one: mordents (and the compound ornaments that
 * are mordents), then turns, then the trill, then prallprall and lineprall.
 * @internal
 */
export declare const playedOrnament: (note: SmoNote) => SmoOrnament | undefined;
/**
 * The played notes of an ornament on a note that plays for 'length' ticks.  Only the top pitch of a
 * chord is ornamented; the other pitches hold from the start.
 * @internal
 */
export declare const ornamentPlayed: (ornament: SmoOrnament, main: PlayedNote, length: number, keySignature: string) => PlayedNote[];
/**
 * Work out the played notes of a note once its whole length is known (for a tied note, the length of
 * the tie): its grace notes on the beat, then the ornament, if there is one and ornaments are allowed,
 * in what is left.  The note has one played note when this is called.
 * @internal
 */
export declare const realizeNote: (note: SmoNote, keySignature: string, ornamentAllowed: boolean) => void;
/**
 * Set the note duration to account for ties.  Tied notes have greater duration,
 * notes tied to don't sound.
 * @param score
 * @param roadMap
 */
export declare const PopulateAudioData: (score: SmoScore, roadMap: ScoreRoadMapBuilder) => void;
