// Synthesized sound effects, no audio files: a tiny WebAudio helper that
// plays a short blip, thock or growl. Everything is guarded, so a browser
// without audio (or a muted game) simply stays silent.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }

  function tone(freq, duration, type, volume, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      if (ac.state === 'suspended') void ac.resume();
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + duration);
      gain.gain.setValueAtTime(volume, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + duration);
    } catch {
      // Audio is decoration: never let it break the game.
    }
  }

  function noise(duration, volume, lowpass) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      if (ac.state === 'suspended') void ac.resume();
      const length = Math.max(1, Math.floor(ac.sampleRate * duration));
      const buffer = ac.createBuffer(1, length, ac.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const src = ac.createBufferSource();
      src.buffer = buffer;
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const gain = ac.createGain();
      gain.gain.setValueAtTime(volume, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ac.destination);
      src.start();
    } catch {
      // Audio is decoration: never let it break the game.
    }
  }

  return {
    chop() { noise(0.09, 0.25, 900); tone(140, 0.08, 'triangle', 0.12, 90); },
    pickup() { tone(660, 0.09, 'sine', 0.16, 990); },
    swing() { noise(0.12, 0.12, 2400); },
    hit() { noise(0.12, 0.3, 1200); tone(220, 0.1, 'square', 0.1, 110); },
    hurt() { tone(180, 0.25, 'sawtooth', 0.16, 70); },
    wolfDown() { tone(320, 0.3, 'sawtooth', 0.14, 60); noise(0.2, 0.15, 700); },
    build() { tone(440, 0.08, 'triangle', 0.16); tone(554, 0.1, 'triangle', 0.16); },
    eat() { tone(520, 0.08, 'sine', 0.14, 700); },
    night() { tone(98, 0.7, 'sine', 0.2, 65); tone(147, 0.7, 'sine', 0.1, 98); },
    dawn() { tone(392, 0.25, 'sine', 0.14, 523); tone(523, 0.35, 'sine', 0.12, 659); },
    fireOut() { noise(0.5, 0.2, 500); },
    win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'sine', 0.15), i * 130)); },
    over() { [330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'sine', 0.16), i * 200)); },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() { return muted; },
  };
}
