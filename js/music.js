import { compileTrack, TRACKS } from './tracks.js';

/**
 * Background music: a small chiptune sequencer on Web Audio, so the game still ships no audio files.
 * Notes are scheduled a moment ahead on the audio clock. A scene change fades the old tune out while
 * the new one starts from its first bar; pause, fog and slow motion colour whatever is playing.
 */
const LOOKAHEAD = 0.2; // seconds of music scheduled ahead of the audio clock
const PUMP_MS = 50;
const FADE = 1.2; // the old tune fades out over this long
const ENTER = 0.6; // the new tune waits this long, so the scene's own jingle is heard first
const VOLUME = 0.5; // overall level, kept under the sound effects and the spoken word
const OPEN = 18000; // low-pass cutoff with nothing muffled…
const CLOSED = 650; // …and fully muffled, as behind the pause panel

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

/** A pulse wave as a Fourier series; 12.5 %, 25 % and 50 % are the widths the NES could play. */
function pulseWave(context, duty) {
  const real = new Float32Array(64);
  const imag = new Float32Array(64);
  for (let n = 1; n < 64; n += 1) {
    real[n] = Math.sin(2 * Math.PI * n * duty) / (Math.PI * n);
    imag[n] = (2 * Math.sin(Math.PI * n * duty) ** 2) / (Math.PI * n);
  }
  return context.createPeriodicWave(real, imag);
}

/** The NES triangle climbs in 32 coarse steps; the steps give the bass its slightly buzzy edge. */
function steppedTriangle(context) {
  const real = new Float32Array(64);
  const imag = new Float32Array(64);
  const samples = 1024;
  for (let i = 0; i < samples; i += 1) {
    const step = Math.floor((i * 32) / samples);
    const level = (step < 16 ? 15 - step : step - 16) / 7.5 - 1;
    for (let n = 1; n < 64; n += 1) {
      const phase = (2 * Math.PI * n * i) / samples;
      real[n] += (2 / samples) * level * Math.cos(phase);
      imag[n] += (2 / samples) * level * Math.sin(phase);
    }
  }
  return context.createPeriodicWave(real, imag);
}

