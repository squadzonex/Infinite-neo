// 100% Pure Web Audio API Procedural Ambience, Combat Weapons, Hitmarkers, Pickups, Radio Stations, Siren & Vehicle Engines

export type VehicleAudioClass = 'interceptor' | 'tank' | 'bike' | null;
export type RadioStationId = 0 | 1 | 2 | 3;

export interface RadioStationDef {
  id: RadioStationId;
  name: string;
  genre: string;
  bpm: number;
  color: string;
}

export const RADIO_STATIONS: RadioStationDef[] = [
  { id: 0, name: 'Radio Off', genre: 'Silent', bpm: 0, color: '#94a3b8' },
  { id: 1, name: 'Night Drive FM', genre: 'Synthwave', bpm: 112, color: '#e879f9' },
  { id: 2, name: 'Street Beats 99', genre: 'Hip-Hop', bpm: 94, color: '#facc15' },
  { id: 3, name: 'Electro City', genre: 'EDM', bpm: 126, color: '#38bdf8' },
];

export class ProceduralAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Continuous Vehicle Engine Loop Nodes
  private engGain: GainNode | null = null;
  private engOsc1: OscillatorNode | null = null;
  private engOsc2: OscillatorNode | null = null;
  private engFilter: BiquadFilterNode | null = null;
  private activeVehicleAudio: VehicleAudioClass = null;

  // Procedural In-Vehicle Radio Sequencer
  private radioStation: RadioStationId = 0;
  private radioStep = 0;
  private radioAccum = 0;

  // Procedural Police Siren Oscillator (active during Wanted chase)
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private sirenPhase = 0;

  private initialized = false;
  private muted = false;

  public init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.72;
    this.masterGain.connect(this.ctx.destination);

    // 1. Synthesize 4-second stereo Pink Noise buffer
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 4;
    this.noiseBuffer = this.ctx.createBuffer(2, length, sampleRate);

    for (let ch = 0; ch < 2; ch++) {
      const data = this.noiseBuffer.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.085;
        b6 = white * 0.115926;
        data[i] = Math.max(-1, Math.min(1, pink));
      }
    }

    // 2. Futuristic Metropolis Low Drone
    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.12;
    this.droneGain.connect(this.masterGain);

    const droneFilter = this.ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 165;
    droneFilter.Q.value = 2.2;
    droneFilter.connect(this.droneGain);

    const osc1 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.value = 55;
    const osc1Gain = this.ctx.createGain();
    osc1Gain.gain.value = 0.35;
    osc1.connect(osc1Gain);
    osc1Gain.connect(droneFilter);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 82.41;
    const osc2Gain = this.ctx.createGain();
    osc2Gain.gain.value = 0.45;
    osc2.connect(osc2Gain);
    osc2Gain.connect(droneFilter);

    const lfo = this.ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 0.09;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 48;
    lfo.connect(lfoGain);
    lfoGain.connect(droneFilter.frequency);

    osc1.start();
    osc2.start();
    lfo.start();

    // 3. Pilotable Vehicle Engine Synthesizer (muted until entering vehicle)
    this.engGain = this.ctx.createGain();
    this.engGain.gain.value = 0;
    this.engGain.connect(this.masterGain);

    this.engFilter = this.ctx.createBiquadFilter();
    this.engFilter.type = 'lowpass';
    this.engFilter.frequency.value = 240;
    this.engFilter.Q.value = 3.0;
    this.engFilter.connect(this.engGain);

    this.engOsc1 = this.ctx.createOscillator();
    this.engOsc1.type = 'sawtooth';
    this.engOsc1.frequency.value = 65;
    const e1g = this.ctx.createGain();
    e1g.gain.value = 0.5;
    this.engOsc1.connect(e1g);
    e1g.connect(this.engFilter);

    this.engOsc2 = this.ctx.createOscillator();
    this.engOsc2.type = 'triangle';
    this.engOsc2.frequency.value = 130;
    const e2g = this.ctx.createGain();
    e2g.gain.value = 0.4;
    this.engOsc2.connect(e2g);
    e2g.connect(this.engFilter);

    this.engOsc1.start();
    this.engOsc2.start();

    // 4. Distant Police Siren (muted until Wanted Level >= 1)
    this.sirenGain = this.ctx.createGain();
    this.sirenGain.gain.value = 0;
    this.sirenGain.connect(this.masterGain);

    const sirenFilter = this.ctx.createBiquadFilter();
    sirenFilter.type = 'bandpass';
    sirenFilter.frequency.value = 900;
    sirenFilter.Q.value = 2.0;
    sirenFilter.connect(this.sirenGain);

    this.sirenOsc = this.ctx.createOscillator();
    this.sirenOsc.type = 'triangle';
    this.sirenOsc.frequency.value = 640;
    this.sirenOsc.connect(sirenFilter);
    this.sirenOsc.start();

    this.initialized = true;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.08);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setRadioStation(station: RadioStationId) {
    this.radioStation = station;
    this.radioStep = 0;
    this.radioAccum = 0;
  }

  public getRadioStation(): RadioStationId {
    return this.radioStation;
  }

  public updateAtmosphereAudio(delta: number, wantedStars: number, evading: boolean, inVehicle: boolean) {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;

    // 1. Police Siren subtle wail when wanted
    if (this.sirenGain && this.sirenOsc) {
      if (wantedStars > 0 && !this.muted && this.ctx.state === 'running') {
        this.sirenPhase += delta * (evading ? 1.8 : 3.2);
        const freq = 620 + Math.sin(this.sirenPhase) * 240;
        const vol = evading ? 0.024 : Math.min(0.068, 0.032 + wantedStars * 0.007);
        this.sirenOsc.frequency.setTargetAtTime(freq, t, 0.06);
        this.sirenGain.gain.setTargetAtTime(vol, t, 0.14);
      } else {
        this.sirenGain.gain.setTargetAtTime(0, t, 0.2);
      }
    }

    // 2. Procedural In-Vehicle Radio Sequencer
    if (inVehicle && this.radioStation !== 0 && this.canPlay()) {
      const def = RADIO_STATIONS[this.radioStation];
      const stepSec = 60 / def.bpm / 4; // 16th-note pulse
      this.radioAccum += delta;
      if (this.radioAccum >= stepSec) {
        this.radioAccum -= stepSec;
        this.playRadioStep(this.radioStation, this.radioStep);
        this.radioStep = (this.radioStep + 1) % 16;
      }
    }
  }

  private playRadioStep(station: RadioStationId, step: number) {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;

    const playKick = (gainVal: number, startFreq = 135) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(startFreq, t);
      osc.frequency.exponentialRampToValueAtTime(38, t + 0.14);
      g.gain.setValueAtTime(gainVal, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.17);
    };

    const playHat = (gainVal: number) => {
      if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 6200;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gainVal, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.masterGain);
      src.start(t);
      src.stop(t + 0.055);
    };

    const playNote = (freq: number, wave: OscillatorType, gainVal: number, dur: number, lpFreq = 1400) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const flt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, t);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(lpFreq, t);
      g.gain.setValueAtTime(gainVal, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(flt);
      flt.connect(g);
      g.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + dur + 0.01);
    };

    if (station === 1) {
      // Night Drive FM — Synthwave
      const bass = [55, 55, 55, 55, 65.4, 65.4, 73.4, 73.4];
      const arp = [220, 261.6, 329.6, 392, 329.6, 261.6, 293.7, 349.2];
      if (step % 4 === 0) playKick(0.11, 128);
      if (step % 4 === 2) playHat(0.045);
      if (step % 2 === 0) playNote(bass[(step >> 1) % bass.length], 'sawtooth', 0.055, 0.22, 420);
      playNote(arp[step % arp.length], 'triangle', 0.032, 0.14, 1800);
    } else if (station === 2) {
      // Street Beats 99 — Hip-Hop Groove
      const sub = [49, 0, 0, 49, 0, 0, 58.3, 0, 49, 0, 65.4, 0, 55, 0, 0, 0];
      if (step === 0 || step === 6 || step === 10) playKick(0.14, 118);
      if (step === 4 || step === 12) playHat(0.09);
      else if (step % 2 === 0) playHat(0.035);
      if (sub[step] > 0) playNote(sub[step], 'triangle', 0.09, 0.28, 320);
    } else if (station === 3) {
      // Electro City — Driving House/EDM
      const stab = [110, 0, 110, 130.8, 0, 110, 146.8, 0, 110, 0, 130.8, 164.8, 0, 146.8, 130.8, 0];
      if (step % 4 === 0) playKick(0.13, 145);
      if (step % 4 === 2) playHat(0.055);
      if (stab[step] > 0) playNote(stab[step], 'sawtooth', 0.052, 0.13, 1150);
    }
  }

  public updateVehicleEngine(vehicleClass: VehicleAudioClass, speedNorm: number, boosting: boolean) {
    if (!this.ctx || !this.engGain || !this.engOsc1 || !this.engOsc2 || !this.engFilter) return;
    const t = this.ctx.currentTime;

    if (!vehicleClass) {
      if (this.activeVehicleAudio !== null) {
        this.activeVehicleAudio = null;
        this.engGain.gain.setTargetAtTime(0, t, 0.12);
      }
      return;
    }

    this.activeVehicleAudio = vehicleClass;
    const s = Math.max(0, Math.min(1.5, speedNorm));
    const boostMult = boosting ? 1.32 : 1.0;

    if (vehicleClass === 'interceptor') {
      this.engOsc1.type = 'sawtooth';
      this.engOsc2.type = 'sine';
      this.engOsc1.frequency.setTargetAtTime((82 + s * 115) * boostMult, t, 0.08);
      this.engOsc2.frequency.setTargetAtTime((240 + s * 320) * boostMult, t, 0.08);
      this.engFilter.frequency.setTargetAtTime(340 + s * 620, t, 0.08);
      this.engGain.gain.setTargetAtTime(0.11 + s * 0.06, t, 0.1);
    } else if (vehicleClass === 'tank') {
      this.engOsc1.type = 'sawtooth';
      this.engOsc2.type = 'square';
      this.engOsc1.frequency.setTargetAtTime((36 + s * 32) * boostMult, t, 0.1);
      this.engOsc2.frequency.setTargetAtTime((54 + s * 46) * boostMult, t, 0.1);
      this.engFilter.frequency.setTargetAtTime(140 + s * 180, t, 0.1);
      this.engGain.gain.setTargetAtTime(0.15 + s * 0.07, t, 0.12);
    } else {
      this.engOsc1.type = 'triangle';
      this.engOsc2.type = 'sawtooth';
      this.engOsc1.frequency.setTargetAtTime((135 + s * 185) * boostMult, t, 0.06);
      this.engOsc2.frequency.setTargetAtTime((270 + s * 370) * boostMult, t, 0.06);
      this.engFilter.frequency.setTargetAtTime(480 + s * 780, t, 0.06);
      this.engGain.gain.setTargetAtTime(0.1 + s * 0.06, t, 0.08);
    }
  }

  private canPlay(): boolean {
    return !!this.ctx && !!this.masterGain && !this.muted && this.ctx.state === 'running';
  }

  public playWeaponFire(weaponId: 0 | 1 | 2 | 3) {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;

    if (weaponId === 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(920, t);
      osc.frequency.exponentialRampToValueAtTime(160, t + 0.09);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.11);
    } else if (weaponId === 1) {
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const flt = this.ctx.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(1850, t);
        flt.frequency.exponentialRampToValueAtTime(220, t + 0.22);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.45, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.23);
        src.connect(flt);
        flt.connect(g);
        g.connect(this.masterGain);
        src.start(t);
        src.stop(t + 0.24);
      }
      const osc = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(160, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.18);
      og.gain.setValueAtTime(0.32, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
      osc.connect(og);
      og.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.2);
    } else if (weaponId === 2) {
      const osc = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1600, t);
      osc.frequency.exponentialRampToValueAtTime(65, t + 0.36);
      og.gain.setValueAtTime(0.28, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      osc.connect(og);
      og.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.4);

      const chime = this.ctx.createOscillator();
      const cg = this.ctx.createGain();
      chime.type = 'sine';
      chime.frequency.setValueAtTime(2200, t);
      chime.frequency.exponentialRampToValueAtTime(880, t + 0.24);
      cg.gain.setValueAtTime(0.14, t);
      cg.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      chime.connect(cg);
      cg.connect(this.masterGain);
      chime.start(t);
      chime.stop(t + 0.28);
    } else {
      const osc = this.ctx.createOscillator();
      const og = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(280, t);
      osc.frequency.exponentialRampToValueAtTime(52, t + 0.26);
      og.gain.setValueAtTime(0.34, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(og);
      og.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.3);
    }
  }

  public playHitmarker(kill = false) {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = kill ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(kill ? 1480 : 1920, t);
    osc.frequency.exponentialRampToValueAtTime(kill ? 2260 : 1200, t + (kill ? 0.1 : 0.04));
    g.gain.setValueAtTime(kill ? 0.22 : 0.14, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (kill ? 0.12 : 0.045));
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + (kill ? 0.13 : 0.05));
  }

  public playExplosion(scale = 1.0) {
    if (!this.canPlay() || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const dur = 0.52 * scale;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(620, t);
    lp.frequency.exponentialRampToValueAtTime(55, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(Math.min(0.6, 0.42 * scale), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  public playEmpBurst() {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1100, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.55);
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.58);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.6);
  }

  public playPickup(isHealth: boolean) {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const notes = isHealth ? [523.25, 659.25, 783.99] : [440, 659.25, 880];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const st = t + i * 0.055;
      osc.frequency.setValueAtTime(freq, st);
      g.gain.setValueAtTime(0.14, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.16);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(st);
      osc.stop(st + 0.18);
    });
  }

  public playCashChime() {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    [987.77, 1318.51].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const st = t + i * 0.07;
      osc.frequency.setValueAtTime(freq, st);
      g.gain.setValueAtTime(0.15, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.2);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(st);
      osc.stop(st + 0.22);
    });
  }

  public playSpecialTrigger() {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(110, t + 0.35);
    g.gain.setValueAtTime(0.24, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.4);
  }

  public playPlayerHit() {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.15);
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  public playMeleePunch() {
    if (!this.canPlay() || !this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    // Snappy air whoosh
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(750, t);
      bp.frequency.exponentialRampToValueAtTime(220, t + 0.14);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.24, t);
      ng.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(this.masterGain);
      src.start(t);
      src.stop(t + 0.17);
    }
    // Deep impact thud
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.32, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  public dispose() {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.initialized = false;
  }
}
