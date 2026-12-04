// Sound, synthesised on the spot with WebAudio (no sound files): an engine rumble that follows
// the throttle, a scanner tone that climbs as a scan fills, and short cues for discoveries,
// bearings, relic fixes, impacts and docking. It starts on the first key or click.

const CUE_NOTES = {
  discover: [[660, 0], [880, 0.09], [1320, 0.18]],
  bearing: [[440, 0], [554, 0.12]],
  fix: [[523, 0], [659, 0.1], [784, 0.2], [1046, 0.32]],
  relic: [[392, 0], [523, 0.14], [659, 0.28], [784, 0.42], [1046, 0.6]],
  dock: [[330, 0], [494, 0.12]],
  buy: [[880, 0], [1175, 0.07]],
  lost: [[220, 0], [165, 0.25], [110, 0.5]],
};

/** A sound engine; every method is safe to call before audio has started. */
export function createAudio() {
  let ctx = null;
  let master = null;
  let engineGain = null;
  let scanOsc = null;
  let scanGain = null;
  let muted = false;

  function start() {
    if (ctx !== null) return;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    ctx = new Context();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
    // Engine: looped noise through a low-pass filter.
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i += 1) {
      last = last * 0.97 + (Math.random() * 2 - 1) * 0.03;
      data[i] = last * 6;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    noise.connect(filter).connect(engineGain).connect(master);
    noise.start();
    // Scanner: a soft sine whose pitch tracks scan progress.
    scanOsc = ctx.createOscillator();
    scanOsc.type = 'sine';
    scanGain = ctx.createGain();
    scanGain.gain.value = 0;
    scanOsc.connect(scanGain).connect(master);
    scanOsc.start();
  }

  function tone(freq, at, length, type = 'triangle', volume = 0.25) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    osc.connect(gain).connect(master);
    osc.start(at);
    osc.stop(at + length + 0.05);
  }

  return {
    start,
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.35;
      return muted;
    },
    /** Follows the ship every frame: engine loudness and the scanner's tone. */
    update(state) {
      if (ctx === null) return;
      const now = ctx.currentTime;
      const flying = !state.docked && state.outcome === null;
      const engine = flying ? (state.ship.thrusting ? 0.55 : 0) + (state.ship.retro ? 0.25 : 0) : 0;
      engineGain.gain.setTargetAtTime(engine, now, 0.06);
      const scanning = flying && state.scan.active;
      scanGain.gain.setTargetAtTime(scanning ? 0.06 : 0, now, 0.05);
      scanOsc.frequency.setTargetAtTime(300 + state.scan.progress * 600 + Math.sin(state.scan.pulse * 18) * 12, now, 0.03);
    },
    /** Plays the cues a step raised. */
    play(cues) {
      if (ctx === null || cues.length === 0) return;
      const now = ctx.currentTime;
      for (const cue of new Set(cues)) {
        if (cue === 'hit') {
          tone(90, now, 0.25, 'sawtooth', 0.3);
          tone(60, now + 0.02, 0.3, 'square', 0.15);
          continue;
        }
        for (const [freq, delay] of CUE_NOTES[cue] ?? []) tone(freq, now + delay, 0.5, 'triangle', 0.22);
      }
    },
  };
}
