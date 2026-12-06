/**
 * Procedural Web Audio synthesizer for Sydney Rail Shift (Heavy Rail & Light Rail).
 * - Tangara GTO Chopper stepped multi-harmonic whine (200 -> 400 -> 800 Hz) + deep 55-110 Hz motor rumble
 * - Speed-scaled steel wheel-on-rail rhythm (ba-dum... ba-dum)
 * - Pneumatic air brakes: compressed air hiss, brake-shoe friction rumble, and sharp air-release psshhh
 * - Resonant Sydney Trains two-tone air horn (311 Hz + 370 Hz with feedback delay reverb)
 * - Crisp metallic Guard Two-Bell (1200 Hz + 1600 Hz ding-ding)
 */

class TrainAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.reverbSend = null;

    // Traction motor nodes
    this.chopperOsc1 = null;
    this.chopperOsc2 = null;
    this.rumbleOsc = null;
    this.chopperFilter = null;
    this.chopperGain = null;
    this.rumbleGain = null;

    // Continuous brake-shoe friction noise
    this.brakeFrictionGain = null;
    this.brakeFrictionFilter = null;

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
    this.masterGain.gain.value = this.muted ? 0 : 0.38;
    this.masterGain.connect(this.ctx.destination);

    // Lightweight feedback delay reverb bus for horn & tunnel bells
    const delay = this.ctx.createDelay(0.5);
    delay.delayTime.value = 0.14;
    const fb = this.ctx.createGain();
    fb.gain.value = 0.28;
    const wetFilter = this.ctx.createBiquadFilter();
    wetFilter.type = 'lowpass';
    wetFilter.frequency.value = 1800;
    const wetGain = this.ctx.createGain();
    wetGain.gain.value = 0.26;

    this.reverbSend = this.ctx.createGain();
    this.reverbSend.gain.value = 1.0;
    this.reverbSend.connect(delay);
    delay.connect(wetFilter);
    wetFilter.connect(fb);
    fb.connect(delay);
    wetFilter.connect(wetGain);
    wetGain.connect(this.masterGain);

    // Pre-generate 2.5 seconds of white noise
    const bufferSize = Math.floor(this.ctx.sampleRate * 2.5);
    this.noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    // 1. Tangara GTO Chopper stepped harmonic pair + deep electric motor rumble
    this.chopperOsc1 = this.ctx.createOscillator();
    this.chopperOsc2 = this.ctx.createOscillator();
    this.rumbleOsc = this.ctx.createOscillator();

    this.chopperOsc1.type = 'sawtooth';
    this.chopperOsc2.type = 'triangle';
    this.rumbleOsc.type = 'sine';

    this.chopperOsc1.frequency.value = 200;
    this.chopperOsc2.frequency.value = 400;
    this.rumbleOsc.frequency.value = 55;

    this.chopperFilter = this.ctx.createBiquadFilter();
    this.chopperFilter.type = 'bandpass';
    this.chopperFilter.frequency.value = 520;
    this.chopperFilter.Q.value = 4.2;

    this.chopperGain = this.ctx.createGain();
    this.chopperGain.gain.value = 0.0001;

    this.rumbleGain = this.ctx.createGain();
    this.rumbleGain.gain.value = 0.0001;

    this.chopperOsc1.connect(this.chopperFilter);
    this.chopperOsc2.connect(this.chopperFilter);
    this.chopperFilter.connect(this.chopperGain);
    this.chopperGain.connect(this.masterGain);

    this.rumbleOsc.connect(this.rumbleGain);
    this.rumbleGain.connect(this.masterGain);

    this.chopperOsc1.start();
    this.chopperOsc2.start();
    this.rumbleOsc.start();

    // 2. Looping heavy brake-shoe friction rumble (filtered noise, gated by braking & speed)
    const frictionSrc = this.ctx.createBufferSource();
    frictionSrc.buffer = this.noiseBuffer;
    frictionSrc.loop = true;

    this.brakeFrictionFilter = this.ctx.createBiquadFilter();
    this.brakeFrictionFilter.type = 'bandpass';
    this.brakeFrictionFilter.frequency.value = 420;
    this.brakeFrictionFilter.Q.value = 1.8;

    this.brakeFrictionGain = this.ctx.createGain();
    this.brakeFrictionGain.gain.value = 0.0001;

    frictionSrc.connect(this.brakeFrictionFilter);
    this.brakeFrictionFilter.connect(this.brakeFrictionGain);
    this.brakeFrictionGain.connect(this.masterGain);
    frictionSrc.start();

    this.initialized = true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.38, this.ctx.currentTime, 0.04);
    }
  }

  /**
   * Update continuous traction motor whine & brake-shoe friction.
   * Tangara GTO chopper uses distinctive stepped harmonic transitions (200 -> 400 -> 800 Hz).
   */
  updateMotor(speedKmh, notch, isChopper = true) {
    if (!this.initialized || !this.ctx || !this.chopperOsc1) return;
    const now = this.ctx.currentTime;
    const v = Math.max(0, speedKmh);
    const isPowering = notch > 0;
    const isBraking = notch < 0;

    if ((isPowering || (isBraking && v > 10)) && v > 0.3) {
      let f1 = 200;
      let f2 = 400;

      if (isChopper) {
        // Stepped GTO thyristor chopper musical gears: 200 -> 400 -> 800 Hz
        if (v < 18) {
          f1 = 200 + (v / 18) * 65;
          f2 = f1 * 2.0;
        } else if (v < 42) {
          f1 = 360 + ((v - 18) / 24) * 140;
          f2 = f1 * 1.5;
        } else {
          f1 = 560 + Math.min(280, (v - 42) * 3.8);
          f2 = f1 * 1.25;
        }
      } else {
        // Modern IGBT VVVF smooth musical ascent (Waratah / Mariyung / Urbos 3)
        f1 = 180 + v * 5.6;
        f2 = f1 * 1.5;
      }

      const rumbleFreq = 55 + Math.min(55, v * 0.65);
      const targetWhine = isPowering
        ? Math.min(0.16, 0.04 + notch * 0.028)
        : Math.min(0.09, 0.03 + Math.abs(notch) * 0.018);
      const targetRumble = isPowering
        ? Math.min(0.22, 0.07 + notch * 0.035)
        : Math.min(0.12, 0.04 + Math.abs(notch) * 0.02);

      this.chopperOsc1.frequency.setTargetAtTime(f1, now, 0.07);
      this.chopperOsc2.frequency.setTargetAtTime(f2, now, 0.07);
      this.chopperFilter.frequency.setTargetAtTime(Math.min(1800, f2 * 1.2), now, 0.08);
      this.chopperGain.gain.setTargetAtTime(targetWhine, now, 0.09);

      this.rumbleOsc.frequency.setTargetAtTime(rumbleFreq, now, 0.09);
      this.rumbleGain.gain.setTargetAtTime(targetRumble, now, 0.1);
    } else if (v > 4) {
      // Low electric rolling hum while coasting
      this.chopperOsc1.frequency.setTargetAtTime(160 + v * 2.4, now, 0.12);
      this.chopperOsc2.frequency.setTargetAtTime(320 + v * 3.0, now, 0.12);
      this.chopperGain.gain.setTargetAtTime(0.015, now, 0.14);
      this.rumbleOsc.frequency.setTargetAtTime(52 + Math.min(40, v * 0.45), now, 0.12);
      this.rumbleGain.gain.setTargetAtTime(0.055, now, 0.14);
    } else {
      this.chopperGain.gain.setTargetAtTime(0.0001, now, 0.1);
      this.rumbleGain.gain.setTargetAtTime(0.0001, now, 0.1);
    }

    // Heavy brake-shoe friction rumble when braking at speed (no car squeal!)
    if (this.brakeFrictionGain && this.brakeFrictionFilter) {
      if (isBraking && v > 2) {
        const brakeIntensity = Math.min(0.22, Math.abs(notch) * 0.065) * Math.min(1, v / 25);
        this.brakeFrictionFilter.frequency.setTargetAtTime(260 + v * 4.5, now, 0.08);
        this.brakeFrictionGain.gain.setTargetAtTime(brakeIntensity, now, 0.08);
      } else {
        this.brakeFrictionGain.gain.setTargetAtTime(0.0001, now, 0.09);
      }
    }
  }

  /**
   * Steel wheel-on-rail joint rhythm (ba-dum... ba-dum).
   * Called each time bogies cross a rail joint; spacing tightens with speed.
   */
  playTrackJointClack(speedKmh) {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    if (speedKmh < 6) return;

    const now = this.ctx.currentTime;
    const bogieGapSec = Math.max(0.075, Math.min(0.24, 2.4 / Math.max(2, speedKmh / 3.6)));
    const vol = Math.min(0.26, 0.06 + (speedKmh / 100) * 0.2);

    [0, bogieGapSec].forEach((offset, idx) => {
      const t = now + offset;

      // Low steel thud
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(idx === 0 ? 118 : 104, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.055);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.07);

      // Metallic rail click transient
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(idx === 0 ? 1450 : 1280, t);
      bp.Q.value = 3.0;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(vol * 0.55, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(this.masterGain);
      noise.start(t);
      noise.stop(t + 0.045);
    });
  }

  /** Mechanical heavy controller notch clunk */
  playClunk(heavy = false) {
    this.init();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(heavy ? 115 : 175, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.065);

    gain.gain.setValueAtTime(heavy ? 0.52 : 0.3, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  /** Pneumatic compressed-air brake application hiss */
  playAirBrakeHiss(duration = 0.45, intensity = 0.34) {
    this.init();
    if (!this.ctx || !this.noiseBuffer || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.Q.value = 1.1;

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

  /** Sharp pneumatic air-release psshhh when releasing brakes from a stop */
  playAirBrakeRelease() {
    this.init();
    if (!this.ctx || !this.noiseBuffer || !this.masterGain) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(2800, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.42, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);

    src.connect(hp);
    hp.connect(gain);
    gain.connect(this.masterGain);

    src.start(now);
    src.stop(now + 0.55);
  }

  /** Crisp metallic Guard Two-Bell (ding-ding: 1200 Hz + 1600 Hz bell harmonics) */
  playGuardTwoBell() {
    this.init();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    [0, 0.27].forEach((offset) => {
      const t = now + offset;
      const partials = [
        { freq: 1200, amp: 0.34, decay: 0.55 },
        { freq: 1600, amp: 0.24, decay: 0.45 },
        { freq: 2420, amp: 0.11, decay: 0.32 },
      ];
      partials.forEach(({ freq, amp, decay }) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(amp, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + decay);

        osc.connect(gain);
        gain.connect(this.masterGain);
        if (this.reverbSend) gain.connect(this.reverbSend);
        osc.start(t);
        osc.stop(t + decay + 0.03);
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
    osc.frequency.setValueAtTime(urgent ? 1080 : 880, now);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  /** Deep resonant dual-chime Sydney Trains air horn (311 Hz + 370 Hz with reverb) */
  playTwoToneHorn(isTram = false) {
    this.init();
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    if (isTram) {
      // Urbos 3 tram warning gong
      [0, 0.22].forEach((offset) => {
        const t = now + offset;
        [780, 1560].forEach((freq, idx) => {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, t);
          gain.gain.setValueAtTime(idx === 0 ? 0.34 : 0.14, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
          osc.connect(gain);
          gain.connect(this.masterGain);
          osc.start(t);
          osc.stop(t + 0.4);
        });
      });
      return;
    }

    // Authentic deep brassy Sydney suburban twin-tone air horn (Eb4 311 Hz + F#4 370 Hz)
    const freqs = [311.13, 369.99];
    freqs.forEach((f) => {
      const osc = this.ctx.createOscillator();
      const sub = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'sawtooth';
      sub.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      sub.frequency.setValueAtTime(f * 0.5, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(980, now);
      filter.Q.value = 1.6;

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.26, now + 0.05);
      gain.gain.setValueAtTime(0.25, now + 0.52);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.78);

      osc.connect(filter);
      sub.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      if (this.reverbSend) gain.connect(this.reverbSend);

      osc.start(now);
      sub.start(now);
      osc.stop(now + 0.8);
      sub.stop(now + 0.8);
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
