/**
 * Builds a score in code that uses every feature Smoosic saves, for the schema suites.
 * See specs/046-schema-sync.
 */
import { SmoScore } from '../src/smo/data/score';
import { Pitch } from '../src/smo/data/common';
import { SmoNote } from '../src/smo/data/note';
import { SmoMeasureFormat, SmoBarline, SmoRepeatSymbol, SmoVolta, SmoMeasureText, SmoRehearsalMark,
  SmoTempo, SmoTimeSignature } from '../src/smo/data/measureModifiers';
import { SmoGraceNote, SmoMicrotone, SmoArpeggio, SmoLyric, SmoDynamicText, SmoArticulation, SmoOrnament,
  SmoClefChange, SmoTabNote, SmoBend, SmoFingering } from '../src/smo/data/noteModifiers';
import { SmoInstrument, SmoPedalMarking, SmoTabStave, SmoTabTie, SmoSlur } from '../src/smo/data/staffModifiers';
import { SmoSystemGroup, SmoPageLayout } from '../src/smo/data/scoreModifiers';
import { SmoTextGroup, SmoScoreText } from '../src/smo/data/scoreText';
import { SmoOperation } from '../src/smo/xform/operations';
import { SmoSelection } from '../src/smo/xform/selections';

/**
 * @returns a new score with every saveable feature: nested tuplets, grace notes, microtones, arpeggios,
 * lyrics, chords, annotations, dynamics, clef changes, tablature, pedal markings, beam groups, endings,
 * rehearsal marks, text brackets, hairpins, slurs, ties, parts with their own layouts and measure formats,
 * system groups, several page layouts and more
 */