function whiteNoise(context) {
  const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/**
 * `realtime: false` is for an OfflineAudioContext: nothing is scheduled by a timer, the caller moves
 * the music forward with `advance(seconds)` and then renders.
 */
export function createMusic(context, { output = context.destination, realtime = true } = {}) {
  // Compiling up front means a broken score fails here, where the caller can leave the music off.
  const tracks = Object.fromEntries(Object.keys(TRACKS).map((id) => [id, compileTrack(id)]));
  const waves = {
    pulse12: pulseWave(context, 0.125), pulse25: pulseWave(context, 0.25), pulse50: pulseWave(context, 0.5),
    triangle: steppedTriangle(context),
  };
  const noise = whiteNoise(context);

  // Every tune → muffle filter → mood level → dip for speech → overall volume.
  const mix = context.createGain();
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = OPEN;
  filter.Q.value = 0.5;
  const mood = context.createGain();
  const duck = context.createGain();
  const master = context.createGain();
  master.gain.value = VOLUME;
  mix.connect(filter).connect(mood).connect(duck).connect(master).connect(output);
  // The last move of each mood control, so the next one can start from wherever it has got to.
  const glides = new Map([
    [filter.frequency, { exponential: true, from: OPEN, to: OPEN, start: 0, end: 0 }],
    [mood.gain, { exponential: false, from: 1, to: 1, start: 0, end: 0 }],
    [duck.gain, { exponential: false, from: 1, to: 1, start: 0, end: 0 }],
  ]);

  let players = [];
  let cue = null; // the tune the scene asks for
  let playing = null; // the tune that is actually sounding; null while the music is off
  let enabled = true;
  let tempo = 1;
  let timer = null;

  function tone({ input, settings }, note, time, seconds) {
    const { attack, decay, sustain, release } = settings;
    const hold = Math.max(attack + 0.01, seconds * settings.gate);
    const end = time + hold + release + 0.02;
    const osc = context.createOscillator();
    osc.setPeriodicWave(waves[settings.wave]);
    if (settings.slide && note.from !== undefined) {
      osc.frequency.setValueAtTime(hz(note.from), time);
      osc.frequency.exponentialRampToValueAtTime(hz(note.midi), time + settings.slide);
    } else osc.frequency.setValueAtTime(hz(note.midi), time);
    // Attack, decay to the sustain level, hold, release: straight segments, like the chip's volume steps.
    const amp = context.createGain();
    const peak = note.velocity ?? 1;
    const decayEnd = Math.min(hold, attack + decay);
    const level = hold >= attack + decay ? peak * sustain : peak + peak * (sustain - 1) * ((hold - attack) / decay);
    amp.gain.setValueAtTime(0, time);
    amp.gain.linearRampToValueAtTime(peak, time + attack);
    amp.gain.linearRampToValueAtTime(level, time + decayEnd);
    if (decayEnd < hold) amp.gain.setValueAtTime(level, time + hold);
    amp.gain.linearRampToValueAtTime(0, time + hold + release);
    osc.connect(amp).connect(input);
    if (settings.vibrato && hold > 0.3) {
      // Vibrato arrives once the note has settled, the way a singer's does.
      const lfo = context.createOscillator();
      const depth = context.createGain();
      lfo.frequency.value = 5.5;
      depth.gain.value = 0;
      depth.gain.setValueAtTime(0, time + 0.18);
      depth.gain.linearRampToValueAtTime(settings.vibrato, time + 0.42);
      lfo.connect(depth).connect(osc.detune);
      lfo.start(time);
      lfo.stop(end);
    }
    osc.onended = () => amp.disconnect();
    osc.start(time);
    osc.stop(end);
  }

  function burst({ input }, time, length, level, type, frequency, q = 0.7) {
    const source = context.createBufferSource();
    source.buffer = noise;
    const band = context.createBiquadFilter();
    band.type = type;
    band.frequency.value = frequency;
    band.Q.value = q;
    const amp = context.createGain();
    amp.gain.setValueAtTime(level, time);
    amp.gain.exponentialRampToValueAtTime(0.001, time + length);
    source.connect(band).connect(amp).connect(input);
    source.onended = () => amp.disconnect();
    source.start(time, Math.random() * 0.8, length + 0.02);
  }

  function sweep({ input }, time, from, to, length, level, type = 'triangle') {
    const osc = context.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, time);
    osc.frequency.exponentialRampToValueAtTime(to, time + length);
    const amp = context.createGain();
    amp.gain.setValueAtTime(level, time);
    amp.gain.exponentialRampToValueAtTime(0.001, time + length);
    osc.connect(amp).connect(input);
    osc.onended = () => amp.disconnect();
    osc.start(time);
    osc.stop(time + length + 0.02);
  }

  const DRUMS = {
    // The sub-bass under the kick is kept low: small speakers barely play it, yet it would set the peak level.
    k: (voice, time, level) => { sweep(voice, time, 180, 45, 0.14, level * 0.8); sweep(voice, time, 110, 40, 0.16, level * 0.35, 'sine'); },
    s: (voice, time, level) => { burst(voice, time, 0.14, level * 0.75, 'bandpass', 1900, 0.8); sweep(voice, time, 220, 150, 0.07, level * 0.5); },
    h: (voice, time, level) => burst(voice, time, 0.035, level * 0.5, 'highpass', 7500),
    o: (voice, time, level) => burst(voice, time, 0.2, level * 0.4, 'highpass', 6500),
    t: (voice, time, level) => sweep(voice, time, 1250, 950, 0.04, level * 0.45),
    b: (voice, time, level) => {
      sweep(voice, time, 2500, 3600, 0.05, level * 0.2, 'sine');
      sweep(voice, time + 0.08, 2800, 3900, 0.045, level * 0.16, 'sine');
    },
    j: (voice, time, level) => [0, 0.03, 0.06].forEach((delay, index) => burst(voice, time + delay, 0.08, level * 0.5 * (1 - index * 0.25), 'bandpass', 8800, 2.5)),
  };

  function createPlayer(track, start) {
    const bus = context.createGain();
    bus.connect(mix);
    const voices = Object.fromEntries(Object.entries(track.voices).map(([name, settings]) => {
      const input = context.createGain();
      input.gain.value = settings.volume;
      if (settings.pan && context.createStereoPanner) {
        const panner = context.createStereoPanner();
        panner.pan.value = settings.pan;
        input.connect(panner).connect(bus);
      } else input.connect(bus);
      return [name, { input, settings }];
    }));
    if (track.echo) {
      const { beats, feedback, mix: wet, voices: sends } = track.echo;
      const delay = context.createDelay(2);
      delay.delayTime.value = (beats * 60) / track.bpm;
      const loop = context.createGain();
      loop.gain.value = feedback;
      const out = context.createGain();
      out.gain.value = wet;
      delay.connect(loop).connect(delay);
      delay.connect(out).connect(bus);
      sends.forEach((name) => voices[name].input.connect(delay));
    }
    return { track, bus, voices, tick: 0, time: start, until: Infinity, gone: Infinity };
  }

  function step(player, audible) {
    const { track } = player;
    const seconds = 60 / (track.bpm * tempo) / track.beat;
    if (audible) {
      for (const event of track.events[player.tick]) {
        const voice = player.voices[event.voice];
        if (event.hit) DRUMS[event.hit](voice, player.time, event.accent ? 1 : 0.62);
        else tone(voice, event, player.time, event.ticks * seconds);
      }
    }
    player.time += seconds;
    player.tick = player.tick + 1 < track.length ? player.tick + 1 : track.loopStart;
  }

  /** Schedules every tune up to `horizon` seconds on the audio clock. */
  function advance(horizon) {
    // After a stall (a busy frame, a throttled tab) skip what is already late rather than play it in a burst.
    const late = realtime ? context.currentTime - 0.02 : -Infinity;
    for (const player of players) {
      while (player.time < horizon && player.time < player.until) step(player, player.time >= late);
    }
    if (!realtime) return;
    players = players.filter((player) => {
      if (player.gone > context.currentTime) return true;
      player.bus.disconnect();
      return false;
    });
  }

  function pump() {
    if (!realtime) return;
    advance(context.currentTime + LOOKAHEAD);
    if (timer || !players.length) return;
    timer = setInterval(() => {
      advance(context.currentTime + LOOKAHEAD);
      if (players.length) return;
      clearInterval(timer);
      timer = null;
    }, PUMP_MS);
  }

  function fadeOut(at, seconds) {
    for (const player of players) {
      if (player.until !== Infinity) continue;
      player.until = at + seconds;
      player.gone = at + seconds + 1.5;
      // A tune's level is untouched until it fades, so the fade can start from a known 1: fast at first, then trailing off.
      player.bus.gain.setValueAtTime(1, at);
      player.bus.gain.linearRampToValueAtTime(0.25, at + seconds * 0.4);
      player.bus.gain.linearRampToValueAtTime(0, at + seconds);
    }
  }

  function start(id, at, enter) {
    players.push(createPlayer(tracks[id], at + enter));
    playing = id;
    pump();
  }

  /** Moves to another tune; asking for the one already playing changes nothing. */
  function play(id, { at = context.currentTime, enter = ENTER } = {}) {
    cue = tracks[id] ? id : null;
    if (!enabled || cue === playing) return;
    fadeOut(at, FADE);
    playing = null;
    if (cue) start(cue, at, enter);
  }

  function setEnabled(on, at = context.currentTime) {
    if (on === enabled) return;
    enabled = on;
    if (!on) {
      fadeOut(at, 0.4);
      playing = null;
    } else if (cue) start(cue, at, 0.15);
  }

  /**
   * Moves a mood control to a new value over `seconds`, starting from where its previous move has got to.
   * Explicit ramps rather than setTargetAtTime: they behave the same in every Web Audio implementation.
   */
  function glide(param, value, at, seconds) {
    const last = glides.get(param);
    if (last.to === value) return;
    const done = last.end > last.start ? Math.min(1, Math.max(0, (at - last.start) / (last.end - last.start))) : 1;
    const from = last.exponential ? last.from * (last.to / last.from) ** done : last.from + (last.to - last.from) * done;
    param.cancelScheduledValues(at);
    param.setValueAtTime(from, at);
    if (last.exponential) param.exponentialRampToValueAtTime(value, at + seconds);
    else param.linearRampToValueAtTime(value, at + seconds);
    glides.set(param, { ...last, from, to: value, start: at, end: at + seconds });
  }

  /** `tempo` scales the beat; `muffle` from 0 to 1 closes a low-pass filter and lowers the level. */
  function setMood({ tempo: pace = 1, muffle = 0 } = {}, at = context.currentTime) {
    tempo = pace;
    glide(filter.frequency, OPEN * (CLOSED / OPEN) ** muffle, at, 0.3);
    glide(mood.gain, 1 - 0.4 * muffle, at, 0.3);
  }

  function setDuck(on, at = context.currentTime) {
    glide(duck.gain, on ? 0.45 : 1, at, on ? 0.12 : 0.8);
  }

  return {
    play, setEnabled, setMood, duck: setDuck, advance,
    get cue() { return cue; },
    get playing() { return playing; },
  };
}

/**
 * Renders scene changes without a speaker, for the preview page and for checks:
 * steps like [{ at: 0, id: 'town' }, { at: 20, id: 'forest', mood: { tempo: 1.12 } }].
 */
export function renderMusic(steps, seconds, { sampleRate = 44100 } = {}) {
  const context = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
  const music = createMusic(context, { realtime: false });
  for (const { at, id, mood } of steps) {
    music.advance(at);
    if (mood) music.setMood(mood, at);
    if (id !== undefined) music.play(id, { at, enter: at === 0 ? 0 : ENTER });
  }
  music.advance(seconds);
  return context.startRendering();
}
