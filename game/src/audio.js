// All sound is synthesised with WebAudio — an engine hum that follows
// the throttle, wind that follows the speed, a chime for a ring and a
// thud for a hard arrival. No audio files, no network, nothing to load.
// The context only starts after the player's first gesture, as browsers
// require, so shot mode stays silent.
export function createAudio() {
  let context = null;
  let engineOsc = null;
  let engineGain = null;
  let windGain = null;
  let muted = false;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume().catch(() => {});
      return true;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();

      // Engine: two detuned saws through a low-pass, pitch with throttle.
      engineOsc = context.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 52;
      const engineOsc2 = context.createOscillator();
      engineOsc2.type = 'sawtooth';
      engineOsc2.frequency.value = 78;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      engineGain = context.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter);
      engineOsc2.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(context.destination);
      engineOsc.start();
      engineOsc2.start();

      // Wind: looped noise through a band-pass, louder the faster you go.
      const length = context.sampleRate * 2;
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = context.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const band = context.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 900;
      windGain = context.createGain();
      windGain.gain.value = 0;
      noise.connect(band);
      band.connect(windGain);
      windGain.connect(context.destination);
      noise.start();
      return true;
    } catch {
      context = null;
      return false;
    }
  }

  function tone(frequency, startAt, duration, type, volume) {
    if (!context || muted) return;
    const osc = context.createOscillator();
    osc.type = type;
    osc.frequency.value = frequency;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, context.currentTime + startAt);
    gain.gain.linearRampToValueAtTime(volume, context.currentTime + startAt + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + startAt + duration);
    osc.connect(gain);
    gain.connect(context.destination);
    osc.start(context.currentTime + startAt);
    osc.stop(context.currentTime + startAt + duration + 0.05);
  }

  return {
    /** Call from the first key press or click. */
    unlock() {
      ensure();
    },
    /** Continuous engine + wind, called every frame while flying. */
    update(throttle, speed, flying) {
      if (!context || muted) return;
      const t = context.currentTime;
      const target = flying ? 0.05 + throttle * 0.075 : 0;
      engineGain.gain.setTargetAtTime(target, t, 0.1);
      if (engineOsc) engineOsc.frequency.setTargetAtTime(52 + throttle * 68, t, 0.1);
      windGain.gain.setTargetAtTime(flying ? Math.min(0.12, speed * 0.0016) : 0, t, 0.15);
    },
    ring() {
      tone(660, 0, 0.35, 'sine', 0.22);
      tone(990, 0.09, 0.45, 'sine', 0.2);
    },
    scrape() {
      tone(140, 0, 0.3, 'square', 0.16);
    },
    thud() {
      tone(70, 0, 0.5, 'triangle', 0.3);
      tone(46, 0.05, 0.6, 'sine', 0.28);
    },
    click() {
      tone(520, 0, 0.08, 'sine', 0.12);
    },
    toggleMute() {
      muted = !muted;
      if (context && muted) {
        engineGain.gain.value = 0;
        windGain.gain.value = 0;
      }
      return muted;
    },
  };
}
