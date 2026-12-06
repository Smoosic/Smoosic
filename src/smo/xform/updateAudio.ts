import { SmoScore } from '../data/score';
import { SmoSelector, SmoSelection } from './selections';
import { SmoTie, SmoStaffHairpin, SmoStaffTextBracket } from '../data/staffModifiers';
import { SmoMusic } from '../data/music';
import { SmoNote, PlayedNote } from '../data/note';
import { SmoArticulation, SmoGraceNote, SmoOrnament } from '../data/noteModifiers';
import { SmoDynamicText } from '../data/noteModifiers';
import { Pitch } from '../data/common';

import { ScoreRoadMapBuilder } from './roadmap';
/**
 * Modules to update the audio information used in audio export and real-time playback.
 * @param selections 
 * @returns 
 */
/**
 * last note that is not a rest in the selections
 * @param selections 
 * @returns 
 */
const  getLastActualNote = (selections: SmoSelection[]) => {
  for (let i = selections.length - 1; i >= 0; --i) {
    const note = selections[i].note;
    if (note && !note.isRest()) {
      return note;
    }
  }
  return null;
}
/**
 * First note that is not a rest in the selection
 * @param selections 
 * @returns 
 */
const getFirstActualNote = (selections: SmoSelection[]) => {
    for (let i = 0; i < selections.length; ++i) {
      const note = selections[i].note;
      if (note && !note.isRest()) {
        return note;
      }
    }
    return null;
}
/**
 * From a line modifier (sequential selections), gradually change dynamics across the range
 * @param score 
 * @param innerSelections 
 * @param sign indicates increase or decrease
 * @param startSelector 
 * @param endSelector 
 */
