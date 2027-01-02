/**
 * The bell's sounds, made here from plain tones (no files): short, soft, and
 * different enough to tell apart without looking. Taken from Nafham System
 * and the Admin (src/notices/sounds.ts there), so the same thing sounds alike.
 *
 * Browsers allow sound only after the person has touched the page once.
 */
import type { AppNotification } from '../../hooks/useNotifications';
import { claimOnce, mine, readNumber, writeValue } from './this-browser';
import { mayRing, voiceOfAll, type Voice } from './voices';

let context: AudioContext | undefined;

const engine = (): AudioContext | undefined => {
  try {
    context ??= new AudioContext();
  } catch {
    return undefined;
  }
  return context;
};

/** A page not touched yet wakes its sound at the first touch: what came long before stays silent */
const SOON_MS = 2000;

/** Runs it if sound can play in this tab now */
const whenAllowed = (play: (c: AudioContext) => void) => {
  const c = engine();
  if (!c) return;
  if (c.state === 'running') return play(c);
  const asked = Date.now();
  c.resume()
    .then(
      () => c.state === 'running' && Date.now() - asked < SOON_MS && play(c),
    )
    .catch(() => undefined);
};

/** Call once: the first click or key press lets later sounds play */
export const allowSoundsOnFirstTouch = (): (() => void) => {
  const touch = () => {
    whenAllowed(() => undefined);
    stop();
  };
  const stop = () => {
    window.removeEventListener('pointerdown', touch, true);
    window.removeEventListener('keydown', touch, true);
  };
  window.addEventListener('pointerdown', touch, true);
  window.addEventListener('keydown', touch, true);
  return stop;
};

/** Up quickly and down slowly, so nothing clicks */
const shaped = (
  c: AudioContext,
  volume: number,
  start: number,
  rise: number,
  end: number,
) => {
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + rise);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  return gain;
};

const tone = (
  c: AudioContext,
  pitch: number,
  after: number,
  length: number,
  volume: number,
  type: OscillatorType = 'sine',
) => {
  const start = c.currentTime + after;
  const sound = c.createOscillator();
  sound.type = type;
  sound.frequency.value = pitch;
  sound
    .connect(shaped(c, volume, start, 0.012, start + length))
    .connect(c.destination);
  sound.start(start);
  sound.stop(start + length + 0.02);
};

/** A "bubble": a tone whose pitch slides up */
const bubble = (
  c: AudioContext,
  from: number,
  to: number,
  after: number,
  volume: number,
) => {
  const start = c.currentTime + after;
  const sound = c.createOscillator();
  sound.frequency.setValueAtTime(from, start);
  sound.frequency.exponentialRampToValueAtTime(to, start + 0.12);
  sound
    .connect(shaped(c, volume, start, 0.01, start + 0.17))
    .connect(c.destination);
  sound.start(start);
  sound.stop(start + 0.19);
};

/** One strike of a bell: [pitch ratio, share of the volume, wave, share of the length] */
const PARTIALS: [number, number, OscillatorType, number][] = [
  [1, 0.55, 'sine', 1],
  [1.0045, 0.3, 'sine', 0.9],
  [2, 0.12, 'triangle', 0.45],
  [2.76, 0.06, 'sine', 0.3],
];
const bell = (
  c: AudioContext,
  pitch: number,
  after: number,
  length: number,
  volume: number,
) => {
  const start = c.currentTime + after;
  for (const [ratio, share, type, lasts] of PARTIALS) {
    const sound = c.createOscillator();
    sound.type = type;
    sound.frequency.value = pitch * ratio;
    sound
      .connect(shaped(c, volume * share, start, 0.003, start + length * lasts))
      .connect(c.destination);
    sound.start(start);
    sound.stop(start + length * lasts + 0.02);
  }
};

