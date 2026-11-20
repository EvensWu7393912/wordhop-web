/**
 * Background music is written as text, like the pixel art: change a note by changing a character.
 *
 * Melodies use numbered notation (简谱) in the track's key: 1–7 are scale degrees, `#` / `b` raise or lower
 * a semitone, `'` lifts an octave and `,` drops one, `-` holds the note before it and `0` is a rest.
 * Minor tunes follow the jianpu habit of writing in the relative major, with 6 as the home note.
 * Chords are scale degrees too: `1` major, `6m` minor, `4maj7`, `2m7`, `5/7` (bass on degree 7) …
 * Accompaniment lines are written against the chord of the moment: `1` root, `3` third, `5` fifth,
 * `7` seventh (the octave on a plain triad), `8` octave; `3+5` sounds both notes and `.` is a rest.
 * Drums: `k` kick, `s` snare, `h` hi-hat, `o` open hat, `t` wood tick, `b` bird chirp, `j` sleigh bell;
 * a capital letter is an accent.
 * Bars are split by `|` and each must fill the track's grid exactly, so a missing note is an error, not a drift.
 */

/** Timbres. Melodic voices place `1` in `octave`; accompaniment keeps chord roots in the octave above `low`. */
export const VOICES = Object.freeze({
  lead: { wave: 'pulse25', octave: 5, volume: 0.3, gate: 0.85, attack: 0.006, decay: 0.12, sustain: 0.62, release: 0.08, vibrato: 12, slide: 0, pan: 0 },
  counter: { wave: 'pulse50', octave: 4, volume: 0.14, gate: 0.85, attack: 0.006, decay: 0.12, sustain: 0.55, release: 0.08, vibrato: 0, slide: 0, pan: 0.25 },
  arp: { wave: 'pulse12', low: 'G3', volume: 0.3, gate: 0.6, attack: 0.003, decay: 0.08, sustain: 0.35, release: 0.05, vibrato: 0, slide: 0, pan: -0.25 },
  bass: { wave: 'triangle', low: 'E2', volume: 0.42, gate: 0.85, attack: 0.003, decay: 0.2, sustain: 1, release: 0.03, vibrato: 0, slide: 0, pan: 0 },
  drums: { volume: 1, pan: 0.1 },
});

/* ---------- Title: the main theme, a tresillo hop over an oom-pah bass ---------- */

const TITLE_A = {
  chords: '1 | 6m | 4 | 5 | 1 | 6m | 2m 5 | 1',
  lead: `
    1 - - 3 - - 5 - 1' - - - 7 - 1' - | 6 - - 5 - - 3 - 1 - 2 - 1 - - - |
    4 - - 6 - - 1' - 2' - - - 1' - 6 - | 5 - - - - - - - 0 - 3 - 2 - 7, - |
    1 - - 3 - - 5 - 1' - - - 7 - 1' - | 2' - - 1' - - 6 - 5 - 6 - 1' - - - |
    4 - - 2 - - 4 - 3 - - - 2 - - - | 1 - - - - - - - 0 - - - 0 - - -`,
};