const assignDynamicsFromModifier = 
  (score: SmoScore, innerSelections: SmoSelection[], sign: number, startSelector: SmoSelector, endSelector: SmoSelector) => {
  if (innerSelections.length > 1) {
    const lastNote = getLastActualNote(innerSelections);
    const firstNote = getFirstActualNote(innerSelections);
    const tickTotal = SmoSelection.countTicks(score, startSelector, endSelector)
    if (lastNote && firstNote) {
      if (lastNote.audioData.volume.length && firstNote.audioData.volume.length) {
        for (let i = 0; i < firstNote.audioData.volume.length; ++i) {
          if (lastNote.audioData.volume.length > i) {
            let firstGain = firstNote.audioData.volume[i];
            let lastGain = lastNote.audioData.volume[i];
            if (firstGain === lastGain) {
              lastGain = 0.1 * sign + firstGain;
            }
            let currentGain = firstGain;
            innerSelections.forEach((sel, iix) => {
              if (sel.note) {
                const note = sel.note;
                const ticks = note.tickCount;
                // TODO: this calculates the average volume for the note.  If the note is long, we'd want
                // a cresc. envelope, we need to modify audio routines for this.
                const endGain = currentGain + (lastGain - firstGain) * (ticks / tickTotal);
                const gain = (currentGain + endGain) / 2;
                if (note.audioData.volume.length > i)  {
                  note.audioData.volume[i] = gain
                } else {
                  note.audioData.volume.push(gain)
                }
                currentGain = endGain;
              }
            });
          }
        }
      }
    }
  }
}
const assignTextBracketDynamics = (score: SmoScore, selection: SmoSelection) => {
  const textBrackets = selection.staff.getTextBracketsStartingAt(selection.selector);
  textBrackets.forEach((textBracket: SmoStaffTextBracket) => {
    if (textBracket.text.toLowerCase().startsWith('cres') || textBracket.text.toLowerCase().startsWith('dim')) {
      let innerSelections = SmoSelection.innerSelections(score,
        textBracket.startSelector, textBracket.endSelector
      );
      let sign = 1;
      if (textBracket.text.startsWith('dim')) {
        sign = -1;
      }
      assignDynamicsFromModifier(score, innerSelections, sign, textBracket.startSelector, textBracket.endSelector);
    }
  });
}
const assignHairpinDynamics = (score: SmoScore, selection: SmoSelection) => {
  const hairpins = selection.staff.getHairpinsStartingAt(selection.selector);
  // const textBrackets = selection.staff.getTextBracketsStartingAt(selection.selector);
  hairpins.forEach((hairpin) => {
    let innerSelections = SmoSelection.innerSelections(score,
      hairpin.startSelector, hairpin.endSelector
    );
    let sign = -1;
    if (hairpin.hairpinType === SmoStaffHairpin.types.CRESCENDO) {
      sign = 1;
    }
    assignDynamicsFromModifier(score, innerSelections, sign, hairpin.startSelector, hairpin.endSelector);
  });
}
const setDynamics = (score: SmoScore) => {
  const normalizationNotes: Record<number, SmoNote[]> = {};
  score.staves.forEach((staff) => {
    let dynamic = SmoMusic.dynamicVolumeMap['mp'];
    let overallTick = 0;
    const mm = staff.measures[0];
    mm.voices.forEach((voice, vix: number) => {
      // selection is for dynamics text, selection 2 is for dynamic lines (cresc. etc)
      let selection = SmoSelection.noteSelection(score, 
          staff.staffId, mm.measureNumber.measureIndex, vix, 0
          );
      let selection2 = SmoSelection.noteSelection(score, 
          staff.staffId, mm.measureNumber.measureIndex, vix, 0
          );
      // assign volume based on dynamic markings alone
      let measureTick = 0;
      while (selection) {
        const note = selection.note;
        const curTick = overallTick + measureTick;
        if (note) {
          if (!note?.isRest()) {
            if (!normalizationNotes[curTick]) {
              normalizationNotes[curTick] = [];
            }
            normalizationNotes[curTick].push(note!);
          }
          note.audioData.volume.splice(0);
          if (note.isRest()) {
            note.audioData.volume = [0];
          } else {
            const curDynamics = note.getModifiers('SmoDynamicText');
            if (curDynamics.length > 0) {
              note.audioData.volume = curDynamics.map((dd) => 
                SmoMusic.dynamicVolumeMap[(dd as SmoDynamicText).text]);
              dynamic = note.audioData.volume[0];
            } else {
              note.audioData.volume.push(dynamic);
            }
            const articulations: SmoArticulation[] = note.getArticulations();
            const marcato = 
              articulations.findIndex((xx) => xx.articulation === SmoArticulation.articulations.marcato) >= 0;
            const accent = 
              articulations.findIndex((xx) => xx.articulation === SmoArticulation.articulations.accent) >= 0;
            for (let av = 0; av < note.audioData.volume.length; ++av) {
              if (marcato) {
                note.audioData.volume[av] += 0.1;
              } else if (accent) {
                note.audioData.volume[av] += 0.1;
              }
            }
          }
        }
        const selector = selection.selector;
        selection = SmoSelection.nextNoteSelectionIncludeVoice(score,
          selector.staff, selector.measure, selector.voice, selector.tick);
        measureTick += note? note.tickCount: 0;
      }
      selection2 = SmoSelection.noteSelection(score, 
          staff.staffId, mm.measureNumber.measureIndex, vix, 0
          );
      // adjust for hairpin/crescendo etc.
      while (selection2) {
        assignHairpinDynamics(score, selection2);
        assignTextBracketDynamics(score, selection2);
        const selector = selection2.selector;
        selection2 = SmoSelection.nextNoteSelectionIncludeVoice(score,
          selector.staff, selector.measure, selector.voice, selector.tick);
      }
      overallTick += mm.getMaxTicksVoice();
    });
  });
}
const copyPitch = (pitch: Pitch): Pitch => JSON.parse(JSON.stringify(pitch));
const letterOrder = ['c', 'd', 'e', 'f', 'g', 'a', 'b'];
/**
 * The upper (direction 1) or lower (direction -1) neighbour of a pitch, for an ornament.  With an
 * accidental, it is the next letter with that accidental; without one, the next step in the key.
 * @internal
 */
export const ornamentNeighbour = (pitch: Pitch, keySignature: string, direction: 1 | -1, accidental: string): Pitch => {
  if (!accidental) {
    return SmoMusic.getIntervalInKey(pitch, keySignature, direction);
  }
  const letterIx = letterOrder.indexOf(pitch.letter);
  const nextIx = letterIx + direction;
  let octave = pitch.octave;
  if (nextIx > 6) {
    octave += 1;
  } else if (nextIx < 0) {
    octave -= 1;
  }
  return { letter: letterOrder[(nextIx + 7) % 7] as Pitch['letter'], accidental, octave };
}
/**
 * The played notes of a note's grace notes, which sound on the beat.  Together they take half of the
 * note's written value, shared by their own values; when all of them are slashed, each takes a quarter
 * of its own value, and together at most a quarter of the note's.
 * @internal
 */
