/**
 * Procedural Web Audio synthesizer for Sydney Rail Shift.
 * Synthesizes Tangara GTO chopper traction motor whine, pneumatic air-brake hiss,
 * mechanical controller clunks, guard two-bell chimes, vigilance alert tones,
 * and a Sydney suburban two-tone horn without external audio files.
 */

class TrainAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.motorOsc = null;
    this.motorSubOsc = null;
    this.motorFilter = null;
    this.motorGain = null;
    this.noiseBuffer = null;
    this.muted = false;
    this.initialized = false;
  }

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.35;
    this.masterGain.connect(this.ctx.destination);

    // Pre-generate 2 seconds of white noise for air brakes & track rumble
    const bufferSize = this.ctx.sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    // Continuous GTO Chopper / VVVF Traction Motor synth
    this.motorOsc = this.ctx.createOscillator();
    this.motorSubOsc = this.ctx.createOscillator();
    this.motorFilter = this.ctx.createBiquadFilter();
    this.motorGain = this.ctx.createGain();

    this.motorOsc.type = 'sawtooth';
    this.motorSubOsc.type = 'triangle';
    this.motorOsc.frequency.value = 95;
    this.motorSubOsc.frequency.value = 47.5;

    this.motorFilter.type = 'bandpass';
    this.motorFilter.frequency.value = 320;
    this.motorFilter.Q.value = 3.2;

    this.motorGain.gain.value = 0.0001;

    this.motorOsc.connect(this.motorFilter);
    this.motorSubOsc.connect(this.motorFilter);
    this.motorFilter.connect(this.motorGain);
    this.motorGain.connect(this.masterGain);

    this.motorOsc.start();
    this.motorSubOsc.start();

    this.initialized = true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.35, this.ctx.currentTime, 0.04);
    }
  }

  /**
   * Update continuous traction motor pitch & gain based on speed and notch.
   * Tangara T-Set has a distinctive stepped GTO chopper hum transitioning into high whine.
   */
  updateMotor(speedKmh, notch, isChopper = true) {
    if (!this.initialized || !this.ctx || !this.motorOsc) return;
    const now = this.ctx.currentTime;
    const absSpeed = Math.max(0, speedKmh);
    const isPowering = notch > 0;
    const isDynamicBraking = notch < 0 && absSpeed > 8;

    if ((isPowering || isDynamicBraking) && absSpeed > 0.2) {
      // Iconic Tangara chopper frequency ramp vs smooth VVVF ramp
      const baseFreq = isChopper
        ? 110 + absSpeed * 5.2 + (absSpeed < 25 ? Math.floor(absSpeed / 6) * 28 : 0)
        : 135 + absSpeed * 4.4;
      const targetGain = isPowering
        ? Math.min(0.24, 0.06 + notch * 0.04)
        : Math.min(0.14, 0.04 + Math.abs(notch) * 0.025);

      this.motorOsc.frequency.setTargetAtTime(baseFreq, now, 0.08);
      this.motorSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.08);
      this.motorFilter.frequency.setTargetAtTime(baseFreq * 2.1, now, 0.08);
      this.motorGain.gain.setTargetAtTime(targetGain, now, 0.1);
    } else if (absSpeed > 4) {
      // Quiet coasting gear whine
      const coastFreq = 90 + absSpeed * 3.1;
      this.motorOsc.frequency.setTargetAtTime(coastFreq, now, 0.12);
      this.motorSubOsc.frequency.setTargetAtTime(coastFreq * 0.5, now, 0.12);
      this.motorGain.gain.setTargetAtTime(0.025, now, 0.15);
    } else {
      this.motorGain.gain.setTargetAtTime(0.0001, now, 0.12);
    }
  }

  /** Mechanical controller notch clunk */
  playClunk(heavy = false) {
    this.init();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(heavy ? 120 : 185, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.06);

    gain.gain.setValueAtTime(heavy ? 0.5 : 0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  /** Pneumatic air-brake release / application hiss */
  playAirBrakeHiss(duration = 0.42, intensity = 0.35) {
    this.init();
    if (!this.ctx || !this.noiseBuffer || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(1600, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(intensity, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    src.start(now);
    src.stop(now + duration + 0.02);
  }

  /** Guard Two-Bell departure clearance (ding-ding) */
  playGuardTwoBell() {
    this.init();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    [0, 0.28].forEach((offset) => {
      const t = now + offset;
      [1180, 2360].forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(idx === 0 ? 0.34 : 0.14, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.48);

        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.5);
      });
    });
  }

  /** Vigilance warning piezo beep */
  playVigilanceBeep(urgent = false) {
    this.init();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(urgent ? 1040 : 840, now);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  /** Classic Sydney suburban two-tone horn (Eb4 + G4 chord) */
  playTwoToneHorn(isTram = false) {
    this.init();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    if (isTram) {
      // Urbos 3 tram warning gong (double metallic ding)
      [0, 0.22].forEach((offset) => {
        const t = now + offset;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(760, t);
        gain.gain.setValueAtTime(0.35, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.36);
      });
      return;
    }

    const freqs = [311.13, 392.0];
    freqs.forEach((f) => {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1100, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.04);
      gain.gain.setValueAtTime(0.24, now + 0.45);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now);
      osc.stop(now + 0.68);
    });
  }

  /** Door chime (ascending for open, descending for close) */
  playDoorChime(opening = true) {
    this.init();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = opening ? [587.33, 880] : [880, 587.33];

    notes.forEach((freq, idx) => {
      const t = now + idx * 0.14;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  }
}

export const trainAudio = new TrainAudioEngine();