/** The drawer's "chk": a short burst of filtered noise */
const click = (
  c: AudioContext,
  pitch: number,
  after: number,
  length: number,
  volume: number,
) => {
  const start = c.currentTime + after;
  const noise = c.createBuffer(
    1,
    Math.floor(c.sampleRate * 0.12),
    c.sampleRate,
  );
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  const sound = c.createBufferSource();
  sound.buffer = noise;
  const band = c.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = pitch;
  sound
    .connect(band)
    .connect(shaped(c, volume, start, 0.002, start + length))
    .connect(c.destination);
  sound.start(start);
  sound.stop(start + length + 0.01);
};

const PLAY: Record<Voice, (c: AudioContext) => void> = {
  // Low, high, low: a little edgy
  urgent: (c) => {
    tone(c, 440, 0, 0.14, 0.18, 'sawtooth');
    tone(c, 659, 0.15, 0.14, 0.16, 'sawtooth');
    tone(c, 440, 0.3, 0.2, 0.16, 'sawtooth');
  },
  // A raise: the cash register's drawer, then two strikes
  rate: (c) => {
    click(c, 3200, 0.01, 0.03, 0.5);
    click(c, 1100, 0.055, 0.07, 0.65);
    bell(c, 1568, 0.12, 0.55, 0.24);
    bell(c, 2093, 0.21, 0.65, 0.21);
  },
  // Hours and payments: two strikes, no drawer
  payment: (c) => {
    bell(c, 1319, 0.01, 0.5, 0.22);
    bell(c, 1760, 0.14, 0.7, 0.2);
  },
  // A rising run
  student: (c) =>
    [523, 659, 784, 1046].forEach((pitch, i) =>
      tone(c, pitch, i * 0.08, 0.22, 0.22, 'triangle'),
    ),
  // Knock knock, and a soft answer
  cancellation: (c) => {
    tone(c, 392, 0, 0.1, 0.32, 'triangle');
    tone(c, 392, 0.15, 0.1, 0.32, 'triangle');
    tone(c, 587, 0.32, 0.25, 0.22);
  },
  // Tick, tock
  trial: (c) => {
    tone(c, 880, 0, 0.09, 0.22, 'triangle');
    tone(c, 660, 0.16, 0.14, 0.22, 'triangle');
  },
  // Two bubbles
  request: (c) => {
    bubble(c, 600, 1200, 0, 0.26);
    bubble(c, 700, 1400, 0.14, 0.24);
  },
  // Two soft notes going down
  report: (c) => {
    tone(c, 784, 0, 0.18, 0.22);
    tone(c, 587, 0.15, 0.3, 0.2);
  },
  // Ding, dong
  homework: (c) => {
    bell(c, 988, 0.01, 0.6, 0.24);
    bell(c, 784, 0.31, 0.8, 0.24);
  },
  // A soft pop
  pause: (c) => {
    tone(c, 784, 0, 0.12, 0.16);
    tone(c, 1175, 0.09, 0.16, 0.14);
  },
};

/** For the Sounds list: plays even when sounds are off, they asked */
export const preview = (voice: Voice) => whenAllowed(PLAY[voice]);

const OFF = 'sounds-off';
const LAST = 'last-sound';

export const soundsAreOn = (): boolean => readNumber(mine(OFF)) !== 1;
export const setSounds = (on: boolean) => writeValue(mine(OFF), on ? 0 : 1);

/**
 * One sound for what came together. With the site open in several tabs one of
 * them plays it: the first that can (a tab never clicked can't make a sound,
 * and leaves it to the others).
 */
export const ring = (items: AppNotification[]) => {
  if (items.length === 0 || !soundsAreOn()) return;
  whenAllowed((c) => {
    const voice = voiceOfAll(
      items.filter((item) => claimOnce(`sound:${item.id}`)),
    );
    if (!voice || !mayRing(readNumber(mine(LAST)), Date.now())) return;
    writeValue(mine(LAST), Date.now());
    PLAY[voice](c);
  });
};
