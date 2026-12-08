// Makes the training call sound like a real phone call: ringtone, vibration, and a narrow-band
// "phone line" filter over the ElevenLabs voice. Falls back to browser speech when audio fails.

type Ctx = { ac: AudioContext; out: AudioNode };

let shared: Ctx | null = null;

function ctx(): Ctx | null {
  if (shared) return shared;
  try {
    const ac = new AudioContext();
    // Telephone band: 300–3400 Hz + gentle compression = "heard through a phone".
    const hp = new BiquadFilterNode(ac, { type: 'highpass', frequency: 300, Q: 0.7 });
    const lp = new BiquadFilterNode(ac, { type: 'lowpass', frequency: 3400, Q: 0.7 });
    const comp = new DynamicsCompressorNode(ac, { threshold: -24, ratio: 4 });
    const gain = new GainNode(ac, { gain: 1.4 });
    hp.connect(lp).connect(comp).connect(gain).connect(ac.destination);
    shared = { ac, out: hp };
    return shared;
  } catch {
    return null;
  }
}

// The hiss is tracked here, not only by the caller: hanging up mid-line used to leave the caller's
// loop waiting on a line that never ended, so its stopNoise() never ran and the hiss kept going.
let stopActiveNoise: (() => void) | null = null;

/** Faint line hiss while the call is connected. Returns a stop function; hangUpAudio() also stops it. */
export function lineNoise(): () => void {
  stopActiveNoise?.();
  const c = ctx();
  if (!c) return () => {};
  const len = c.ac.sampleRate * 2;
  const buf = c.ac.createBuffer(1, len, c.ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.5;
  const src = new AudioBufferSourceNode(c.ac, { buffer: buf, loop: true });
  const g = new GainNode(c.ac, { gain: 0.012 });
  src.connect(g).connect(c.out);
  src.start();
  const stop = () => {
    try {
      src.stop();
    } catch {
      /* already stopped */
    }
    src.disconnect();
    g.disconnect();
    if (stopActiveNoise === stop) stopActiveNoise = null;
  };
  stopActiveNoise = stop;
  return stop;
}

/** 425 Hz ring pattern (1 s on / 3 s off) + vibration. Returns a stop function. */
export function ring(): () => void {
  const c = ctx();
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const beep = () => {
    if (stopped) return;
    try {
      navigator.vibrate?.([900, 300, 900]);
    } catch {
      /* no vibration API */
    }
    if (c) {
      void c.ac.resume();
      const o = new OscillatorNode(c.ac, { type: 'sine', frequency: 425 });
      const g = new GainNode(c.ac, { gain: 0 });
      const t = c.ac.currentTime;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.25, t + 0.03);
      g.gain.setValueAtTime(0.25, t + 0.97);
      g.gain.linearRampToValueAtTime(0, t + 1);
      o.connect(g).connect(c.ac.destination);
      o.start(t);
      o.stop(t + 1.05);
    }
    timer = setTimeout(beep, 4000);
  };
  beep();
  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
    try {
      navigator.vibrate?.(0);
    } catch {
      /* ignore */
    }
  };
}

// ONE audio element for the whole call. Mobile browsers only allow sound on an element that first
// played inside a user gesture; reusing it keeps later lines from being blocked (which used to drop
// us to the robotic browser voice).
let voiceEl: HTMLAudioElement | null = null;
// Rejects the line that is playing right now, so a hang-up ends the caller's await instead of
// leaving it pending forever.
let abortLine: ((e: Error) => void) | null = null;

function element(): HTMLAudioElement {
  if (voiceEl) return voiceEl;
  const el = new Audio();
  el.preload = 'auto';
  const c = ctx();
  if (c) {
    try {
      c.ac.createMediaElementSource(el).connect(c.out); // through the phone-line filter
    } catch {
      /* no Web Audio — play unfiltered */
    }
  }
  voiceEl = el;
  return el;
}

/**
 * Plays one line through the phone filter. Call the FIRST one synchronously inside the click
 * handler. Resolves when finished; rejects if audio is unavailable (caller falls back).
 */
export function playLine(url: string): Promise<void> {
  const el = element();
  void ctx()?.ac.resume();
  return new Promise((resolve, reject) => {
    abortLine = reject;
    el.onended = () => resolve();
    el.onerror = () => reject(new Error('audio error'));
    el.src = url;
    el.play().catch(reject);
  });
}

export function speakFallback(text: string): Promise<void> {
  return new Promise((resolve) => {
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ru-RU';
      u.rate = 1.0;
      u.onend = () => resolve();
      u.onerror = () => resolve();
      speechSynthesis.speak(u);
      setTimeout(resolve, 2500 + text.length * 70); // safety net if onend never fires
    } catch {
      setTimeout(resolve, 2000 + text.length * 40);
    }
  });
}

export function hangUpAudio() {
  stopActiveNoise?.();
  try {
    voiceEl?.pause();
    if (voiceEl) {
      voiceEl.onended = null;
      voiceEl.onerror = null;
    }
    speechSynthesis?.cancel?.();
  } catch {
    /* ignore */
  }
  abortLine?.(new Error('hung up'));
  abortLine = null;
}