export const graceNotesPlayed = (note: SmoNote): PlayedNote[] => {
  const graceNotes: SmoGraceNote[] = note.getGraceNotes();
  if (graceNotes.length === 0 || note.isRest()) {
    return [];
  }
  const values = graceNotes.map((gn) => gn.tickCount());
  const valueSum = values.reduce((a, b) => a + b, 0);
  let lengths: number[];
  if (graceNotes.every((gn) => gn.slash)) {
    lengths = values.map((value) => value / 4);
    const cap = note.tickCount / 4;
    const sum = valueSum / 4;
    if (sum > cap) {
      lengths = lengths.map((length) => length * cap / sum);
    }
  } else {
    lengths = values.map((value) => value * (note.tickCount / 2) / valueSum);
  }
  return graceNotes.map((gn, ix) => ({
    pitches: gn.pitches.map(copyPitch),
    duration: lengths[ix],
    durationPct: 0.9
  }));
}
type FigureNote = 'U' | 'M' | 'L';
/**
 * An ornament written out: quick notes (each a number of quick-note lengths), an optional trill, quick
 * notes after the trill, and whether the main note holds at the end.
 * @internal
 */
interface OrnamentFigure {
  before: [FigureNote, number][],
  trill: boolean,
  after: [FigureNote, number][],
  held: boolean,
  /** quick notes are a quarter of the note (mordents) or an eighth (turns and the rest) */
  quickDivisor: number
}
const figures: Record<string, OrnamentFigure> = {
  mordent: { before: [['M', 1], ['U', 1]], trill: false, after: [], held: true, quickDivisor: 4 },
  mordent_inverted: { before: [['M', 1], ['L', 1]], trill: false, after: [], held: true, quickDivisor: 4 },
  turn: { before: [['U', 1], ['M', 1], ['L', 1]], trill: false, after: [], held: true, quickDivisor: 8 },
  turn_inverted: { before: [['L', 1], ['M', 1], ['U', 1]], trill: false, after: [], held: true, quickDivisor: 8 },
  tr: { before: [], trill: true, after: [], held: false, quickDivisor: 8 },
  prallprall: { before: [['M', 1], ['U', 1], ['M', 1], ['U', 1]], trill: false, after: [], held: true, quickDivisor: 8 },
  lineprall: { before: [['U', 2], ['M', 1], ['U', 1]], trill: false, after: [], held: true, quickDivisor: 8 },
  upprall: { before: [['L', 1], ['M', 1]], trill: true, after: [], held: false, quickDivisor: 8 },
  upmordent: { before: [['L', 1], ['M', 1], ['U', 1]], trill: false, after: [], held: true, quickDivisor: 8 },
  downmordent: { before: [['U', 1], ['M', 1], ['L', 1]], trill: false, after: [], held: true, quickDivisor: 8 },
  prallup: { before: [], trill: true, after: [['L', 1], ['M', 1], ['U', 1], ['M', 1]], held: false, quickDivisor: 8 },
  pralldown: { before: [], trill: true, after: [['U', 1], ['M', 1], ['L', 1], ['M', 1]], held: false, quickDivisor: 8 }
};
/**
 * The ornament that plays when a note has more than one: mordents (and the compound ornaments that
 * are mordents), then turns, then the trill, then prallprall and lineprall.
 * @internal
 */
export const playedOrnament = (note: SmoNote): SmoOrnament | undefined => {
  const order: ((orn: SmoOrnament) => boolean)[] = [
    (orn) => orn.isMordent(),
    (orn) => orn.isTurn(),
    (orn) => orn.ornament === SmoOrnament.ornaments.trill,
    (orn) => orn.ornament === SmoOrnament.ornaments.prallprall || orn.ornament === SmoOrnament.ornaments.lineprall
  ];
  for (let i = 0; i < order.length; ++i) {
    const found = note.ornaments.find((orn) => order[i](orn) && figures[orn.ornament] !== undefined);
    if (found) {
      return found;
    }
  }
  return undefined;
}
/**
 * Alternate two pitches for this long, starting with 16ths and speeding up to 32nds
 */
const trillSteps = (first: Pitch, second: Pitch, length: number): { pitch: Pitch, duration: number }[] => {
  const steps: { pitch: Pitch, duration: number }[] = [];
  let remaining = length;
  let trillDuration = 1024;
  const fastest = trillDuration / 2;
  let ix = 0;
  while (remaining > 0.001) {
    steps.push({ pitch: ix % 2 === 0 ? first : second, duration: Math.min(trillDuration, remaining) });
    remaining -= trillDuration;
    if (trillDuration > fastest) {
      trillDuration /= Math.pow(2, 0.5);
    }
    ix += 1;
  }
  return steps;
}
/**
 * The played notes of an ornament on a note that plays for 'length' ticks.  Only the top pitch of a
 * chord is ornamented; the other pitches hold from the start.
 * @internal
 */
