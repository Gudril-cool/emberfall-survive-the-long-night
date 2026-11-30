// EMBERFALL sound — tiny WebAudio synthesis, no audio files, no network.
// Chop thocks, pickup pops, a build knock, a wolf growl and a dawn chime
// are all oscillators shaped in code; M toggles mute.
export class Sound {
  constructor() { this.ctx = null; this.muted = false; }
  ensure() {
    if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { this.ctx = null; } }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }
  tone(freq, dur, type = 'sine', gain = 0.08, slide = 0) {
    if (this.muted || !this.ensure()) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + dur);
  }
  chop() { this.tone(140, 0.09, 'square', 0.10, -60); }
  mine() { this.tone(320, 0.07, 'square', 0.07, -140); }
  pop() { this.tone(620, 0.10, 'sine', 0.09, 260); }
  build() { this.tone(210, 0.08, 'square', 0.10); setTimeout(() => this.tone(260, 0.09, 'square', 0.10), 90); }
  eat() { this.tone(440, 0.08, 'sine', 0.08, 120); }
  growl() { this.tone(82, 0.5, 'sawtooth', 0.10, -24); }
  hurt() { this.tone(190, 0.16, 'sawtooth', 0.11, -90); }
  dawn() { this.tone(523, 0.16, 'sine', 0.08); setTimeout(() => this.tone(659, 0.16, 'sine', 0.08), 130); setTimeout(() => this.tone(784, 0.24, 'sine', 0.08), 260); }
  toggle() { this.muted = !this.muted; return this.muted; }
}