export const buildFeatureScore = (): SmoScore => {
  const score = SmoScore.getDefaultScore(SmoScore.defaults, null);
  while (score.staves[0].measures.length < 8) {
    score.addMeasure(score.staves[0].measures.length);
  }
  // A two-staff piano part below the first staff: part information, stavesAfter/stavesBefore
  SmoOperation.addPart(score, {
    location: 2, instrument: new SmoInstrument(SmoInstrument.defaults), twoStaves: true,
    name: 'Piano', instrumentLabel: 'Piano', abbreviation: 'Pno.'
  });
  // Real notes with pitches everywhere, so ties, slurs and chords have something to attach to
  score.staves.forEach((staff) => staff.measures.forEach((measure) => measure.voices[0].notes.forEach((note, ix) => {
    note.noteType = 'n';
    note.pitches = [{ letter: 'c', accidental: 'n', octave: 5 }];
    if (ix % 2) {
      note.pitches.push({ letter: 'e', accidental: 'b', octave: 5, cautionary: true });
    }
  })));
  const sel = (staff: number, measure: number, tick: number, voice: number = 0): SmoSelection =>
    SmoSelection.noteSelection(score, staff, measure, voice, tick)!;
  const measureSel = (staff: number, measure: number): SmoSelection => SmoSelection.measureSelection(score, staff, measure)!;
  const noteAt = (staff: number, measure: number, tick: number, voice: number = 0): SmoNote =>
    score.staves[staff].measures[measure].voices[voice].notes[tick];

  // --- tuplets, including a tuplet inside a tuplet
  SmoOperation.makeTuplet(sel(0, 0, 0), { numNotes: 3, notesOccupied: 2, bracketed: true, ratioed: false });
  SmoOperation.makeTuplet(sel(0, 0, 0), { numNotes: 3, notesOccupied: 2, bracketed: false, ratioed: true });
  // --- grace notes, microtones, arpeggio, articulations, ornaments, note heads, stems, beams, cue and hidden notes
  SmoOperation.addGraceNote(sel(0, 1, 0), new SmoGraceNote({
    flagState: SmoGraceNote.flagStates.up, slash: true, pitches: [{ letter: 'd', accidental: '#', octave: 5 }],
    ticks: { numerator: 2048, denominator: 1, remainder: 0 }
  }), 0);
  // editable grace notes (specs/048-grace-note-editing): a grace chord, dotted grace notes and a beam break
  const graceSpecs: { pitches: Pitch[], ticks: number }[] = [
    { pitches: [{ letter: 'e', accidental: 'n', octave: 5 }, { letter: 'g', accidental: 'n', octave: 5 }], ticks: 1024 },
    { pitches: [{ letter: 'f', accidental: 'n', octave: 5 }], ticks: 1536 },
    { pitches: [{ letter: 'a', accidental: 'n', octave: 5 }], ticks: 1024 },
    { pitches: [{ letter: 'b', accidental: 'n', octave: 5 }], ticks: 3072 }
  ];
  graceSpecs.forEach((gg, ix) => {
    SmoOperation.addGraceNote(sel(0, 1, 2), new SmoGraceNote({
      pitches: gg.pitches, ticks: { numerator: gg.ticks, denominator: 1, remainder: 0 }
    }), ix);
  });
  noteAt(0, 1, 2).graceNotes[1].beamState = SmoGraceNote.beamStates.end;
  noteAt(0, 1, 2).graceNotes[0].beamState = SmoGraceNote.beamStates.secondary;
  // slurs on grace notes: over the grace notes, from a grace note to its note, and from a note to a grace note
  SmoOperation.addStaffModifier(sel(0, 1, 2), SmoOperation.createGraceSlur(score, sel(0, 1, 2), 0, 3));
  SmoOperation.addStaffModifier(sel(0, 1, 2), SmoOperation.createGraceSlur(score, sel(0, 1, 2), 2, -1));
  const toGrace = SmoOperation.createSlur(score, sel(0, 1, 1), sel(0, 1, 2));
  toGrace.endSelector.pitches = [0];
  SmoOperation.addStaffModifier(sel(0, 1, 1), toGrace);
  noteAt(0, 1, 1).tones.push(new SmoMicrotone({ ctor: 'SmoMicrotone', tone: 'sharp25', pitch: 0 }));
  noteAt(0, 1, 1).setArpeggio(new SmoArpeggio({ type: 'roll_up' }));
  noteAt(0, 1, 2).setArticulation(new SmoArticulation({ articulation: 'staccato', position: 'below' }), true);
  noteAt(0, 1, 2).ornaments.push(new SmoOrnament({ ornament: 'tr', position: 'above', offset: 'after' }));
  // a turn with accidentals above and below (specs/049-ornaments-fingering)
  noteAt(0, 1, 3).ornaments.push(new SmoOrnament({ ornament: 'turn', accidentalAbove: 'b', accidentalBelow: '##' }));
  noteAt(0, 1, 3).noteHead = 'X2';
  noteAt(0, 2, 0).flagState = SmoNote.flagStates.down;
  noteAt(0, 2, 1).beamState = SmoNote.beamStates.end;
  noteAt(0, 2, 2).isCue = true;
  noteAt(0, 2, 3).makeRest();
  noteAt(0, 2, 3).makeHidden(true);
  // --- a clef change in the middle of a measure
  noteAt(1, 3, 2).clefNote = new SmoClefChange({ clef: 'alto' });
  score.staves[1].measures[3].updateClefChangeNotes();
  // --- lyrics (two verses), chord symbols, annotations, dynamics
  const lyric = (text: string, verse: number, parser: number) => {
    const params = SmoLyric.defaults;
    params.text = text;
    params.verse = verse;
    params.parser = parser;
    params.translateX = 3.7;
    params.translateY = -1.2;
    return new SmoLyric(params);
  }
  noteAt(0, 3, 0).addLyric(lyric('Hel-', 0, SmoLyric.parsers.lyric));
  noteAt(0, 3, 0).addLyric(lyric('Good-', 1, SmoLyric.parsers.lyric));
  noteAt(0, 3, 1).addLyric(lyric('C7', 0, SmoLyric.parsers.chord));
  const annotation = lyric('dolce', 0, SmoLyric.parsers.annotation);
  annotation.verticalJustify = SmoLyric.annotationVerticalJustify.BOTTOM;
  noteAt(0, 3, 2).addAnnotation(annotation);
  const dynamic = SmoDynamicText.defaults;
  dynamic.text = SmoDynamicText.dynamics.FF;
  dynamic.xOffset = 2.4;
  dynamic.fontSize = 32.5;
  SmoOperation.addDynamic(sel(0, 3, 3), new SmoDynamicText(dynamic));
  // --- a second voice
  SmoOperation.populateVoice(measureSel(1, 4), 1);
  // --- beam groups
  SmoOperation.setBeamGroups(score, [sel(0, 4, 0)], [3, 1]);
  // --- staff modifiers: slur, tie, hairpins, text bracket, pedal marking
  const slur = SmoOperation.createSlur(score, sel(0, 4, 0), sel(0, 4, 2));
  slur.orientation = SmoSlur.orientations.UP;
  slur.cp1y = 22.6;
  SmoOperation.addStaffModifier(sel(0, 4, 0), slur);
  SmoOperation.addStaffModifier(sel(0, 4, 3), SmoOperation.createTie(sel(0, 4, 3), sel(0, 5, 0)));
  SmoOperation.addStaffModifier(sel(0, 5, 1), SmoOperation.createCrescendo(sel(0, 5, 1), sel(0, 5, 3)));
  SmoOperation.addStaffModifier(sel(0, 6, 0), SmoOperation.createDecrescendo(sel(0, 6, 0), sel(0, 6, 1)));
  const bracket = SmoOperation.createTextBracket(sel(0, 6, 2), sel(0, 7, 1), '8va');
  bracket.position = 1;
  SmoOperation.addStaffModifier(sel(0, 6, 2), bracket);
  const pedal = SmoPedalMarking.defaults;
  pedal.startSelector = JSON.parse(JSON.stringify(sel(2, 1, 0).selector));
  pedal.endSelector = JSON.parse(JSON.stringify(sel(2, 2, 3).selector));
  pedal.releaseMark = false;
  pedal.depressText = 'Ped.';
  pedal.releases = [JSON.parse(JSON.stringify(sel(2, 2, 0).selector))];
  SmoOperation.addStaffModifier(sel(2, 1, 0), new SmoPedalMarking(pedal));
  // --- guitar tablature: a tab staff, a tab note and a tab tie
  const tabStave = SmoTabStave.defaults;
  tabStave.startSelector = JSON.parse(JSON.stringify(measureSel(0, 0).selector));
  tabStave.endSelector = JSON.parse(JSON.stringify(measureSel(0, 7).selector));
  tabStave.showStems = false;
  SmoOperation.setTabStave(score, new SmoTabStave(tabStave));
  SmoOperation.updateTabNote([sel(0, 5, 2)], new SmoTabNote({
    positions: [{ string: 2, fret: 3 }], noteId: noteAt(0, 5, 2).attrs.id, isAssigned: true,
    flagState: SmoTabNote.flagStates.Up, noteHead: SmoTabNote.noteHeads.x, flagThrough: false
  }));
  const tabTie = SmoTabTie.defaults;
  tabTie.startSelector = JSON.parse(JSON.stringify(sel(0, 5, 2).selector));
  tabTie.endSelector = JSON.parse(JSON.stringify(sel(0, 5, 3).selector));
  tabTie.hammerType = SmoTabTie.hammerType.Hammeron;
  SmoOperation.addStaffModifier(sel(0, 5, 2), new SmoTabTie(tabTie));
  // every other kind of tab tie (pull-off, slides, tap), a tie per adjacent pair (specs/047-guitar-tab)
  SmoOperation.addTabTies(score, [sel(0, 1, 0), sel(0, 1, 1)], 'pullOff');
  SmoOperation.addTabTies(score, [sel(0, 1, 2), sel(0, 1, 3)], 'slideUp');
  SmoOperation.addTabTies(score, [sel(0, 2, 0), sel(0, 2, 1)], 'slideDown');
  SmoOperation.addTabTies(score, [sel(0, 5, 0), sel(0, 5, 1)], 'tap');
  // fret text in place of a fret number, a bend, and vibrato on a staff with and without a tab stave
  SmoOperation.setFretText([sel(0, 3, 1)], [{ pitchIndex: 1, text: 'x' }]);
  // finger and string numbers on the pitches of a chord (specs/049-ornaments-fingering)
  SmoOperation.setFingering([sel(0, 3, 1)], [
    { pitchIndex: 0, finger: '1', stringNumber: 5, stringPosition: SmoFingering.positions.below },
    { pitchIndex: 1, finger: 'T', fingerPosition: SmoFingering.positions.left }]);
  SmoOperation.setBend([sel(0, 3, 2)], [{ type: SmoBend.bendTypes.UP, text: 'Full' }, { type: SmoBend.bendTypes.DOWN, text: '' }]);
  const harshVibrato = SmoOperation.createVibrato(sel(0, 3, 2), sel(0, 3, 3));
  harshVibrato.harsh = true;
  SmoOperation.addStaffModifier(sel(0, 3, 2), harshVibrato);
  SmoOperation.addStaffModifier(sel(1, 2, 0), SmoOperation.createVibrato(sel(1, 2, 0), sel(1, 2, 0)));
  // the music stave above the tab stave hidden, for printing
  score.staves[0].tabStaves[0].hideMusicStave = true;
  // --- measure modifiers: barlines, repeat symbols, an ending, measure text, rehearsal marks, tempo
  SmoOperation.setMeasureBarline(score, measureSel(0, 3), new SmoBarline({
    position: SmoBarline.positions.end, barline: SmoBarline.barlines.endRepeat }));
  SmoOperation.setMeasureBarline(score, measureSel(0, 1), new SmoBarline({
    position: SmoBarline.positions.start, barline: SmoBarline.barlines.startRepeat }));
  const toCoda = SmoRepeatSymbol.defaults;
  toCoda.symbol = SmoRepeatSymbol.symbols.ToCoda;
  toCoda.xOffset = -12.5;
  SmoOperation.setRepeatSymbol(score, measureSel(0, 5), new SmoRepeatSymbol(toCoda));
  const ending = SmoVolta.defaults;
  ending.startBar = 4;
  ending.endBar = 5;
  ending.number = 2;
  SmoOperation.addEnding(score, new SmoVolta(ending));
  const measureText = JSON.parse(JSON.stringify(SmoMeasureText.defaults));
  measureText.text = 'a tempo';
  measureText.position = SmoMeasureText.positions.below;
  SmoOperation.addMeasureText(score, measureSel(0, 6), new SmoMeasureText(measureText));
  SmoOperation.addRehearsalMark(score, measureSel(0, 2), new SmoRehearsalMark(SmoRehearsalMark.defaults));
  const measureNumberMark = SmoRehearsalMark.defaults;
  measureNumberMark.cardinality = SmoRehearsalMark.cardinalities.measureNumber;
  SmoOperation.addRehearsalMark(score, measureSel(0, 6), new SmoRehearsalMark(measureNumberMark));
  const tempo = SmoTempo.defaults;
  tempo.tempoMode = SmoTempo.tempoModes.textMode;
  tempo.tempoText = SmoTempo.tempoTexts.andante;
  tempo.display = true;
  SmoOperation.addTempo(score, measureSel(0, 2), new SmoTempo(tempo));
  // --- key, time and instrument changes, a measure repeat, renumbered measures
  SmoOperation.addKeySignature(score, measureSel(0, 4), 'g');
  const threeFour = SmoTimeSignature.defaults;
  threeFour.times = [{ actualBeats: 3, beatDuration: 4 }];
  SmoOperation.setTimeSignature(score, score.staves.map((_, ix) => measureSel(ix, 7)), new SmoTimeSignature(threeFour));
  const trumpet = SmoInstrument.defaults;
  trumpet.instrument = 'trumpet';
  trumpet.instrumentName = 'Trumpet';
  trumpet.family = 'brass';
  trumpet.keyOffset = 2;
  // a transposed part key in C#/Db or F#/Gb takes the other name
  trumpet.enharmonicKey = true;
  SmoOperation.changeInstrument(new SmoInstrument(trumpet), score, [measureSel(0, 6), measureSel(0, 7)]);
  score.staves[2].measures[7].repeatSymbol = true;
  score.staves[2].measures[7].repeatCount = 1;
  score.renumberingMap[5] = 10;
  // --- measure formats: the score's, and a part's
  const format = SmoMeasureFormat.defaults;
  format.customStretch = 12.6;
  format.padLeft = 10;
  format.autoJustify = false;
  format.systemBreak = true;
  SmoOperation.setMeasureFormat(score, measureSel(0, 4), new SmoMeasureFormat(format));
  const partFormat = SmoMeasureFormat.defaults;
  partFormat.pageBreak = true;
  partFormat.measureIndex = 2;
  score.staves[1].partInfo.measureFormatting[2] = new SmoMeasureFormat(partFormat);
  // --- page layouts: the score's (two pages) and the part's
  score.layoutManager!.globalLayout.pageWidth = 794;
  score.layoutManager!.globalLayout.pageHeight = 1122;
  score.layoutManager!.globalLayout.maxMeasureSystem = 4;
  const secondPage = SmoPageLayout.defaults;
  secondPage.topMargin = 56.7;
  score.layoutManager!.pageLayouts.push(new SmoPageLayout(secondPage));
  score.staves[1].partInfo.layoutManager.globalLayout.svgScale = 0.6;
  score.staves[1].partInfo.layoutManager.pageLayouts.push(new SmoPageLayout(secondPage));
  score.staves[1].partInfo.expandMultimeasureRests = true;
  score.staves[1].partInfo.cueInScore = true;
  score.staves[1].partInfo.midiInstrument = { channel: 2, program: 1, volume: 80, pan: -12 };
  score.staves[1].partInfo.midiDevice = 'Piano';
  // --- system groups
  const group = new SmoSystemGroup(SmoSystemGroup.defaults);
  group.leftConnector = SmoSystemGroup.connectorTypes.brace;
  SmoOperation.addConnectorDown(score, [measureSel(1, 0)], group);
  // --- score text and part text
  const title = SmoTextGroup.defaults;
  const titleText = SmoScoreText.defaults;
  titleText.text = 'All the features';
  titleText.x = 300.4;
  titleText.fontInfo.size = 20.5;
  title.textBlocks = [{ text: new SmoScoreText(titleText), position: SmoTextGroup.relativePositions.RIGHT, activeText: false }];
  title.purpose = SmoTextGroup.purposes.TITLE;
  title.justification = SmoTextGroup.justifications.CENTER;
  title.pagination = SmoTextGroup.paginations.EVEN;
  SmoOperation.addTextGroup(score, new SmoTextGroup(title));
  score.staves[1].partInfo.preserveTextGroups = true;
  score.staves[1].partInfo.addTextGroup(new SmoTextGroup(title));
  // --- preferences, audio and fonts
  score.preferences.autosaveInterval = 15;
  score.preferences.showPartNames = true;
  score.audioSettings.playerType = 'synthesizer';
  score.audioSettings.waveform = 'square';
  score.fonts[3].size = 12.5;

  return score;
}