export const TRACKS = Object.freeze({
  title: {
    label: '出发吧', scene: '标题',
    key: 'F', bpm: 104, beat: 4, bar: 4, level: 2,
    voices: { lead: { octave: 4 }, arp: { low: 'D3' }, bass: { volume: 0.34 } },
    bass: '1 . . 1 5 . 8 .',
    arp: '. . 3+5 . . . 3+5 . . . 3+5 . . . 3+5 .',
    drums: 'k . h . s . h . k . h . s . h h',
    intro: 'I', form: 'A B',
    parts: {
      I: {
        chords: '1 | 5',
        lead: '0 0 0 0 0 0 0 0 | 0 0 0 0 0 5, 6, 7,',
        drums: '. . . . h . . . . . . . h . . . | . . . . h . . . s . s . s s s s',
      },
      A: TITLE_A,
      B: {
        chords: '4 | 5 | 3m | 6m | 2m | 5 | 3m 6m | 2m 5',
        harmony: true,
        lead: `
          6 - - - - - 5 - 4 - - - 5 - - - | 5 - - - - - 4 - 3 - - - 2 - - - |
          3 - - - - - 2 - 3 - - - 5 - - - | 6 - - - - - 5 - 6 - - - 1' - - - |
          2' - - - - - 1' - 6 - - - 4 - - - | 5 - - - - - 6 - 7 - - - 2' - - - |
          3' - - - 2' - 1' - 6 - - - 5 - - - | 4 - - - 2 - - - 7, - - - 5, - - -`,
      },
    },
  },

  /* ---------- Town morning: bright and bouncy, a staccato lead over a walking bounce ---------- */
  town: {
    label: '小镇清晨', scene: '小镇清晨',
    key: 'C', bpm: 126, beat: 4, bar: 4, level: 2,
    voices: { lead: { octave: 5, gate: 0.55 }, bass: { volume: 0.39 }, drums: { volume: 1.35 } },
    bass: '1 . 5 . 8 . 5 .',
    arp: '. 3+5 . 3+5 . 3+5 . 3+5',
    drums: 'k . h . s . h h k . h k s . h .',
    intro: 'I', form: 'A B',
    parts: {
      I: { chords: '5', bass: '1 . 1 . 1 . 1 1', arp: null, drums: 'k . . . s . . . k . s . s s S S' },
      A: {
        chords: '1 | 6m | 2m | 5 | 1 | 6m | 2m 5 | 1',
        lead: `
          5, 1 3 5 1' - 5 - | 6 - 1' 6 5 - 3 - | 4 - 6 4 2 - 1 - | 2 - - - 7, - 5, - |
          5, 1 3 5 1' - 5 - | 6 - 1' 6 5 - 3 - | 4 - 6 - 7 - 2' - | 1' - - - 0 0 0 0`,
      },
      B: {
        chords: '4 | 4m | 1 | 6m | 2m | 5/7 | 1 | 5',
        harmony: true,
        lead: `
          6 - - 5 6 - 1' - | b6 - - 5 b6 - 1' - | 5 - - - 3 - 1 - | 2 - 3 - 1 - 6, - |
          4 - 6 - 1' - 2' - | 2' - 7 - 5 - 4 - | 3 - 5 - 1' - - - | 2' - 7 - 5 - 0 0`,
      },
    },
  },

  /* ---------- Forest path: a lilting 12/8 walk, an ocarina-like triangle lead, birds in the second half ---------- */
  forest: {
    label: '林间小路', scene: '林间小路',
    key: 'G', bpm: 96, beat: 3, bar: 4, level: -2.5,
    voices: {
      lead: { wave: 'triangle', octave: 4, volume: 0.5, gate: 0.9, vibrato: 18 },
      counter: { volume: 0.24 },
      arp: { wave: 'pulse25', low: 'D3', volume: 0.35 },
      bass: { volume: 0.56 },
      drums: { volume: 1.35 },
    },
    bass: '1 - 5 -',
    arp: '1 5 8 5 3 5 1 5 8 5 3 5',
    drums: 'k . h t . h k . h t . h',
    intro: 'I', form: 'A B',
    parts: {
      I: { chords: '1', drums: '. . . t . . . . . t . .' },
      A: {
        chords: '1 | b7 | 6m | 5 | 1 | b7 | 4 5 | 1',
        lead: `
          5 - 6 5 - 3 1 - 2 3 - - | 4 - 5 4 - 2 b7, - 1 2 - - | 3 - 4 3 - 1 6, - 7, 1 - - | 2 - - 3 - 2 7, - - 5, - - |
          5 - 6 5 - 3 1' - 7 1' - - | 4 - 5 4 - 2 b7 - 6 b7 - - | 6 - 5 4 - 1 2 - 3 2 - - | 1 - - - - - - - - 0 0 0`,
      },
      B: {
        chords: '6m | 4 | 1 | 5 | 6m | 4 | 2m | 5',
        harmony: true,
        drums: 'k . h t . h k . h t . h | k . h t . h k . b t . h',
        lead: `
          3 - - - - - 5 - - 3 - - | 4 - - - - - 6 - - 5 - - | 3 - - 2 - - 1 - - 2 - - | 2 - - - - - - - - 0 0 0 |
          3 - - - - - 5 - - 6 - - | 1' - - - - - 6 - - 5 - - | 6 - - - - - 4 - - 2 - - | 2 - - - - - 7, - - 5, - -`,
      },
    },
  },

  /* ---------- Snowy night: A minor, a music box sparkling over soft sleigh bells, with echo ---------- */
  snow: {
    label: '雪夜山道', scene: '雪夜山道',
    key: 'C', bpm: 80, beat: 4, bar: 4, level: -0.5,
    voices: {
      lead: { wave: 'pulse50', octave: 4, volume: 0.22, gate: 0.95, release: 0.16, vibrato: 15 },
      counter: { volume: 0.18 },
      arp: { low: 'C4', volume: 0.28, gate: 0.5, sustain: 0.2, release: 0.12 },
      bass: { volume: 0.5 },
      drums: { volume: 0.85 },
    },
    echo: { beats: 0.75, feedback: 0.35, mix: 0.3, voices: ['lead', 'arp'] },
    bass: '1 - 5 -',
    arp: `1 5 8 3' 5' 3' 8 5 1 5 8 3' 5' 3' 8 5`,
    drums: '. . . . j . . . . . . . j . . .',
    intro: 'I', form: 'A B',
    parts: {
      I: { chords: '6m', drums: null },
      A: {
        chords: '6m | 4 | 1 | 5 | 6m | 4 | 2m | 3',
        lead: `
          3' - - 2' 1' - - 7 | 1' - - 7 6 - - 5 | 3' - - 2' 1' - 5 - | 2' - - - 7 - - - |
          3' - - 2' 1' - - 7 | 1' - - 7 6 - - 5 | 4 - - 5 6 - 1' - | 7 - - - #5 - - -`,
      },
      B: {
        chords: '4 | 5 | 3m | 6m | 2m | 5 | 1 | 3',
        harmony: true,
        drums: 'k . . . j . . . k . . . j . j .',
        lead: `
          1' - - - 6 - 5 - | 2' - - - 7 - 5 - | 3' - - - 2' - 7 - | 1' - - 7 6 - - - |
          4' - - - 2' - 1' - | 2' - - 3' 2' - 7 - | 1' - - - 5 - 3 - | #5 - - - 7 - - -`,
      },
    },
  },

  /* ---------- Dusk wheat field: a lazy 12/8 sway on major-seventh chords, the lead sliding between notes ---------- */
  dusk: {
    label: '黄昏麦田', scene: '黄昏麦田',
    key: 'D', bpm: 76, beat: 3, bar: 4, level: -1,
    voices: {
      lead: { wave: 'pulse50', octave: 4, volume: 0.24, gate: 0.95, release: 0.12, slide: 0.06 },
      counter: { wave: 'pulse25', volume: 0.27 },
      arp: { wave: 'pulse25', low: 'A2', volume: 0.3 },
    },
    echo: { beats: 0.5, feedback: 0.2, mix: 0.18, voices: ['lead'] },
    bass: '1 - 5 -',
    // The seventh sounds once per bar, early, where it never rubs against the melody.
    arp: `1 5 7 3' 8 5 1 5 8 3' 8 5`,
    drums: 'k . h s . h k . h s . h',
    intro: 'I', form: 'A B',
    parts: {
      I: { chords: '1maj7', drums: '. . h . . h . . h . . h' },
      A: {
        chords: '1maj7 | 3m7 | 4maj7 | 4m | 1maj7 | 6m7 | 2m7 5 | 1',
        lead: `
          3' - - - - 2' 1' - - 5 - - | 7 - - - - 6 5 - - 3 - - | 6 - - - - 5 4 - - 3 - - | 4 - - - - - b6 - - 1' - - |
          3' - - - - 2' 1' - - 5 - - | 1' - - - - 7 6 - - 3 - - | 5 - - 4 - - 3 - - 2 - - | 1 - - - - - - - - 0 0 0`,
      },
      B: {
        chords: '4maj7 | 5 | 3m7 | 6m7 | 4maj7 | 5 | 1 | 1',
        harmony: true,
        lead: `
          6 - - - - - 1' - - 3' - - | 2' - - - - 3' 2' - - 7 - - | 7 - - - - - 5 - - 3 - - | 6 - - - - 5 6 - - 1' - - |
          2' - - - - 1' 6 - - 4 - - | 3' - - - - 2' 7 - - 5 - - | 1' - - - - - 3' - - 5' - - | 5' - - - - - - - - 0 0 0`,
      },
    },
  },

  /* ---------- The gatekeeper: D minor at a gallop; the owl's two-note hoot runs over every chord ---------- */
  boss: {
    label: '猫头鹰博士', scene: '守门人',
    key: 'F', bpm: 144, beat: 4, bar: 4, level: 2,
    voices: { lead: { octave: 4, volume: 0.26, gate: 0.8, vibrato: 8 }, arp: { low: 'A3', volume: 0.2 }, bass: { volume: 0.35 } },
    bass: '1 8 1 8 1 8 1 8',
    arp: '1 5 8 5 1 5 8 5 1 5 8 5 1 5 8 5',
    drums: 'k . h . s . h k . k h . s . h h',
    intro: 'I', form: 'A B',
    parts: {
      I: { chords: '3', bass: '1 1 1 1 1 1 1 1', arp: null, drums: 'k . . . k . . . k . k . s s S S' },
      A: {
        chords: '6m | 6m | 4 | 3 | 6m | 6m | 2m | 3',
        lead: `
          1' - - 6 - - 1' - 6 - - - 0 - 5 6 | 1' - 2' - 3' - 2' - 1' - 7 - 6 - #5 - |
          6 - - 4 - - 6 - 4 - - - 0 - 2 3 | #5 - - 3 - - #5 - 7 - - - 3' - - - |
          1' - - 6 - - 1' - 6 - - - 0 - 5 6 | 1' - 2' - 3' - 4' - 3' - 2' - 1' - 7 - |
          4' - - 2' - - 4' - 2' - - - 0 - 3' 2' | #5 - 3 - #5 - 7 - 3' - - - - - - -`,
      },
      B: {
        chords: '4 | 5 | 3m | 6m | 4 | 5 | 3 | 3',
        drums: 'k . h . s . h . k . h . s . h .',
        fill: 'k . s s k . s s S s S s S S S S',
        lead: `
          4 4 6 4 1' 4 6 4 | 5 5 7 5 2' 5 7 5 | 3 3 5 3 3' 3 5 3 | 6 6 1' 6 3' 1' 6 1' |
          4' - 2' - 1' - 6 - | 2' - 7 - 5 - 7 - | #5 - 7 - 3' - #5' - | 3' - - - 0 0 0 0`,
      },
    },
  },

  /* ---------- Settlement: the title theme again, slower and softer, then a quiet walk home ---------- */
  results: {
    label: '旅途小结', scene: '结算',
    key: 'F', bpm: 88, beat: 4, bar: 4, level: -0.5,
    voices: {
      lead: { wave: 'pulse50', octave: 4, volume: 0.22, gate: 0.95, release: 0.14, vibrato: 14 },
      counter: { wave: 'pulse25', volume: 0.25 },
      arp: { low: 'E3' },
      drums: { volume: 1.1 },
    },
    echo: { beats: 0.75, feedback: 0.25, mix: 0.15, voices: ['lead'] },
    bass: '1 - - - 5 - - -',
    arp: `1 5 8 5 3' 5 8 5`,
    drums: '. . h . . . h . . . h . . . h .',
    intro: 'I', form: 'A B',
    parts: {
      I: { chords: '5', lead: '0 0 0 0 0 5, 6, 7,', drums: null },
      A: TITLE_A,
      B: {
        chords: '4 | 1/3 | 2m | 5 | 4 | 1/3 | 2m 5 | 1',
        harmony: true,
        lead: `
          1' - - - - - - - 6 - - - 4 - - - | 5 - - - - - - - 3 - - - 1 - - - |
          2 - - - 4 - - - 6 - - - 5 - - - | 5 - - - - - - - 0 - - - 0 - - - |
          1' - - - - - - - 2' - - - 1' - - - | 6 - - - - - - - 5 - - - 3 - - - |
          4 - - - 2 - - - 3 - - - 2 - - - | 1 - - - - - - - 0 - - - 0 - - -`,
      },
    },
  },
});

