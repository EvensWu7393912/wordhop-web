import { LANGUAGES } from './cefr-words.js';
import { createMusic } from './music.js';

/**
 * Chiptune sound effects and background music are synthesised on the fly, so the game ships no audio files.
 * Word pronunciation uses the browser's matching language voice when one is available.
 */
const NOTES = { C5: 523.25, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, E6: 1318.5, G4: 392, C4: 261.63, A3: 220 };

export function createAudio() {
  let context = null;
  let master = null;
  let music = null;
  let soundOn = true;
  let voiceOn = true;
  let musicOn = true;
  let speaking = 0;
  const scene = { cue: null, tempo: 1, muffle: 0 };

  /** Browsers only allow audio after a user gesture; the first click or key press calls this. */
  function unlock() {
    if (!context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
      try {
        music = createMusic(context);
        music.setEnabled(soundOn && musicOn);
        music.setMood(scene);
        music.play(scene.cue);
      } catch (error) {
        // Sound effects still work without the music.
        music = null;
        console.warn('Background music is unavailable', error);
      }
      // A hidden tab pauses the game; the music waits with it instead of stuttering in the background.
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) context.suspend();
        else context.resume();
      });
    }
    if (context.state === 'suspended') context.resume();
  }

  function tone(frequency, start, duration, { type = 'square', volume = 1, slideTo = null } = {}) {
    const at = context.currentTime + start;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, at);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, at + duration);
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + duration);
    oscillator.connect(gain).connect(master);
    oscillator.start(at);
    oscillator.stop(at + duration + 0.02);
  }

  const effects = {
    collect: () => { tone(NOTES.A5, 0, 0.07); tone(NOTES.E6, 0.06, 0.1); },
    correct: () => { tone(NOTES.C5, 0, 0.07); tone(NOTES.E5, 0.06, 0.07); tone(NOTES.G5, 0.12, 0.07); tone(NOTES.C6, 0.18, 0.16); },
    combo: () => { [NOTES.G5, NOTES.C6, NOTES.E6, NOTES.C6, NOTES.E6].forEach((note, i) => tone(note, 0.28 + i * 0.07, 0.09, { volume: 0.8 })); },
    wrong: () => { tone(NOTES.A3, 0, 0.28, { type: 'sawtooth', volume: 0.8, slideTo: 110 }); tone(NOTES.A3 * 1.06, 0, 0.28, { type: 'square', volume: 0.35, slideTo: 104 }); },
    skip: () => { tone(NOTES.G4, 0, 0.12, { type: 'triangle', volume: 0.9, slideTo: 300 }); },
    start: () => { [NOTES.C5, NOTES.G4, NOTES.C5, NOTES.E5, NOTES.G5].forEach((note, i) => tone(note, i * 0.09, 0.1, { volume: 0.7 })); },
    tick: () => { tone(NOTES.C6, 0, 0.03, { volume: 0.35 }); },
    finish: () => { [NOTES.C5, NOTES.E5, NOTES.G5, NOTES.C6, NOTES.G5, NOTES.C6].forEach((note, i) => tone(note, i * 0.1, 0.12, { volume: 0.8 })); },
    coin: () => { tone(NOTES.E6, 0, 0.05, { volume: 0.5 }); tone(NOTES.E6 * 1.33, 0.05, 0.08, { volume: 0.5 }); },
    block: () => { tone(NOTES.C6, 0, 0.12, { type: 'triangle', volume: 0.9 }); tone(NOTES.G5, 0.02, 0.18, { type: 'square', volume: 0.35 }); },
    slow: () => { tone(NOTES.C6, 0, 0.45, { type: 'triangle', volume: 0.7, slideTo: NOTES.C4 }); },
    hit: () => { tone(NOTES.C4, 0, 0.12, { type: 'square', volume: 0.9, slideTo: 90 }); tone(NOTES.G5, 0.08, 0.1, { volume: 0.5 }); },
    hoot: () => { tone(NOTES.G4, 0, 0.16, { type: 'triangle', volume: 0.9, slideTo: 330 }); tone(NOTES.G4, 0.24, 0.22, { type: 'triangle', volume: 0.9, slideTo: 300 }); },
    choose: () => { tone(NOTES.E5, 0, 0.08, { volume: 0.7 }); tone(NOTES.A5, 0.08, 0.08, { volume: 0.7 }); tone(NOTES.E6, 0.16, 0.14, { volume: 0.7 }); },
    buy: () => { [NOTES.E6, NOTES.C6, NOTES.E6, NOTES.G5 * 2].forEach((note, i) => tone(note, i * 0.05, 0.06, { volume: 0.55 })); },
    deny: () => { tone(NOTES.C4 * 1.5, 0, 0.07, { volume: 0.6 }); tone(NOTES.C4 * 1.2, 0.09, 0.1, { volume: 0.6 }); },
  };

  function play(name) {
    if (!soundOn || !context || !effects[name]) return;
    effects[name]();
  }

  /** Called every frame with the scene's tune and mood; only changes reach the music. */
  function setScene(cue, { tempo = 1, muffle = 0 } = {}) {
    if (cue !== scene.cue) {
      scene.cue = cue;
      music?.play(cue);
    }
    if (tempo !== scene.tempo || muffle !== scene.muffle) {
      scene.tempo = tempo;
      scene.muffle = muffle;
      music?.setMood(scene);
    }
  }

  function speak(text, language = 'en-US') {
    if (!soundOn || !voiceOn || !text || !('speechSynthesis' in window)) return;
    const locale = LANGUAGES.find(item => item.id === language)?.locale || language;
    const prefix = locale.split('-')[0].toLowerCase();
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find(item => item.lang.toLowerCase() === locale.toLowerCase())
      || voices.find(item => item.lang.toLowerCase().split(/[-_]/)[0] === prefix);
    // Do not read a foreign word with an unrelated installed voice.
    if (voices.length && !voice) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = voice?.lang || locale;
    if (voice) utterance.voice = voice;
    utterance.rate = 0.9;
    // The music dips while a word is read aloud; a timer brings it back if the browser never says it finished.
    const turn = ++speaking;
    const release = () => { if (turn === speaking) music?.duck(false); };
    utterance.onend = release;
    utterance.onerror = release;
    setTimeout(release, 4000);
    music?.duck(true);
    window.speechSynthesis.speak(utterance);
  }

  return {
    unlock, play, speak, setScene,
    setSound(value) {
      soundOn = value;
      music?.setEnabled(soundOn && musicOn);
      if (!value && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    },
    setVoice(value) { voiceOn = value; },
    setMusic(value) {
      musicOn = value;
      music?.setEnabled(soundOn && musicOn);
    },
    get soundOn() { return soundOn; },
    /** The running sequencer, for the `?debug` hook. */
    get music() { return music; },
  };
}