export const ornamentPlayed = (ornament: SmoOrnament, main: PlayedNote, length: number, keySignature: string): PlayedNote[] => {
  const figure = figures[ornament.ornament];
  let topIx = 0;
  main.pitches.forEach((pitch, ix) => {
    if (SmoMusic.smoPitchToInt(pitch) > SmoMusic.smoPitchToInt(main.pitches[topIx])) {
      topIx = ix;
    }
  });
  const pitches: Record<FigureNote, Pitch> = {
    M: copyPitch(main.pitches[topIx]),
    U: ornamentNeighbour(main.pitches[topIx], keySignature, 1, ornament.accidentalAbove),
    L: ornamentNeighbour(main.pitches[topIx], keySignature, -1, ornament.accidentalBelow)
  };
  const held = main.pitches.filter((_, ix) => ix !== topIx).map(copyPitch);
  const delayed = ornament.offset === SmoOrnament.offsets.after;
  // the quick notes, as written for a delayed ornament without a trill: the main note merges with the held one
  let quickBefore = figure.before;
  if (delayed && !figure.trill) {
    quickBefore = figure.before.concat([['M', 1]]);
    if (quickBefore[0][0] === 'M') {
      quickBefore = quickBefore.slice(1);
    }
  }
  const units = quickBefore.concat(figure.after).map((step) => step[1]).reduce((a, b) => a + b, 0);
  // usual quick-note length, shortened so that the figure fits
  let quick = Math.floor(Math.min(length / figure.quickDivisor, 2048));
  quick = Math.min(quick, Math.floor(length / (units + 1)));
  const steps: { pitch: Pitch, duration: number }[] = [];
  const addQuick = (list: [FigureNote, number][]) => {
    list.forEach(([which, count]) => steps.push({ pitch: copyPitch(pitches[which]), duration: quick * count }));
  };
  const quickLength = (list: [FigureNote, number][]) => list.map((step) => step[1] * quick).reduce((a, b) => a + b, 0);
  if (delayed && figure.trill) {
    // the main note for the first half, then the figure in the second half
    const firstHalf = length / 2;
    steps.push({ pitch: copyPitch(pitches.M), duration: firstHalf });
    addQuick(figure.before);
    const trillLength = length - firstHalf - quickLength(figure.before) - quickLength(figure.after);
    trillSteps(copyPitch(pitches.U), copyPitch(pitches.M), trillLength).forEach((step) => steps.push(step));
    addQuick(figure.after);
  } else if (delayed) {
    // the main note, then the quick notes at the end
    steps.push({ pitch: copyPitch(pitches.M), duration: length - quickLength(quickBefore) });
    addQuick(quickBefore);
  } else {
    addQuick(figure.before);
    if (figure.trill) {
      const trillLength = length - quickLength(figure.before) - quickLength(figure.after);
      const previous = figure.before.length ? figure.before[figure.before.length - 1][0] : '';
      // a trill that follows the main note starts on the upper note
      const [first, second] = previous === 'M' ? [pitches.U, pitches.M] : [pitches.M, pitches.U];
      trillSteps(copyPitch(first), copyPitch(second), trillLength).forEach((step) => steps.push(step));
    }
    addQuick(figure.after);
    if (figure.held) {
      steps.push({ pitch: copyPitch(pitches.M), duration: length - quickLength(figure.before) });
    }
  }
  const played: PlayedNote[] = steps.filter((step) => step.duration > 0).map((step) => ({
    pitches: [step.pitch],
    duration: step.duration,
    durationPct: main.durationPct
  }));
  if (held.length && played.length) {
    played[0].holdPitches = held;
  }
  return played;
}

/**
 * Work out the played notes of a note once its whole length is known (for a tied note, the length of
 * the tie): its grace notes on the beat, then the ornament, if there is one and ornaments are allowed,
 * in what is left.  The note has one played note when this is called.
 * @internal
 */