/* ---------- Compiler: text → timed note events ---------- */

const LETTERS = Object.freeze({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 });
const SCALE = [0, 2, 4, 5, 7, 9, 11];
const CHORDS = Object.freeze({
  '': [0, 4, 7], m: [0, 3, 7], dim: [0, 3, 6], aug: [0, 4, 8], sus2: [0, 2, 7], sus4: [0, 5, 7],
  6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], add9: [0, 4, 7, 14],
});
const NOTE = /^([#b]?)([1-7])([',]*)$/;
const CHORD = /^([#b]?)([1-7])(maj7|m7|m6|m|7|6|sus2|sus4|dim|aug|add9)?(?:\/([#b]?)([1-7]))?$/;
const TONE = /^([1-9])([',]*)$/;
const HITS = new Set(['k', 's', 'h', 'o', 't', 'b', 'j']);
const REST = new Set(['0', '.']);

const shift = (accidental) => (accidental === '#' ? 1 : accidental === 'b' ? -1 : 0);
const octaves = (marks) => [...marks].reduce((sum, mark) => sum + (mark === "'" ? 12 : -12), 0);
/** Semitones from the key's home note to a scale degree, folded into one octave. */
const degreeStep = (digit, accidental) => (SCALE[digit - 1] + shift(accidental) + 12) % 12;
const words = (text = '') => text.split(/\s+/).filter(Boolean);

/** 'E2' → 40; 'F' → 5, a pitch class, when there is no octave. */
export function pitchOf(name) {
  const match = /^([A-G])([#b]?)(-?\d)?$/.exec(name);
  if (!match) throw new Error(`Cannot read note name "${name}"`);
  const pc = (LETTERS[match[1]] + shift(match[2]) + 12) % 12;
  return match[3] === undefined ? pc : 12 * (Number(match[3]) + 1) + pc;
}

function barsOf(text) {
  return text.split('|').map(words).filter((bar) => bar.length);
}

/** Spreads a bar evenly over the grid; a bar that cannot be spread evenly is a typo. */
function steps(bar, barTicks, where) {
  if (barTicks % bar.length) throw new Error(`${where}: ${bar.length} steps do not fit a bar of ${barTicks} ticks`);
  const size = barTicks / bar.length;
  return bar.map((token, index) => ({ token, at: index * size, size }));
}

function readChords(text, barTicks, where) {
  const bars = barsOf(text);
  const chords = bars.flatMap((bar, b) => steps(bar, barTicks, `${where} bar ${b + 1}`).map(({ token, at, size }) => {
    const match = CHORD.exec(token);
    if (!match) throw new Error(`${where} bar ${b + 1}: cannot read chord "${token}"`);
    const [, accidental, digit, quality = '', bassAccidental, bassDigit] = match;
    const root = degreeStep(Number(digit), accidental);
    return {
      tick: b * barTicks + at, ticks: size, root, intervals: CHORDS[quality],
      bass: bassDigit ? degreeStep(Number(bassDigit), bassAccidental) : root,
    };
  }));
  return { chords, bars: bars.length };
}

export function chordAt(chords, tick) {
  let found = chords[0];
  for (const chord of chords) if (chord.tick <= tick) found = chord;
  return found;
}

/** Weight on the downbeat and a little on each beat, so steady lines still breathe. */
const accentAt = (tick, beat, barTicks) => (tick % barTicks === 0 ? 1 : tick % beat === 0 ? 0.88 : 0.76);

function readMelody(text, { bars, barTicks, beat, tonic, where }) {
  const lines = barsOf(text);
  if (lines.length !== bars) throw new Error(`${where}: ${lines.length} bars but the chords have ${bars}`);
  const notes = [];
  let held = null;
  lines.forEach((bar, b) => steps(bar, barTicks, `${where} bar ${b + 1}`).forEach(({ token, at, size }) => {
    const tick = b * barTicks + at;
    if (token === '-') {
      if (!held) throw new Error(`${where} bar ${b + 1}: "-" has nothing to hold`);
      if (held !== 'rest') held.ticks += size;
      return;
    }
    if (REST.has(token)) { held = 'rest'; return; }
    const match = NOTE.exec(token);
    if (!match) throw new Error(`${where} bar ${b + 1}: cannot read note "${token}"`);
    held = { tick, ticks: size, midi: tonic + SCALE[match[2] - 1] + shift(match[1]) + octaves(match[3]), velocity: accentAt(tick, beat, barTicks) };
    notes.push(held);
  }));
  return notes;
}

function chordTone(chord, digit) {
  const [, third, fifth, extra] = chord.intervals;
  const seventh = extra >= 9 && extra <= 11 ? extra : 12;
  return { 1: 0, 2: 2, 3: third, 4: 5, 5: fifth, 6: 9, 7: seventh, 8: 12, 9: 14 }[digit];
}

/** Bass and arpeggio patterns repeat bar by bar and follow whichever chord is playing. */
function readPattern(text, { bars, barTicks, beat, chords, keyPc, low, isBass, where }) {
  const lines = barsOf(text);
  const notes = [];
  let held = null;
  const place = (step) => low + (((keyPc + step - low) % 12) + 12) % 12;
  for (let b = 0; b < bars; b += 1) {
    const line = b % lines.length;
    steps(lines[line], barTicks, `${where} bar ${line + 1}`).forEach(({ token, at, size }) => {
      const tick = b * barTicks + at;
      if (token === '-') {
        if (held && held !== 'rest') held.forEach((note) => { note.ticks += size; });
        return;
      }
      if (REST.has(token)) { held = 'rest'; return; }
      const chord = chordAt(chords, tick);
      const tones = token.split('+');
      held = tones.map((tone) => {
        const match = TONE.exec(tone);
        if (!match) throw new Error(`${where} bar ${line + 1}: cannot read chord tone "${tone}"`);
        const digit = Number(match[1]);
        const midi = isBass && digit === 1 ? place(chord.bass) : place(chord.root) + chordTone(chord, digit);
        return { tick, ticks: size, midi: midi + octaves(match[2]), velocity: accentAt(tick, beat, barTicks) * (tones.length > 1 ? 0.7 : 1) };
      });
      notes.push(...held);
    });
  }
  return notes;
}

function readDrums(text, { bars, barTicks, fill, where }) {
  const lines = barsOf(text);
  const fillBar = fill ? barsOf(fill)[0] : null;
  const hits = [];
  for (let b = 0; b < bars; b += 1) {
    const bar = fillBar && b === bars - 1 ? fillBar : lines[b % lines.length];
    steps(bar, barTicks, `${where} bar ${(b % lines.length) + 1}`).forEach(({ token, at }) => {
      if (REST.has(token)) return;
      const hit = token.toLowerCase();
      if (!HITS.has(hit)) throw new Error(`${where}: unknown drum "${token}"`);
      hits.push({ tick: b * barTicks + at, hit, accent: token !== hit });
    });
  }
  return hits;
}

/** A second voice a third to a sixth under the melody, always on a note of the chord. */
function harmonize(lead, chords, keyPc) {
  return lead.flatMap((note) => {
    const chord = chordAt(chords, note.tick);
    const tones = chord.intervals.map((interval) => (keyPc + chord.root + interval) % 12);
    for (let midi = note.midi - 3; midi >= note.midi - 9; midi -= 1) {
      if (tones.includes(midi % 12)) return [{ ...note, midi, velocity: note.velocity * 0.9 }];
    }
    return [];
  });
}

/** Legato notes on a sliding voice remember where they come from, so the synth can glide into them. */
function linkSlides(notes) {
  notes.forEach((note, index) => {
    const before = notes[index - 1];
    if (before && before.tick + before.ticks === note.tick) note.from = before.midi;
  });
}

function resolvePart(def, partId, id) {
  const part = def.parts[partId];
  if (!part) throw new Error(`${id}: the form names a missing part "${partId}"`);
  return { bass: def.bass, arp: def.arp, drums: def.drums, ...part };
}

/**
 * Turns a track into events indexed by tick. The intro plays once, then the form loops from `loopStart`.
 * A note is { tick, voice, midi, ticks, velocity, from? }; a drum hit is { tick, voice: 'drums', hit, accent }.
 */
export function compileTrack(id, def = TRACKS[id]) {
  if (!def) throw new Error(`Unknown track "${id}"`);
  const { beat } = def;
  const barTicks = beat * def.bar;
  const keyPc = pitchOf(def.key);
  // `level` (dB) evens out loudness between tunes, so a scene change never jumps in volume.
  const trim = 10 ** ((def.level ?? 0) / 20);
  const voices = Object.fromEntries(Object.entries(VOICES).map(([name, base]) => {
    const merged = { ...base, ...def.voices?.[name] };
    return [name, { ...merged, volume: merged.volume * trim }];
  }));
  const tonic = (name) => 12 * (voices[name].octave + 1) + keyPc;
  const intro = words(def.intro);
  const events = [];
  const chordMap = [];
  let offset = 0;
  let loopStart = 0;
  [...intro, ...words(def.form)].forEach((partId, index) => {
    if (index === intro.length) loopStart = offset;
    const part = resolvePart(def, partId, id);
    const where = `${id}/${partId}`;
    const { chords, bars } = readChords(part.chords, barTicks, `${where} chords`);
    const shared = { bars, barTicks, beat, chords, keyPc };
    const add = (voice, notes) => notes.forEach((note) => events.push({ ...note, tick: note.tick + offset, voice }));
    const lead = part.lead ? readMelody(part.lead, { ...shared, tonic: tonic('lead'), where: `${where} lead` }) : [];
    if (part.counter) add('counter', readMelody(part.counter, { ...shared, tonic: tonic('counter'), where: `${where} counter` }));
    else if (part.harmony) add('counter', harmonize(lead, chords, keyPc));
    if (voices.lead.slide) linkSlides(lead);
    add('lead', lead);
    if (part.bass) add('bass', readPattern(part.bass, { ...shared, low: pitchOf(voices.bass.low), isBass: true, where: `${where} bass` }));
    if (part.arp) add('arp', readPattern(part.arp, { ...shared, low: pitchOf(voices.arp.low), isBass: false, where: `${where} arp` }));
    if (part.drums) add('drums', readDrums(part.drums, { ...shared, fill: part.fill, where: `${where} drums` }));
    chords.forEach((chord) => chordMap.push({ ...chord, tick: chord.tick + offset }));
    offset += bars * barTicks;
  });
  const byTick = Array.from({ length: offset }, () => []);
  events.forEach((event) => byTick[event.tick].push(event));
  return {
    id, label: def.label, scene: def.scene, bpm: def.bpm, beat, barTicks, length: offset, loopStart,
    voices, echo: def.echo ?? null, chords: chordMap, notes: events, events: byTick,
  };
}
