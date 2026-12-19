/**
 * Dynamic Adaptive Web Audio Music, Spatial Ambience & Combat SFX Engine.
 *
 * Zero external audio assets — synthesizes medieval harp/kalimba peace phrases,
 * rising tribal war drums & brass horn swells during combat, river/hearth spatial
 * ambience, and cinematic low-pass muffling during Sword-Clash slow-mo parries.
 *
 * Strictly skips queuing oscillators when AudioContext is missing or not 'running'.
 */

import { RIVER_Y, wrapDX } from './constants.js';

const VALID_SFX = new Set(['ring', 'bow', 'sword', 'horn', 'kalimba', 'parry', 'earth', 'wave', 'blink']);

export class TribalAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.masterFilter = null;
    this.musicEnabled = true;
    this.muted = false;
    this.combatIntensity = 0; // 0 = peaceful, 1 = intense battle / boss clash
    this._beatTimer = 0;
    this._stepIdx = 0;
    this._ambienceTimer = 0;
    this._lastFilterHz = 18000;
  }

  _init() {
    if (!this.ctx) {
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended' && typeof this.ctx.resume === 'function') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && this.ctx.state === 'running' && !this.masterGain) {
      this._setupMasterBus();
    }
  }

  _setupMasterBus() {
    if (!this.ctx) return;
    try {
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 1;
      if (typeof this.ctx.createBiquadFilter === 'function') {
        this.masterFilter = this.ctx.createBiquadFilter();
        this.masterFilter.type = 'lowpass';
        this.masterFilter.frequency.value = 18000;
        this.masterGain.connect(this.masterFilter);
        this.masterFilter.connect(this.ctx.destination);
      } else {
        this.masterGain.connect(this.ctx.destination);
      }
    } catch (_e) {
      this.masterGain = null;
      this.masterFilter = null;
    }
  }

  _getOutNode() {
    return this.masterGain || (this.ctx ? this.ctx.destination : null);
  }

  toggleMusic() {
    this.musicEnabled = !this.musicEnabled;
    return this.musicEnabled;
  }

  setMuted(flag) {
    this.muted = Boolean(flag);
    if (this.masterGain && this.ctx && this.ctx.state === 'running') {
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : 1, this.ctx.currentTime);
    }
  }

  play(kind) {
    try {
      if (!VALID_SFX.has(kind)) return;
      this._init();
      if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
      const now = this.ctx.currentTime;
      const out = this._getOutNode();
      if (!out) return;

      if (kind === 'parry') {
        // Metallic dual-overtone anime sword-clash clang!
        for (const [f0, f1, amp] of [[1180, 620, 0.06], [1760, 910, 0.04]]) {
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(f0, now);
          osc.frequency.exponentialRampToValueAtTime(f1, now + 0.24);
          gain.gain.setValueAtTime(amp, now);
          gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
          osc.connect(gain);
          gain.connect(out);
          osc.start(now);
          osc.stop(now + 0.27);
        }
        return;
      }

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.connect(gain);
      gain.connect(out);

      if (kind === 'ring') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.22);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.start(now);
        osc.stop(now + 0.25);
      } else if (kind === 'bow') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(140, now + 0.11);
        gain.gain.setValueAtTime(0.04, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.start(now);
        osc.stop(now + 0.13);
      } else if (kind === 'sword') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(250, now);
        osc.frequency.exponentialRampToValueAtTime(95, now + 0.09);
        gain.gain.setValueAtTime(0.035, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.10);
        osc.start(now);
        osc.stop(now + 0.11);
      } else if (kind === 'horn') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(146, now);
        osc.frequency.exponentialRampToValueAtTime(220, now + 0.30);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
        osc.start(now);
        osc.stop(now + 0.33);
      } else if (kind === 'earth') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(98, now);
        osc.frequency.exponentialRampToValueAtTime(38, now + 0.34);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
        osc.start(now);
        osc.stop(now + 0.37);
      } else if (kind === 'wave') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(210, now);
        osc.frequency.exponentialRampToValueAtTime(420, now + 0.14);
        osc.frequency.exponentialRampToValueAtTime(120, now + 0.34);
        gain.gain.setValueAtTime(0.055, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
        osc.start(now);
        osc.stop(now + 0.37);
      } else if (kind === 'blink') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(420, now);
        osc.frequency.exponentialRampToValueAtTime(1260, now + 0.14);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        osc.start(now);
        osc.stop(now + 0.17);
      } else if (kind === 'kalimba') {
        const notes = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3];
        osc.type = 'sine';
        osc.frequency.setValueAtTime(notes[Math.floor(Math.random() * notes.length)], now);
        gain.gain.setValueAtTime(0.035, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.start(now);
        osc.stop(now + 0.30);
      }
    } catch (_e) {}
  }

  /**
   * Step the adaptive soundtrack, spatial ambience, and slow-mo audio low-pass filter.
   * Safe no-op whenever AudioContext is not running or musicEnabled === false.
   */
  updateAdaptiveAudio(game, dt) {
    if (!game) return;
    const safeDt = Math.min(0.05, Math.max(0.001, dt || 0.016));

    // Measure live combat intensity near camera (fighting units, active raids, nearby World Boss)
    let activeFighters = 0;
    let bossNear = false;
    const camX = game.cam?.x || 820;
    const camY = game.cam?.y || 2320;
    if (Array.isArray(game.villagers)) {
      for (let i = 0; i < game.villagers.length; i++) {
        const u = game.villagers[i];
        if (u && (u.swingAnim || 0) > 0.04 && Math.abs(wrapDX(camX, u.x)) < 750) activeFighters++;
      }
    }
    if (Array.isArray(game.enemies)) {
      for (let i = 0; i < game.enemies.length; i++) {
        const e = game.enemies[i];
        if (!e || (e.hp ?? 0) <= 0) continue;
        if (Math.abs(wrapDX(camX, e.x)) < 700 && Math.abs(e.y - camY) < 500) {
          if (e.isBoss) bossNear = true;
          if ((e.swingAnim || 0) > 0.04) activeFighters++;
        }
      }
    }
    const targetIntensity = Math.min(1, activeFighters * 0.22 + (bossNear ? 0.55 : 0));
    this.combatIntensity += (targetIntensity - this.combatIntensity) * Math.min(1, safeDt * 2.2);

    // Apply low-pass audio muffling during Sword-Clash 0.22x time-dilation slow-mo!
    const ts = game._physicsEngine?.getTimeScale?.() ?? 1.0;
    const wantHz = ts < 0.5 ? 520 : 18000;
    this._lastFilterHz = wantHz;
    if (this.masterFilter && this.ctx && this.ctx.state === 'running') {
      try {
        this.masterFilter.frequency.setTargetAtTime(wantHz, this.ctx.currentTime, 0.04);
      } catch (_e) {}
    }

    if (!this.musicEnabled || this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const out = this._getOutNode();
    if (!out) return;

    // Beat sequencer: gentle pentatonic harp in peace, war drums + brass fifths in battle
    const stepDur = this.combatIntensity > 0.35 ? 0.28 : 0.62;
    this._beatTimer -= safeDt;
    if (this._beatTimer <= 0) {
      this._beatTimer = stepDur;
      const now = this.ctx.currentTime;
      const step = this._stepIdx++;

      if (this.combatIntensity > 0.32) {
        // War Drum pulse on beats 0, 2, 3
        if (step % 4 === 0 || step % 4 === 2 || (step % 4 === 3 && this.combatIntensity > 0.65)) {
          const dOsc = this.ctx.createOscillator();
          const dGain = this.ctx.createGain();
          dOsc.type = 'sine';
          dOsc.frequency.setValueAtTime(step % 4 === 0 ? 115 : 88, now);
          dOsc.frequency.exponentialRampToValueAtTime(42, now + 0.18);
          dGain.gain.setValueAtTime(0.045 * Math.min(1, this.combatIntensity), now);
          dGain.gain.exponentialRampToValueAtTime(0.001, now + 0.20);
          dOsc.connect(dGain);
          dGain.connect(out);
          dOsc.start(now);
          dOsc.stop(now + 0.21);
        }
        // Heroic Brass fifth every 8 beats
        if (step % 8 === 0) {
          const brassNotes = [146.8, 174.6, 196.0, 220.0];
          const freq = brassNotes[(step / 8) % brassNotes.length | 0];
          const bOsc = this.ctx.createOscillator();
          const bGain = this.ctx.createGain();
          bOsc.type = 'sawtooth';
          bOsc.frequency.setValueAtTime(freq, now);
          bGain.gain.setValueAtTime(0.018 * this.combatIntensity, now);
          bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
          bOsc.connect(bGain);
          bGain.connect(out);
          bOsc.start(now);
          bOsc.stop(now + 0.68);
        }
      } else if (step % 2 === 0) {
        // Peaceful D-minor / Dorian medieval harp arpeggio
        const harpScale = [293.66, 329.63, 349.23, 440.0, 523.25, 587.33];
        const freq = harpScale[(step * 3) % harpScale.length];
        const hOsc = this.ctx.createOscillator();
        const hGain = this.ctx.createGain();
        hOsc.type = 'triangle';
        hOsc.frequency.setValueAtTime(freq, now);
        hGain.gain.setValueAtTime(0.016, now);
        hGain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
        hOsc.connect(hGain);
        hGain.connect(out);
        hOsc.start(now);
        hOsc.stop(now + 0.75);
      }
    }

    // Spatial World Ambience: soft river murmur near RIVER_Y or warm forge hum near hearth
    this._ambienceTimer -= safeDt;
    if (this._ambienceTimer <= 0) {
      this._ambienceTimer = 1.6;
      const distRiver = Math.abs(camY - RIVER_Y);
      if (distRiver < 340) {
        const now = this.ctx.currentTime;
        const rOsc = this.ctx.createOscillator();
        const rGain = this.ctx.createGain();
        rOsc.type = 'sine';
        rOsc.frequency.setValueAtTime(160 + Math.random() * 45, now);
        rOsc.frequency.exponentialRampToValueAtTime(110, now + 0.9);
        const prox = 1 - distRiver / 340;
        rGain.gain.setValueAtTime(0.009 * prox, now);
        rGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.95);
        rOsc.connect(rGain);
        rGain.connect(out);
        rOsc.start(now);
        rOsc.stop(now + 0.98);
      }
    }
  }
}