export const realizeNote = (note: SmoNote, keySignature: string, ornamentAllowed: boolean) => {
  if (note.isRest() || note.audioData.playedNotes.length !== 1) {
    return;
  }
  const main = note.audioData.playedNotes[0];
  const grace = graceNotesPlayed(note);
  const graceLength = grace.map((pn) => pn.duration).reduce((a, b) => a + b, 0);
  main.duration -= graceLength;
  let playedNotes = [main];
  const ornament = ornamentAllowed ? playedOrnament(note) : undefined;
  if (ornament) {
    playedNotes = ornamentPlayed(ornament, main, main.duration, keySignature);
  }
  note.audioData.playedNotes = grace.concat(playedNotes);
}

/**
 * Set the note duration to account for ties.  Tied notes have greater duration,
 * notes tied to don't sound.
 * @param score
 * @param roadMap
 */
export const PopulateAudioData = (score: SmoScore, roadMap: ScoreRoadMapBuilder) => {
  setDynamics(score);
  const q = roadMap.jumpQueue;
  const trackVoices: Record<string, number> = {};
  // Keep track of the first note in a tie, and the key it is in
  const tiedNotes: Record<number, { note: SmoNote, key: string } | undefined> = {};
  // The tie is complete: work out its grace notes and ornament
  const endTie = (track: number) => {
    const tied = tiedNotes[track];
    if (tied) {
      realizeNote(tied.note, tied.key, true);
      tiedNotes[track] = undefined;
    }
  }
  for (let i = 0; i < q.length; ++i) {
    const segment = q[i];
    for (let k = 0; k < score.staves.length; ++k) {
      const staff = score.staves[k];
      const maxVoices = staff.maxVoiceCount;
      for (let v = 0; v < maxVoices; ++v) {
        const trackKey = `${k}-${v}`;
        if (!trackVoices[trackKey]) {
          const trackCount = Object.keys(trackVoices).length + 1;
          trackVoices[trackKey] = trackCount;
        }
        const currentTrack = trackVoices[trackKey];
        for (let j = segment.startMeasure; j <= segment.endMeasure; ++j) {
          const mm = staff.measures[j];
          if (mm.voices.length > v) {
            const voice = mm.voices[v];
            for (let n = 0; n < voice.notes.length; ++n) {
              let selection = SmoSelection.noteSelection(score,
                  staff.staffId, mm.measureNumber.measureIndex, v, n
                  );
              if (selection && selection.note) {
                const note = selection.note;
                const tieLen = staff.getTiesStartingAt(selection.selector);
                const tied = tiedNotes[currentTrack];
                // Is this note tied to a previous note?
                if (tied) {
                  tied.note.audioData.playedNotes.forEach((pn) => {
                    pn.duration += note.tickCount;
                    pn.durationPct = 1.0;
                  });
                  note.audioData.playedNotes = [];
                  // If the note is tied from a prevous note, is it also tied to the next note?
                  if (tieLen.length < 1) {
                    endTie(currentTrack);
                  }
                } else if (tieLen.length) {
                  tiedNotes[currentTrack] = { note, key: mm.keySignature };
                  note.audioData.playedNotes = [{
                    pitches: JSON.parse(JSON.stringify(note.pitches)),
                    duration: note.tickCount,
                    durationPct: 1.0
                  }];
                } else {
                  note.audioData.playedNotes = [{
                    pitches: JSON.parse(JSON.stringify(note.pitches)),
                    duration: note.tickCount,
                    durationPct: 1.0
                  }];
                  const articulations: SmoArticulation[] = note.getArticulations();
                  const staccato =
                    articulations.findIndex((xx) => xx.articulation === SmoArticulation.articulations.staccato) >= 0;
                  const tenuto =
                    articulations.findIndex((xx) => xx.articulation === SmoArticulation.articulations.tenuto) >= 0;
                  const marcato =
                    articulations.findIndex((xx) => xx.articulation === SmoArticulation.articulations.marcato) >= 0;
                  // adjust duration for the articulation; a note with one of these plays no ornament
                  if (staccato && tenuto) {
                    note.audioData.playedNotes[0].durationPct = 0.85;
                  } else if (staccato) {
                    note.audioData.playedNotes[0].durationPct = 0.6;
                  }else if (tenuto) {
                    note.audioData.playedNotes[0].durationPct = 0.95;
                  } else if (marcato) {
                    note.audioData.playedNotes[0].durationPct = 0.45;
                  }
                  realizeNote(note, mm.keySignature, !(staccato || tenuto || marcato));
                }
              }
            }
          } else {
            endTie(currentTrack);
          }
        }
      }
    }
  };
  // a tie to nothing, at the end of the music
  Object.keys(tiedNotes).forEach((track) => endTie(parseInt(track, 10)));
}
