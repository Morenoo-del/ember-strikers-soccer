// Synthesised sound for Ember Strikers: no audio files, everything is WebAudio.
// A kick thump, a pass tick, a goal cheer (filtered noise swell) and whistles.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let cheerNodes = [];

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, seconds, type, gainValue, slideTo) {
    const ac = ensure();
    if (!ac || muted) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + seconds);
    gain.gain.setValueAtTime(gainValue, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + seconds);
    osc.connect(gain).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + seconds);
  }

  function noise(seconds, filterFreq, gainValue) {
    const ac = ensure();
    if (!ac || muted) return;
    const len = Math.floor(ac.sampleRate * seconds);
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(gainValue, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + seconds);
    src.connect(filter).connect(gain).connect(ac.destination);
    src.start();
    cheerNodes.push(src);
    src.onended = () => { cheerNodes = cheerNodes.filter((n) => n !== src); };
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() { return muted; },
    kick(power) {
      tone(140, 0.09, 'triangle', 0.25);
      noise(0.06, 900, 0.12 * Math.min(1, power / 12));
    },
    pass() { tone(520, 0.06, 'sine', 0.12, 760); },
    bounce() { tone(190, 0.05, 'sine', 0.08); },
    post() { tone(1180, 0.16, 'square', 0.06, 620); },
    whistle(blasts) {
      const ac = ensure();
      if (!ac || muted) return;
      const count = blasts || 1;
      for (let i = 0; i < count; i++) {
        setTimeout(() => tone(2350, 0.28, 'square', 0.05), i * 340);
      }
    },
    goalCheer() {
      noise(1.6, 1100, 0.22);
      tone(660, 0.5, 'sine', 0.1, 990);
      tone(880, 0.5, 'sine', 0.08, 1320);
      // A second swell as the crowd finds its voice.
      setTimeout(() => noise(1.1, 1400, 0.14), 500);
    },
  };
}
