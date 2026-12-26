// Short synthesised sounds, so there are no audio files to load.
const TUNES = {
  boarded: [[520, 0, 0.09]],
  delivered: [[660, 0, 0.09], [990, 0.08, 0.16]],
  missedStop: [[240, 0, 0.14], [170, 0.12, 0.24]],
  missedRide: [[240, 0, 0.14], [170, 0.12, 0.24]],
  tick: [[440, 0, 0.08]],
  go: [[880, 0, 0.25]],
  over: [[523, 0, 0.16], [659, 0.15, 0.16], [784, 0.3, 0.16], [1047, 0.45, 0.4]],
};

export class Sound {
  constructor(muted) {
    this.muted = muted;
  }

  // Browsers only allow sound after a tap, so call this from one.
  unlock() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    this.audio ??= new Context();
    this.audio.resume().catch(() => {});
  }

  play(name) {
    if (this.muted || this.audio?.state !== 'running') return;
    for (const [pitch, delay, length] of TUNES[name]) {
      const start = this.audio.currentTime + delay;
      const tone = this.audio.createOscillator();
      const volume = this.audio.createGain();
      tone.type = 'triangle';
      tone.frequency.value = pitch;
      volume.gain.setValueAtTime(0.18, start);
      volume.gain.exponentialRampToValueAtTime(0.001, start + length);
      tone.connect(volume).connect(this.audio.destination);
      tone.start(start);
      tone.stop(start + length);
    }
  }
}
