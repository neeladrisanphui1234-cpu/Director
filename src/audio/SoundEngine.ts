import type { AmbientTailMode, SfxTier } from '../sim/types';

export type AudioPresetId = 'cinematic' | 'combat_heavy' | 'dialogue_focus';

export const SFX_TIER_GAINS: Record<SfxTier, number> = {
  1: 0.65,
  2: 0.28,
  3: 0.12,
};

export function resolveSceneSfxTier(
  archetype: string,
  variant: string,
  customSfx?: string,
): { tier: SfxTier; gain: number; ambientTail: AmbientTailMode } {
  const sfxTag = (customSfx ?? '').trim().toUpperCase().replace(/[\s-]+/g, '_');
  const v = variant.toUpperCase();
  const arch = archetype.toUpperCase();
  const matchKey = sfxTag ? `${sfxTag} ${v}` : v;

  let ambientTail: AmbientTailMode = 'none';
  if (/RAIN|STORM|MONSOON|MEDIC_RAIN|CURFEW|FLEET_STORM/.test(matchKey)) {
    ambientTail = 'rain_storm';
  } else if (/MAYDAY|CRASH|EXPLOSION|WRECKAGE|NUKE|BOOM|BUNKER_BUSTER|DRONE_SWARM|OIL_TANKER|OIL_REFINERY|INFERNO|FIRE_BURN/.test(matchKey)) {
    ambientTail = 'fire_burn';
  }

  let tier: SfxTier = 3;
  if (
    /BOOM|EXPLOSION|BLAST|DETONAT|OBLIT|NUKE|IMPACT|BREACH_COUNTDOWN|MAYDAY|CRASH|TABLE_SLAM|STAMP|OIL_REFINERY|INFERNO|CIWS_INTERCEPT|CITY_CAPTURE_FLAG/.test(matchKey) ||
    v.includes('WRECKAGE')
  ) {
    tier = 1;
  } else if (
    (!/MEDIC_RAIN/.test(v) &&
      (/TANK|ARMOR|CANNON|ARTILLERY|HOWITZER|SHELL|GIMBAL|BARRAGE|XRAY|MISSILE|ROCKET|MLRS|SAM|HYPERSONIC|SILO|ICBM|LAUNCH|DOGFIGHT|FLARE|JET|FIGHTER|CHOPPER|HELO|BLACKHAWK|SIREN|KLAXON|ALARM|AIR_RAID|SHIP|NAVAL|CARRIER|SUB|TORPEDO|BRIDGE|NIGHT_VISION|URBAN_BREACH/.test(
        matchKey,
      ) ||
        arch === 'ARMOR_MOUNTAIN'))
  ) {
    tier = 2;
  }

  return {
    tier,
    gain: SFX_TIER_GAINS[tier],
    ambientTail,
  };
}

export interface SoundEngineOptions {
  context?: BaseAudioContext;
  seed?: number;
  startMuted?: boolean;
  offline?: boolean;
  audioPreset?: AudioPresetId;
}

export interface DuckWindow {
  start: number;
  end: number;
}

export class SoundEngine {
  private static readonly CLICK_RAMP_SEC = 0.003;
  // -1.0 dBTP brickwall ceiling: 10^(-1 / 20) ≈ 0.891250938
  private static readonly BRICKWALL_CEILING = Math.pow(10, -1 / 20);

  private ctx: BaseAudioContext | null = null;
  private isOffline = false;
  private rngState = 0x517cc1b7;

  private dspInput: AudioNode | null = null;
  private sfxBus: GainNode | null = null;
  private sfxSubHpf: BiquadFilterNode | null = null;
  private lowShelf: BiquadFilterNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private softClipper: WaveShaperNode | null = null;
  private sfxDropGain: GainNode | null = null;
  private sfxNoVoBoostGain: GainNode | null = null;
  private sfxDuckGain: GainNode | null = null;
  private noVoSfxBoost = false;

  private voInput: BiquadFilterNode | null = null;
  private voPresence: BiquadFilterNode | null = null;
  private voCompressor: DynamicsCompressorNode | null = null;
  private voGain: GainNode | null = null;

  private masterGain: GainNode | null = null;
  private brickwallLimiter: DynamicsCompressorNode | null = null;
  private brickwallClipper: WaveShaperNode | null = null;
  private streamDest: MediaStreamAudioDestinationNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private duckWindows: Array<{ start: number; end: number; duckDb: number }> = [];
  private muted = true;
  private lastRifleTime = 0;
  private lastHmgTime = 0;
  private lastExplosionTime = 0;
  private lastKlaxonTime = 0;
  private lastPttTime = 0;

  constructor(options: SoundEngineOptions = {}) {
    if (options.seed !== undefined) {
      this.setSeed(options.seed);
    }
    if (options.startMuted !== undefined) {
      this.muted = options.startMuted;
    }
    if (options.context) {
      this.attachContext(options.context, {
        seed: options.seed,
        muted: options.startMuted,
        offline: options.offline,
        audioPreset: options.audioPreset,
      });
    }
  }

  public setSeed(seed: number): void {
    this.rngState = seed >>> 0;
  }

  private nextRand(): number {
    let t = (this.rngState = (this.rngState + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (!mute) {
      this.ensureContext();
    }
    if (this.masterGain && this.ctx) {
      const target = mute ? 0 : this.isOffline ? 0.88 : 0.65;
      if (this.isOffline || typeof this.masterGain.gain.setTargetAtTime !== 'function') {
        this.masterGain.gain.setValueAtTime(target, Math.max(0, this.ctx.currentTime));
      } else {
        this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.025);
      }
    }
  }

  public unlock(): void {
    if (!this.muted) {
      this.ensureContext();
    }
  }

  public getAudioStream(): MediaStream | null {
    if (this.muted || this.isOffline || !this.streamDest) return null;
    return this.streamDest.stream;
  }

  public getContext(): BaseAudioContext | null {
    return this.ctx;
  }

  public attachContext(
    ctx: BaseAudioContext,
    opts?: { seed?: number; muted?: boolean; offline?: boolean; audioPreset?: AudioPresetId },
  ): void {
    if (opts?.seed !== undefined) {
      this.setSeed(opts.seed);
    }
    this.safeDisconnect(
      this.sfxBus,
      this.sfxSubHpf,
      this.lowShelf,
      this.compressor,
      this.softClipper,
      this.sfxDropGain,
      this.sfxNoVoBoostGain,
      this.sfxDuckGain,
      this.voInput,
      this.voPresence,
      this.voCompressor,
      this.voGain,
      this.masterGain,
      this.brickwallLimiter,
      this.brickwallClipper,
    );
    this.sfxBus = null;
    this.duckWindows = [];
    this.lastRifleTime = 0;
    this.lastHmgTime = 0;
    this.lastExplosionTime = 0;
    this.lastKlaxonTime = 0;
    this.lastPttTime = 0;

    this.ctx = ctx;
    this.isOffline =
      opts?.offline ??
      (typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext);
    this.muted = opts?.muted ?? (this.isOffline ? false : this.muted);
    this.streamDest = null;

    this.initGraph(ctx);
    if (opts?.audioPreset) {
      this.setAudioPreset(opts.audioPreset);
    }
  }

  public setAudioPreset(presetId: AudioPresetId): void {
    if (!this.sfxBus || !this.voGain || !this.compressor || !this.lowShelf || !this.voPresence) return;
    const now = this.ctx ? Math.max(0, this.ctx.currentTime) : 0;
    switch (presetId) {
      case 'combat_heavy':
        this.sfxBus.gain.setValueAtTime(1.25, now);
        this.voGain.gain.setValueAtTime(0.95, now);
        this.lowShelf.gain.setValueAtTime(4.0, now);
        this.voPresence.gain.setValueAtTime(2.0, now);
        this.compressor.threshold.setValueAtTime(-20, now);
        this.compressor.ratio.setValueAtTime(12, now);
        break;
      case 'dialogue_focus':
        this.sfxBus.gain.setValueAtTime(0.8, now);
        this.voGain.gain.setValueAtTime(1.15, now);
        this.lowShelf.gain.setValueAtTime(1.5, now);
        this.voPresence.gain.setValueAtTime(4.5, now);
        this.compressor.threshold.setValueAtTime(-14, now);
        this.compressor.ratio.setValueAtTime(8, now);
        break;
      case 'cinematic':
      default:
        this.sfxBus.gain.setValueAtTime(1.0, now);
        this.voGain.gain.setValueAtTime(1.0, now);
        this.lowShelf.gain.setValueAtTime(2.5, now);
        this.voPresence.gain.setValueAtTime(2.5, now);
        this.compressor.threshold.setValueAtTime(-16, now);
        this.compressor.ratio.setValueAtTime(10, now);
        break;
    }
  }

  private explosionPunch = 1.45;
  private ambientDuckDepthDb = -14;

  public setExplosionPunch(val: number): void {
    this.explosionPunch = Math.max(0.5, Math.min(3.0, val));
  }

  public setAmbientDuckDepth(db: number): void {
    this.ambientDuckDepthDb = Math.max(-24, Math.min(0, db));
  }

  public testExplosion(): void {
    this.unlock();
    this.playExplosion(1.5, 0);
  }

  public testSiren(): void {
    this.unlock();
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      this.playAlarmKlaxon(false, now + i * 0.38);
    }
  }

  public testTank(): void {
    this.unlock();
    this.playTankFire(0);
  }

  public testRocket(): void {
    this.unlock();
    this.playRocketRoar(2.0);
  }

  public setVoVolume(vol: number): void {
    if (!this.voGain) return;
    const now = this.ctx ? Math.max(0, this.ctx.currentTime) : 0;
    this.voGain.gain.setValueAtTime(Math.max(0, Math.min(2, vol)), now);
  }

  public setSfxVolume(vol: number): void {
    if (!this.sfxBus) return;
    const now = this.ctx ? Math.max(0, this.ctx.currentTime) : 0;
    this.sfxBus.gain.setValueAtTime(Math.max(0, Math.min(2, vol)), now);
  }

  public setMasterVolume(vol: number): void {
    if (!this.masterGain) return;
    const now = this.ctx ? Math.max(0, this.ctx.currentTime) : 0;
    this.masterGain.gain.setValueAtTime(Math.max(0, Math.min(2, vol)), now);
  }

  /** Applies +4 dB SFX boost when no VO track is active (live preview or offline render). */
  public setNoVoSfxBoost(enabled: boolean): void {
    this.noVoSfxBoost = enabled;
    if (!this.sfxNoVoBoostGain) return;
    const target = enabled ? Math.pow(10, 4 / 20) : 1.0;
    const now = this.ctx ? Math.max(0, this.ctx.currentTime) : 0;
    if (this.isOffline || typeof this.sfxNoVoBoostGain.gain.setTargetAtTime !== 'function') {
      this.sfxNoVoBoostGain.gain.setValueAtTime(target, now);
    } else {
      this.sfxNoVoBoostGain.gain.setTargetAtTime(target, now, 0.02);
    }
  }

  private createSoftClipperCurve(drive = 1.65): Float32Array<ArrayBuffer> {
    const samples = 2049;
    const buffer = new ArrayBuffer(samples * Float32Array.BYTES_PER_ELEMENT);
    const curve = new Float32Array(buffer);
    const norm = Math.tanh(drive);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / (samples - 1) - 1;
      curve[i] = Math.tanh(x * drive) / norm;
    }
    return curve;
  }

  private createBrickwallCurve(
    ceiling = SoundEngine.BRICKWALL_CEILING,
  ): Float32Array<ArrayBuffer> {
    const samples = 4097;
    const buffer = new ArrayBuffer(samples * Float32Array.BYTES_PER_ELEMENT);
    const curve = new Float32Array(buffer);
    const linearKnee = Math.min(0.84, ceiling * 0.94);
    const headroom = Math.max(0.005, ceiling - linearKnee);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / (samples - 1) - 1;
      const ax = Math.abs(x);
      let mag: number;
      if (ax <= linearKnee) {
        mag = ax;
      } else {
        const excess = ax - linearKnee;
        mag = Math.min(ceiling, linearKnee + headroom * Math.tanh(excess / headroom));
      }
      curve[i] = x < 0 ? -mag : mag;
    }
    return curve;
  }

  private buildDeterministicNoiseBuffer(ctx: BaseAudioContext): AudioBuffer {
    const sampleRate = ctx.sampleRate || 48000;
    const length = Math.max(1, Math.floor(sampleRate * 2.5));
    const buf = ctx.createBuffer(1, length, sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = this.nextRand() * 2 - 1;
    }
    return buf;
  }

  private initGraph(ctx: BaseAudioContext): void {
    // SFX/Music DSP Chain:
    // sfxBus -> sfxSubHpf (32Hz) -> lowShelf (+2.5dB @ 70Hz) -> compressor -> softClipper -> sfxDropGain -> sfxDuckGain -> masterGain
    this.sfxSubHpf = ctx.createBiquadFilter();
    this.sfxSubHpf.type = 'highpass';
    this.sfxSubHpf.frequency.value = 32;

    this.lowShelf = ctx.createBiquadFilter();
    this.lowShelf.type = 'lowshelf';
    this.lowShelf.frequency.value = 70;
    this.lowShelf.gain.value = 2.5;

    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -16;
    this.compressor.knee.value = 12;
    this.compressor.ratio.value = 10;
    this.compressor.attack.value = 0.0015;
    this.compressor.release.value = 0.14;

    this.softClipper = ctx.createWaveShaper();
    this.softClipper.curve = this.createSoftClipperCurve(1.65);
    this.softClipper.oversample = '2x';

    this.sfxDropGain = ctx.createGain();
    this.sfxDropGain.gain.value = 1.0;

    this.sfxNoVoBoostGain = ctx.createGain();
    this.sfxNoVoBoostGain.gain.value = this.noVoSfxBoost ? Math.pow(10, 4 / 20) : 1.0;

    this.sfxDuckGain = ctx.createGain();
    this.sfxDuckGain.gain.value = 1.0;

    // Voiceover Bus (bypasses sfxDropGain & sfxDuckGain so VO stays crystal clear):
    // voInput (highpass @ 85Hz) -> voPresence (+2.5dB @ 3.2kHz) -> voCompressor -> voGain -> masterGain
    this.voInput = ctx.createBiquadFilter();
    this.voInput.type = 'highpass';
    this.voInput.frequency.value = 85;

    this.voPresence = ctx.createBiquadFilter();
    this.voPresence.type = 'peaking';
    this.voPresence.frequency.value = 3200;
    this.voPresence.Q.value = 1.1;
    this.voPresence.gain.value = 2.5;

    this.voCompressor = ctx.createDynamicsCompressor();
    this.voCompressor.threshold.value = -18;
    this.voCompressor.knee.value = 6;
    this.voCompressor.ratio.value = 4;
    this.voCompressor.attack.value = 0.005;
    this.voCompressor.release.value = 0.08;

    this.voGain = ctx.createGain();
    this.voGain.gain.value = 1.0;

    // Master Mix -> -1 dBTP Brickwall Limiter -> destination
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.isOffline ? 0.88 : 0.65;

    this.brickwallLimiter = ctx.createDynamicsCompressor();
    this.brickwallLimiter.threshold.value = -1.5;
    this.brickwallLimiter.knee.value = 0;
    this.brickwallLimiter.ratio.value = 20;
    this.brickwallLimiter.attack.value = 0.0005;
    this.brickwallLimiter.release.value = 0.045;

    this.brickwallClipper = ctx.createWaveShaper();
    this.brickwallClipper.curve = this.createBrickwallCurve();
    this.brickwallClipper.oversample = '4x';

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 1.0;

    this.sfxBus.connect(this.sfxSubHpf);
    this.sfxSubHpf.connect(this.lowShelf);
    this.lowShelf.connect(this.compressor);
    this.compressor.connect(this.softClipper);
    this.softClipper.connect(this.sfxDropGain);
    this.sfxDropGain.connect(this.sfxNoVoBoostGain);
    this.sfxNoVoBoostGain.connect(this.sfxDuckGain);
    this.sfxDuckGain.connect(this.masterGain);

    this.voInput.connect(this.voPresence);
    this.voPresence.connect(this.voCompressor);
    this.voCompressor.connect(this.voGain);
    this.voGain.connect(this.masterGain);

    this.masterGain.connect(this.brickwallLimiter);
    this.brickwallLimiter.connect(this.brickwallClipper);
    this.brickwallClipper.connect(ctx.destination);

    if (
      !this.isOffline &&
      'createMediaStreamDestination' in ctx &&
      typeof ctx.createMediaStreamDestination === 'function'
    ) {
      const dest = ctx.createMediaStreamDestination();
      this.streamDest = dest;
      this.brickwallClipper.connect(dest);
    }

    this.dspInput = this.sfxBus;
    this.noiseBuffer = this.buildDeterministicNoiseBuffer(ctx);
  }

  /** Instantly terminates all lingering live-preview SFX beds/cues without touching VO or offline export. */
  public stopAllSfx(): void {
    this.lastRifleTime = 0;
    this.lastHmgTime = 0;
    this.lastExplosionTime = 0;
    this.lastKlaxonTime = 0;
    this.lastPttTime = 0;
    if (this.isOffline || !this.ctx || !this.sfxSubHpf) return;
    if (this.sfxDropGain) {
      const now = this.ctx.currentTime;
      this.sfxDropGain.gain.cancelScheduledValues(now);
      this.sfxDropGain.gain.setValueAtTime(1.0, now);
    }
    this.safeDisconnect(this.sfxBus);
    const freshBus = this.ctx.createGain();
    freshBus.gain.value = 1.0;
    freshBus.connect(this.sfxSubHpf);
    this.sfxBus = freshBus;
    this.dspInput = freshBus;
  }

  private ensureContext(): BaseAudioContext | null {
    if (!this.ctx) {
      if (typeof window === 'undefined') return null;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      const liveCtx = new AudioCtx();
      this.ctx = liveCtx;
      this.isOffline = false;
      this.initGraph(liveCtx);
    }
    if (
      !this.isOffline &&
      'resume' in this.ctx &&
      typeof this.ctx.resume === 'function' &&
      this.ctx.state === 'suspended'
    ) {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private resolveTime(ctx: BaseAudioContext, atTime?: number): number {
    if (atTime !== undefined) {
      return this.isOffline ? Math.max(0, atTime) : Math.max(ctx.currentTime, atTime);
    }
    return ctx.currentTime;
  }

  private safeDisconnect(...nodes: Array<AudioNode | null | undefined>): void {
    for (const node of nodes) {
      if (!node) continue;
      try {
        node.disconnect();
      } catch {
        // Ignore already-disconnected nodes
      }
    }
  }

  private createPanner(
    ctx: BaseAudioContext,
    pan: number,
  ): { node: AudioNode; dispose: () => void } {
    if (typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-0.85, Math.min(0.85, pan));
      p.connect(this.dspInput!);
      return {
        node: p,
        dispose: () => this.safeDisconnect(p),
      };
    }
    return {
      node: this.dspInput!,
      dispose: () => {},
    };
  }

  private applyPercussiveEnvelope(
    gainParam: AudioParam,
    startTime: number,
    peakGain: number,
    decaySec: number,
    attackSec = SoundEngine.CLICK_RAMP_SEC,
  ): number {
    const atk = Math.max(SoundEngine.CLICK_RAMP_SEC, attackSec);
    const safePeak = Math.max(0.001, peakGain);
    const tPeak = startTime + atk;
    const tTail = Math.max(tPeak + 0.004, startTime + decaySec);
    const tZero = tTail + SoundEngine.CLICK_RAMP_SEC;
    gainParam.setValueAtTime(0.0001, startTime);
    gainParam.linearRampToValueAtTime(safePeak, tPeak);
    gainParam.exponentialRampToValueAtTime(0.0005, tTail);
    gainParam.linearRampToValueAtTime(0, tZero);
    return tZero;
  }

  private applySustainEnvelope(
    gainParam: AudioParam,
    startTime: number,
    peakGain: number,
    attackSec: number,
    sustainGain: number,
    sustainEnd: number,
    endTime: number,
  ): number {
    const atk = Math.max(SoundEngine.CLICK_RAMP_SEC, attackSec);
    const rel = Math.max(SoundEngine.CLICK_RAMP_SEC, endTime - sustainEnd);
    const safePeak = Math.max(0.001, peakGain);
    const safeSus = Math.max(0.001, sustainGain);
    const tPeak = startTime + atk;
    const tHold = Math.max(tPeak + 0.002, sustainEnd);
    const tTail = Math.max(tHold + 0.002, tHold + Math.max(0.003, rel - SoundEngine.CLICK_RAMP_SEC));
    const tZero = tTail + SoundEngine.CLICK_RAMP_SEC;
    gainParam.setValueAtTime(0.0001, startTime);
    gainParam.linearRampToValueAtTime(safePeak, tPeak);
    gainParam.setValueAtTime(safeSus, tHold);
    gainParam.exponentialRampToValueAtTime(0.0005, tTail);
    gainParam.linearRampToValueAtTime(0, tZero);
    return tZero;
  }

  public scheduleDuckingWindow(
    startTime: number,
    endTime: number,
    opts?: { duckDb?: number; attackSec?: number; releaseSec?: number },
  ): void {
    const start = Math.max(0, startTime);
    const end = Math.max(start + 0.01, endTime);
    const duckDb = opts?.duckDb ?? -8;
    this.duckWindows.push({ start, end, duckDb });
    this.applyVoiceoverDucking(this.duckWindows, opts);
  }

  public applyVoiceoverDucking(
    windows: DuckWindow[],
    opts?: { duckDb?: number; attackSec?: number; releaseSec?: number },
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxDuckGain) return;

    const duckDb = opts?.duckDb ?? -8;
    const duckLinear = Math.pow(10, duckDb / 20);
    const attack = Math.max(SoundEngine.CLICK_RAMP_SEC, opts?.attackSec ?? 0.03);
    const release = Math.max(0.01, opts?.releaseSec ?? 0.18);

    this.duckWindows = windows.map((w) => ({
      start: Math.max(0, w.start),
      end: Math.max(Math.max(0, w.start) + 0.01, w.end),
      duckDb,
    }));

    const sorted = [...this.duckWindows].sort((a, b) => a.start - b.start);
    const merged: Array<{ start: number; end: number }> = [];
    for (const w of sorted) {
      const prev = merged[merged.length - 1];
      if (prev && w.start - prev.end <= attack + release + 0.01) {
        prev.end = Math.max(prev.end, w.end);
      } else {
        merged.push({ start: w.start, end: w.end });
      }
    }

    const baseT = this.isOffline ? 0 : ctx.currentTime;
    const g = this.sfxDuckGain.gain;
    g.cancelScheduledValues(baseT);
    let cursor = baseT;
    g.setValueAtTime(1.0, cursor);

    for (const w of merged) {
      if (w.end <= baseT) continue;
      const tDownStart = Math.max(cursor, w.start - attack);
      const tDuckReached = Math.max(tDownStart + SoundEngine.CLICK_RAMP_SEC, w.start);
      const tHoldEnd = Math.max(tDuckReached, w.end);
      const tUpEnd = tHoldEnd + release;
      if (tDownStart > cursor + 0.0005) {
        g.setValueAtTime(1.0, tDownStart);
      }
      g.linearRampToValueAtTime(duckLinear, tDuckReached);
      g.setValueAtTime(duckLinear, tHoldEnd);
      g.linearRampToValueAtTime(1.0, tUpEnd);
      cursor = tUpEnd;
    }
  }

  public scheduleVoiceover(
    buffer: AudioBuffer,
    atTime: number,
    opts?: { gain?: number; duck?: boolean; duckDb?: number },
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.voInput) return;

    const t0 = this.resolveTime(ctx, atTime);
    const dur = Math.max(0.01, buffer.duration);
    const peak = Math.max(0.01, opts?.gain ?? 1.0);
    const fadeInEnd = Math.min(t0 + SoundEngine.CLICK_RAMP_SEC, t0 + dur * 0.45);
    const fadeOutStart = Math.max(fadeInEnd, t0 + dur - SoundEngine.CLICK_RAMP_SEC);
    const endT = t0 + dur;

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const clipGain = ctx.createGain();
    clipGain.gain.setValueAtTime(0, t0);
    clipGain.gain.linearRampToValueAtTime(peak, fadeInEnd);
    clipGain.gain.setValueAtTime(peak, fadeOutStart);
    clipGain.gain.linearRampToValueAtTime(0, endT);

    src.connect(clipGain);
    clipGain.connect(this.voInput);
    src.onended = () => this.safeDisconnect(src, clipGain);

    src.start(t0);
    src.stop(endT + 0.005);

    if (opts?.duck !== false) {
      this.scheduleDuckingWindow(t0, endT, { duckDb: opts?.duckDb ?? -8 });
    }
  }

  /**
   * Subtle documentary low-end tension bed routed through dspInput so it ducks -8 dB under VO.
   */
  public scheduleTensionBed(startTime: number, duration: number, level = 0.14): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.dspInput || duration <= 0.1) return;

    const t0 = this.resolveTime(ctx, startTime);
    const fadeIn = Math.min(0.08, duration * 0.2);
    const fadeOut = Math.min(0.25, duration * 0.25);
    const susEnd = Math.max(t0 + fadeIn + 0.01, t0 + duration - fadeOut);

    const drone = ctx.createOscillator();
    drone.type = 'sine';
    drone.frequency.setValueAtTime(55, t0);

    const harm = ctx.createOscillator();
    harm.type = 'triangle';
    harm.frequency.setValueAtTime(110, t0);

    const midHarm = ctx.createOscillator();
    midHarm.type = 'triangle';
    midHarm.frequency.setValueAtTime(165, t0);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(340, t0);

    const midGain = ctx.createGain();
    midGain.gain.setValueAtTime(0.32, t0);

    const bus = ctx.createGain();
    const envEnd = this.applySustainEnvelope(
      bus.gain,
      t0,
      level,
      Math.max(SoundEngine.CLICK_RAMP_SEC, fadeIn),
      level,
      susEnd,
      t0 + duration,
    );

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(2.0, t0);
    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(0.28, t0);

    const pulseGate = ctx.createGain();
    pulseGate.gain.setValueAtTime(0.72, t0);
    lfo.connect(lfoGain);
    lfoGain.connect(pulseGate.gain);

    drone.connect(lp);
    harm.connect(lp);
    midHarm.connect(midGain);
    midGain.connect(lp);
    lp.connect(pulseGate);
    pulseGate.connect(bus);
    bus.connect(this.dspInput);

    const stopAt = envEnd + 0.005;
    drone.onended = () =>
      this.safeDisconnect(drone, harm, midHarm, midGain, lp, lfo, lfoGain, pulseGate, bus);
    drone.start(t0);
    harm.start(t0);
    midHarm.start(t0);
    lfo.start(t0);
    drone.stop(stopAt);
    harm.stop(stopAt);
    midHarm.stop(stopAt);
    lfo.stop(stopAt);
  }

  /**
   * Plays an immediate audition SFX cue when tapping or scrolling through Sustain Scenes.
   * Properly awaits suspended AudioContext resumption on user gesture.
   */
  public playSceneTapCue(archetype: string, variant: string, customSfx?: string): void {
    if (this.muted || this.isOffline) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const trigger = () => {
      if (this.muted) return;
      this.stopAllSfx();
      const baseT = Math.max(0, ctx.currentTime + 0.015);
      this.scheduleSceneSfx(archetype, variant, baseT, 1.45, false, customSfx);
    };

    if ('state' in ctx && ctx.state === 'suspended' && 'resume' in ctx && typeof ctx.resume === 'function') {
      void ctx.resume().then(trigger).catch(() => {});
    } else {
      trigger();
    }
  }

  /**
   * Deterministic SFX cue planner for a documentary shot beat on OfflineAudioContext or live AudioContext.
   * Supports explicit `customSfx` cues alongside 3-tier gain balancing (1: 0.65, 2: 0.28, 3: 0.12)
   * so micro-SFX never drowns narration.
   */
  public scheduleSceneSfx(
    archetype: string,
    variant: string,
    startTime: number,
    durationSec: number,
    isBeatOne = false,
    customSfx?: string,
    sfxTierOverride?: SfxTier,
  ): void {
    if (this.muted || durationSec <= 0.1) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.dspInput) return;
    const t0 = Math.max(0, startTime);
    const dur = Math.max(0.5, durationSec);
    const maxOffset = Math.max(0.2, dur - 0.12);
    const sfxTag = (customSfx ?? '').trim().toUpperCase().replace(/[\s-]+/g, '_');
    const v = variant.toUpperCase();
    const arch = archetype.toUpperCase();
    const matchKey = sfxTag ? `${sfxTag} ${v}` : v;

    const resolved = resolveSceneSfxTier(archetype, variant, customSfx);
    const tier = sfxTierOverride ?? resolved.tier;
    const tierGain = SFX_TIER_GAINS[tier] ?? 0.28;

    const prevInput = this.dspInput;
    const tierNode = ctx.createGain();
    tierNode.gain.setValueAtTime(tierGain, t0);
    tierNode.connect(prevInput);
    this.dspInput = tierNode;

    try {
      if (isBeatOne) {
        this.playOrbitLaserPing(true, t0 + 0.04);
        this.playKeyTurnClick(0, t0 + Math.min(0.18, maxOffset));
      }

    if (/MEDIC|HOSPITAL|EVAC|CPR/.test(matchKey)) {
      this.playTensionHeartbeat(3, t0 + Math.min(0.1, maxOffset));
      if (!v.includes('MEDIC_RAIN')) {
        this.playCprThump(t0 + Math.min(dur * 0.45, maxOffset));
      }
      return;
    }

    if (
      /BOOM|EXPLOSION|BLAST|DETONAT|OBLIT|NUKE_IMPACT|IMPACT|BREACH_COUNTDOWN|OIL_REFINERY|INFERNO/.test(matchKey) ||
      v.includes('NUKE') ||
      v.includes('WRECKAGE')
    ) {
      this.playLaunchSlam(t0 + Math.min(0.08, maxOffset));
      const boomAt = v.includes('OIL_REFINERY') ? dur * 0.6 : dur * 0.32;
      this.playExplosion(1.35, 0, t0 + Math.min(boomAt, maxOffset));
      if (dur >= 1.8) {
        const rumbleStart = t0 + Math.min(dur * 0.45, maxOffset);
        const rumbleDur = Math.max(0.18, Math.min(1.4, t0 + dur - 0.04 - rumbleStart));
        this.playMuffledDistantRumble(rumbleDur, rumbleStart);
      }
      return;
    }

    if (v === 'DESTROYER_CIWS_INTERCEPT') {
      this.playNavalKlaxon(t0 + Math.min(0.06, maxOffset));
      this.playHeavyGun(-0.08, t0 + Math.min(dur * 0.25, maxOffset));
      this.playHeavyGun(-0.04, t0 + Math.min(dur * 0.38, maxOffset));
      this.playExplosion(1.22, 0.12, t0 + Math.min(dur * 0.6, maxOffset));
      return;
    }

    if (v === 'CITY_CAPTURE_FLAG_RAISE') {
      this.playRifle(-0.1, t0 + Math.min(dur * 0.2, maxOffset));
      this.playTableSlam(t0 + Math.min(dur * 0.56, maxOffset));
      this.playReloadClick(0, t0 + Math.min(dur * 0.72, maxOffset));
      return;
    }

    if (
      v === 'TROOP_MARCH_MOBILIZATION' ||
      v === 'INFANTRY_BATTALION_MARCH' ||
      v === 'ARMORED_COLUMN_ADVANCE' ||
      v === 'PARATROOPER_PARADE_LOAD' ||
      v === 'AIR_MOBILIZATION' ||
      v === 'MOUNTAIN_TROOP_COLUMN' ||
      v === 'MECH_IFV_CONVOY' ||
      v === 'TANK_COLUMN_ROLLOUT' ||
      v === 'RESERVIST_MOBILIZATION' ||
      (/MARCH|COLUMN|PARADE|RESERVIST/.test(matchKey) && !/FIRE|DUEL|CLASH|AMBUSH|BARRAGE|ARTILLERY|HOWITZER/.test(matchKey))
    ) {
      this.playDieselConvoyRumble(Math.min(2.2, dur * 0.72), t0 + Math.min(0.05, maxOffset));
      const stepPeriod = 0.44;
      for (let st = 0.18; st < Math.min(dur - 0.14, maxOffset); st += stepPeriod) {
        this.playFootstep(t0 + st);
      }
      return;
    }

    if (
      /TANK|ARMOR|CANNON|ARTILLERY|HOWITZER|SHELL|GIMBAL|BARRAGE|XRAY/.test(matchKey) ||
      arch === 'ARMOR_MOUNTAIN'
    ) {
      this.playTankFire(0, t0 + Math.min(dur * 0.22, maxOffset));
      this.playArmorBreachSpark(t0 + Math.min(dur * 0.45, maxOffset));
      this.playExplosion(1.18, 0.1, t0 + Math.min(dur * 0.68, maxOffset));
      return;
    }

    if (
      /MISSILE|ROCKET|MLRS|SAM|HYPERSONIC|SILO|ICBM|LAUNCH|LAUNCHPAD/.test(matchKey)
    ) {
      this.playKeyTurnClick(0, t0 + Math.min(0.06, maxOffset));
      this.playMissileLaunch(0.08, t0 + Math.min(dur * 0.2, maxOffset));
      this.playRocketRoar(Math.min(1.5, dur * 0.55), t0 + Math.min(dur * 0.26, maxOffset));
      if (v.includes('SAM') || v.includes('HYPERSONIC') || sfxTag.includes('INTERCEPT')) {
        this.playExplosion(1.05, -0.08, t0 + Math.min(dur * 0.72, maxOffset));
      }
      return;
    }

    if (
      /DOGFIGHT|FLARE|JET|FIGHTER|FLYPAST|CATAPULT|STEALTH_BAY|REFUEL|AFTERBURNER/.test(matchKey)
    ) {
      this.playJetFlybyWhoosh(Math.min(1.45, dur * 0.58), t0 + Math.min(0.06, maxOffset));
      if (v.includes('FLARE') || sfxTag.includes('FLARE')) {
        this.playFlareHiss(Math.min(1.2, dur * 0.48), t0 + Math.min(dur * 0.24, maxOffset));
      }
      this.playJetMissile(-0.1, t0 + Math.min(dur * 0.38, maxOffset));
      if (dur >= 1.6 && !v.includes('REFUEL')) {
        this.playCockpitWarningBeep(t0 + Math.min(dur * 0.62, maxOffset));
      }
      return;
    }

    if (/CHOPPER|HELO|BLACKHAWK|FAST_ROPE|ROTOR|MAYDAY|EVAC_LAST/.test(matchKey)) {
      this.playDistantRotorMurmur(Math.min(1.6, Math.max(0.4, dur * 0.65)), t0 + Math.min(0.05, maxOffset));
      this.playRadioPTT(0, t0 + Math.min(dur * 0.22, maxOffset));
      if (v.includes('MAYDAY')) {
        this.playMissileLaunch(-0.25, t0 + Math.min(dur * 0.18, maxOffset));
        this.playExplosion(1.18, 0.05, t0 + Math.min(dur * 0.44, maxOffset));
        this.playCockpitWarningBeep(t0 + Math.min(dur * 0.56, maxOffset));
        this.playExplosion(1.38, 0.16, t0 + Math.min(dur * 0.85, maxOffset));
      } else if (sfxTag.includes('ALARM')) {
        this.playCockpitWarningBeep(t0 + Math.min(dur * 0.52, maxOffset));
      }
      return;
    }

    if (/AWACS|RADAR|SWEEP|SAT|ORBIT|CYBER|EW|DRONE|GPS|SPOOF|DEFCON|GPS|SONAR|PING/.test(matchKey)) {
      this.playOrbitLaserPing(true, t0 + Math.min(0.1, maxOffset));
      this.playTelemetryTicks(5, t0 + Math.min(dur * 0.28, maxOffset));
      if (v.includes('DRONE') || sfxTag.includes('DRONE')) {
        this.playDroneBuzzImpact(false, Math.min(1.6, dur * 0.58), t0 + Math.min(dur * 0.24, maxOffset));
      } else {
        this.playDigitalDataBed(Math.min(1.6, dur * 0.6), t0 + Math.min(dur * 0.35, maxOffset));
      }
      return;
    }

    if (/SIREN|KLAXON|ALARM|AIR_RAID|BLACKOUT|CURFEW/.test(matchKey)) {
      this.playAlarmKlaxon(false, t0 + Math.min(0.08, maxOffset));
      if (dur >= 1.2) {
        this.playAlarmKlaxon(false, t0 + Math.min(0.52, maxOffset));
      }
      this.playTensionHeartbeat(2, t0 + Math.min(dur * 0.55, maxOffset));
      return;
    }

    if (/SHIP|NAVAL|CARRIER|BLOCKADE|SUB|TORPEDO|FLEET|AMPHIB|PORT|MARITIME|OIL_TANKER/.test(matchKey)) {
      this.playNavalKlaxon(t0 + Math.min(0.1, maxOffset));
      if (v.includes('SUB') || v.includes('TORPEDO')) {
        this.playOrbitLaserPing(true, t0 + Math.min(dur * 0.35, maxOffset));
        this.playShipHullGroan(Math.min(1.6, dur * 0.55), t0 + Math.min(dur * 0.45, maxOffset));
      } else {
        this.playShipHullCrunch(t0 + Math.min(dur * 0.48, maxOffset));
      }
      return;
    }

    if (/SOLDIER|PATROL|CLASH|SNIPER|INFANTRY|AMBUSH|TRENCH|GUN|RIFLE|SPECOPS|BORDER_PATROL|FROZEN_RIDGE|CHECKPOINT|NIGHT_VISION|URBAN_BREACH/.test(matchKey)) {
      this.playRifle(-0.08, t0 + Math.min(dur * 0.22, maxOffset));
      this.playHeavyGun(0.12, t0 + Math.min(dur * 0.38, maxOffset));
      if (v === 'URBAN_BREACH_CONVOY') {
        this.playExplosion(1.12, 0.08, t0 + Math.min(dur * 0.6, maxOffset));
      } else {
        this.playRifle(0.05, t0 + Math.min(dur * 0.58, maxOffset));
      }
      this.playReloadClick(0, t0 + Math.min(dur * 0.74, maxOffset));
      return;
    }

    if (/MARCH|COLUMN|CONVOY|PARADE|RESERVIST|TRACTOR/.test(matchKey)) {
      this.playDieselConvoyRumble(Math.min(1.8, dur * 0.7), t0 + Math.min(0.06, maxOffset));
      this.playFootstep(t0 + Math.min(dur * 0.35, maxOffset));
      this.playFootstep(t0 + Math.min(dur * 0.62, maxOffset));
      return;
    }

    if (/LIFE_|COOKING|KITCHEN|STEAM|CHAI|TEA|LAUNDRY|CLEANING|SWEEP_MOP|STREET|GROCERY|MORNING|NIGHT_QUIET/.test(matchKey)) {
      if (matchKey.includes('LAUNDRY') || matchKey.includes('WASH') || matchKey.includes('WATER')) {
        this.playRushingWater(Math.min(1.6, dur * 0.65), t0 + Math.min(0.06, maxOffset));
        this.playUrbanWindBed(Math.min(1.6, dur * 0.65), t0 + Math.min(0.25, maxOffset));
      } else if (matchKey.includes('COOK') || matchKey.includes('KITCHEN') || matchKey.includes('CHAI')) {
        this.playFireCrackleBed(Math.min(1.6, dur * 0.65), t0 + Math.min(0.06, maxOffset));
        this.playKeyTurnClick(0, t0 + Math.min(dur * 0.45, maxOffset));
      } else if (matchKey.includes('CLEAN')) {
        this.playRoomTone(Math.min(1.6, dur * 0.65), t0 + Math.min(0.06, maxOffset));
        this.playFootstep(t0 + Math.min(dur * 0.32, maxOffset));
        this.playPaperRustle(t0 + Math.min(dur * 0.6, maxOffset));
      } else {
        this.playUrbanWindBed(Math.min(1.6, dur * 0.65), t0 + Math.min(0.06, maxOffset));
        this.playFootstep(t0 + Math.min(dur * 0.4, maxOffset));
      }
      return;
    }

    if (/WAR_ROOM|CABINET|RED_PHONE|UN_COUNCIL|CEASEFIRE|SANCTION|MAP_PIN|SWIFT|COMMAND_BUNKER|FALLEN|HOME_FRONT|LAST_TRANS|EMPTY_OUTPOST/.test(matchKey)) {
      this.playCommandBunkerBed(Math.min(1.6, dur * 0.65), t0 + Math.min(0.06, maxOffset));
      if (v.includes('PHONE')) {
        this.playPhoneRing(t0 + Math.min(dur * 0.25, maxOffset));
      } else if (v.includes('TABLE_SLAM') || v.includes('STAMP')) {
        this.playTableSlam(t0 + Math.min(dur * 0.38, maxOffset));
      } else if (v.includes('CEASEFIRE') || v.includes('PAPER') || v.includes('UN_COUNCIL')) {
        this.playPaperRustle(t0 + Math.min(dur * 0.3, maxOffset));
        this.playPenScratchChime(t0 + Math.min(dur * 0.55, maxOffset));
      } else {
        this.playRadioSquelch(t0 + Math.min(dur * 0.4, maxOffset));
      }
      return;
    }

    if (/TICKER|BREAKING_NEWS|TIMELINE|BROADCAST/.test(matchKey)) {
      this.playBroadcastChime(t0 + Math.min(0.08, maxOffset));
      this.playBoardFlipClicks(4, Math.min(1.4, dur * 0.6), t0 + Math.min(dur * 0.3, maxOffset));
      return;
    }

    if (/MEDIC|HOSPITAL|EVAC|CPR/.test(matchKey)) {
      this.playTensionHeartbeat(3, t0 + Math.min(0.1, maxOffset));
      this.playCprThump(t0 + Math.min(dur * 0.45, maxOffset));
      return;
    }

      // Balanced tactical fallback
      this.playTelemetryTicks(4, t0 + Math.min(0.15, maxOffset));
      this.playKeyTurnClick(0, t0 + Math.min(dur * 0.52, maxOffset));
    } finally {
      this.dspInput = prevInput;
    }
  }

  /**
   * Schedules a beat-clamped ambient tail ("fire_burn" | "rain_storm") with a hard fade-out
   * at the beat cut so zero ambient audio bleeds into the next scene.
   */
  public scheduleAmbientTail(
    tail: AmbientTailMode,
    startSec: number,
    tailDurSec = 4.5,
  ): void {
    if (this.muted || tail === 'none' || tailDurSec <= 0.08) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.dspInput) return;
    const t0 = Math.max(0, startSec);
    const dur = Math.max(0.08, Math.min(5.0, tailDurSec));
    const atkSec = Math.min(0.18, dur * 0.22);
    const fadeSec = Math.min(0.14, dur * 0.28);
    const fadeStart = Math.max(t0 + atkSec * 0.5, t0 + dur - fadeSec);

    const prevInput = this.dspInput;
    const tailBus = ctx.createGain();
    tailBus.gain.setValueAtTime(0.0001, t0);
    tailBus.gain.linearRampToValueAtTime(0.36, t0 + atkSec);
    tailBus.gain.setValueAtTime(0.36, fadeStart);
    tailBus.gain.linearRampToValueAtTime(0.0001, Math.max(fadeStart + 0.01, t0 + dur - 0.004));
    tailBus.gain.setValueAtTime(0, t0 + dur);
    tailBus.connect(prevInput);
    this.dspInput = tailBus;

    try {
      if (tail === 'fire_burn') {
        this.playFireCrackleBed(dur, t0);
        this.playMuffledDistantRumble(dur, t0);
      } else if (tail === 'rain_storm') {
        this.playUrbanWindBed(dur, t0);
        if (this.noiseBuffer) {
          const rain = ctx.createBufferSource();
          rain.buffer = this.noiseBuffer;
          rain.loop = true;
          const hp = ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.value = 950;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = 2400;
          bp.Q.value = 0.65;
          const rg = ctx.createGain();
          const sustainEnd = Math.max(t0 + 0.03, t0 + dur - fadeSec);
          const envEnd = this.applySustainEnvelope(rg.gain, t0, 0.085, atkSec, 0.072, sustainEnd, t0 + dur - 0.004);
          rain.connect(hp);
          hp.connect(bp);
          bp.connect(rg);
          rg.connect(tailBus);
          rain.onended = () => this.safeDisconnect(rain, hp, bp, rg);
          rain.start(t0);
          rain.stop(Math.min(t0 + dur, envEnd + 0.002));
        }
      }
    } finally {
      this.dspInput = prevInput;
    }
  }


  /**
   * Gunfight Punch (dish-kyun): 3-layer burst with ±8% organic pitch variance:
   * 1) 120 Hz -> 45 Hz 40ms chest-thump sine drop
   * 2) 900 Hz bandpass noise crack
   * 3) 2.4 kHz subtle metallic shell/ricochet ping
   */
  public playRifle(pan = 0, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = this.resolveTime(ctx, atTime);
    if (atTime === undefined && now - this.lastRifleTime < 0.042) return;
    if (atTime === undefined) this.lastRifleTime = now;

    this.playLayeredGunshot(ctx, pan, 1.0, atTime);
  }

  public playHeavyGun(pan = 0, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = this.resolveTime(ctx, atTime);
    if (atTime === undefined && now - this.lastHmgTime < 0.052) return;
    if (atTime === undefined) this.lastHmgTime = now;

    this.playLayeredGunshot(ctx, pan, 1.28, atTime);
  }

  private playLayeredGunshot(
    ctx: BaseAudioContext,
    pan: number,
    weight: number,
    atTime?: number,
  ): void {
    const now = this.resolveTime(ctx, atTime);
    const panner = this.createPanner(ctx, pan);
    const out = panner.node;
    const pv = 0.90 + this.nextRand() * 0.20;
    const wFactor = Math.max(1.0, weight * 1.6);

    let remaining = 4;
    const markDone = () => {
      if (--remaining === 0) panner.dispose();
    };

    // Layer 1: Massive Sub-Bass Chest Thump (180 Hz -> 32 Hz)
    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(180 * pv, now);
    thump.frequency.exponentialRampToValueAtTime(32 * pv, now + 0.05);
    const thumpGain = ctx.createGain();
    const thumpEnd = this.applyPercussiveEnvelope(thumpGain.gain, now, 0.75 * wFactor, 0.08);
    thump.connect(thumpGain);
    thumpGain.connect(out);
    thump.onended = () => {
      this.safeDisconnect(thump, thumpGain);
      markDone();
    };
    thump.start(now);
    thump.stop(thumpEnd + 0.005);

    // Layer 2: High-Pressure Muzzle Crack & Snap (Noise Burst + Bandpass)
    const crack = ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1250 * pv, now);
    bp.Q.value = 1.4;
    const crackGain = ctx.createGain();
    const crackEnd = this.applyPercussiveEnvelope(crackGain.gain, now, 0.65 * wFactor, 0.14);
    crack.connect(bp);
    bp.connect(crackGain);
    crackGain.connect(out);
    crack.onended = () => {
      this.safeDisconnect(crack, bp, crackGain);
      markDone();
    };
    crack.start(now, this.nextRand() * 0.4, crackEnd - now + 0.005);

    // Layer 3: Metallic Breech & Action Clatter
    const clack = ctx.createOscillator();
    clack.type = 'triangle';
    const cStart = now + 0.004;
    clack.frequency.setValueAtTime(3200 * pv, cStart);
    clack.frequency.exponentialRampToValueAtTime(1400 * pv, now + 0.045);
    const clackGain = ctx.createGain();
    const clackEnd = this.applyPercussiveEnvelope(clackGain.gain, cStart, 0.22 * wFactor, 0.04);
    clack.connect(clackGain);
    clackGain.connect(out);
    clack.onended = () => {
      this.safeDisconnect(clack, clackGain);
      markDone();
    };
    clack.start(cStart);
    clack.stop(clackEnd + 0.005);

    // Layer 4: Distant Blast Echo / Tail Reflection (+0.045s)
    const echo = ctx.createBufferSource();
    echo.buffer = this.noiseBuffer;
    const echoLp = ctx.createBiquadFilter();
    echoLp.type = 'lowpass';
    echoLp.frequency.setValueAtTime(850, now + 0.045);
    const echoGain = ctx.createGain();
    const echoStart = now + 0.045;
    const echoEnd = this.applyPercussiveEnvelope(echoGain.gain, echoStart, 0.35 * wFactor, 0.22);
    echo.connect(echoLp);
    echoLp.connect(echoGain);
    echoGain.connect(out);
    echo.onended = () => {
      this.safeDisconnect(echo, echoLp, echoGain);
      markDone();
    };
    echo.start(echoStart, this.nextRand() * 0.5, echoEnd - echoStart + 0.005);
  }

  /** Heavy 120mm Main Battle Tank Cannon Blast: Massive chest-thump sub drop + sharp muzzle crack + metallic breech recoil */
  public playTankFire(pan = 0, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = this.resolveTime(ctx, atTime);
    const panner = this.createPanner(ctx, pan);
    const out = panner.node;

    let remaining = 4;
    const markDone = () => {
      if (--remaining === 0) panner.dispose();
    };

    // 1) Massive Sub-Bass Chest Thump (210Hz -> 20Hz)
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(210, now);
    sub.frequency.exponentialRampToValueAtTime(20, now + 0.55);
    const subGain = ctx.createGain();
    const subEnd = this.applyPercussiveEnvelope(subGain.gain, now, 0.95, 0.5);
    sub.connect(subGain);
    subGain.connect(out);
    sub.onended = () => {
      this.safeDisconnect(sub, subGain);
      markDone();
    };
    sub.start(now);
    sub.stop(subEnd + 0.005);

    // 2) Sharp Muzzle Blast Square Crack
    const crack = ctx.createOscillator();
    crack.type = 'square';
    crack.frequency.setValueAtTime(880, now);
    crack.frequency.exponentialRampToValueAtTime(85, now + 0.06);
    const crackGain = ctx.createGain();
    const crackEnd = this.applyPercussiveEnvelope(crackGain.gain, now, 0.45, 0.07);
    crack.connect(crackGain);
    crackGain.connect(out);
    crack.onended = () => {
      this.safeDisconnect(crack, crackGain);
      markDone();
    };
    crack.start(now);
    crack.stop(crackEnd + 0.005);

    // 3) Wide Muzzle Noise Blast & Shockwave Tail
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3200, now);
    lp.frequency.exponentialRampToValueAtTime(120, now + 0.5);
    const nGain = ctx.createGain();
    const nEnd = this.applyPercussiveEnvelope(nGain.gain, now, 0.78, 0.45);
    noise.connect(lp);
    lp.connect(nGain);
    nGain.connect(out);
    noise.onended = () => {
      this.safeDisconnect(noise, lp, nGain);
      markDone();
    };
    noise.start(now, 0, nEnd - now + 0.005);

    // 4) Metallic Breech Recoil Clank
    const clank = ctx.createOscillator();
    clank.type = 'triangle';
    const cStart = now + 0.08;
    clank.frequency.setValueAtTime(1450, cStart);
    clank.frequency.exponentialRampToValueAtTime(320, cStart + 0.12);
    const cGain = ctx.createGain();
    const clankEnd = this.applyPercussiveEnvelope(cGain.gain, cStart, 0.28, 0.12);
    clank.connect(cGain);
    cGain.connect(out);
    clank.onended = () => {
      this.safeDisconnect(clank, cGain);
      markDone();
    };
    clank.start(cStart);
    clank.stop(clankEnd + 0.005);
  }

  public playMortarFire(pan = 0, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = this.resolveTime(ctx, atTime);
    const panner = this.createPanner(ctx, pan);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.19);

    const gain = ctx.createGain();
    const envEnd = this.applyPercussiveEnvelope(gain.gain, now, 0.34, 0.21);

    osc.connect(gain);
    gain.connect(panner.node);
    osc.onended = () => {
      this.safeDisconnect(osc, gain);
      panner.dispose();
    };
    osc.start(now);
    osc.stop(envEnd + 0.005);
  }

  public playMissileLaunch(pan = 0, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = this.resolveTime(ctx, atTime);
    const panner = this.createPanner(ctx, pan);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(750, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.35);
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    const envEnd = this.applySustainEnvelope(gain.gain, now, 0.3, 0.08, 0.26, now + 0.16, now + 0.44);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(panner.node);
    src.onended = () => {
      this.safeDisconnect(src, filter, gain);
      panner.dispose();
    };
    src.start(now, this.nextRand() * 0.3, envEnd - now + 0.005);
  }

  /** SOLDIER_RUN_RELOAD: Crisp mag release + bolt-rack metallic snap */
  public playReloadClick(pan = 0, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = this.resolveTime(ctx, atTime);
    const panner = this.createPanner(ctx, pan);
    const out = panner.node;

    let remaining = 2;
    const markDone = () => {
      if (--remaining === 0) panner.dispose();
    };

    const snap = ctx.createOscillator();
    snap.type = 'triangle';
    snap.frequency.setValueAtTime(1650, now);
    snap.frequency.exponentialRampToValueAtTime(520, now + 0.032);
    const sGain = ctx.createGain();
    const snapEnd = this.applyPercussiveEnvelope(sGain.gain, now, 0.18, 0.036);
    snap.connect(sGain);
    sGain.connect(out);
    snap.onended = () => {
      this.safeDisconnect(snap, sGain);
      markDone();
    };
    snap.start(now);
    snap.stop(snapEnd + 0.005);

    const bolt = ctx.createOscillator();
    bolt.type = 'square';
    const bStart = now + 0.075;
    bolt.frequency.setValueAtTime(2250, bStart);
    bolt.frequency.exponentialRampToValueAtTime(980, now + 0.115);
    const bGain = ctx.createGain();
    const boltEnd = this.applyPercussiveEnvelope(bGain.gain, bStart, 0.13, 0.05);
    bolt.connect(bGain);
    bGain.connect(out);
    bolt.onended = () => {
      this.safeDisconnect(bolt, bGain);
      markDone();
    };
    bolt.start(bStart);
    bolt.stop(boltEnd + 0.005);
  }

  /** JET_CLOSEUP: Wing-rail air-to-air missile ignition shriek */
  public playJetMissile(pan = 0, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = this.resolveTime(ctx, atTime);
    const panner = this.createPanner(ctx, pan);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1100, now);
    bp.frequency.exponentialRampToValueAtTime(3100, now + 0.36);
    bp.Q.value = 1.6;
    const g = ctx.createGain();
    const envEnd = this.applySustainEnvelope(g.gain, now, 0.42, 0.05, 0.34, now + 0.14, now + 0.46);
    src.connect(bp);
    bp.connect(g);
    g.connect(panner.node);
    src.onended = () => {
      this.safeDisconnect(src, bp, g);
      panner.dispose();
    };
    src.start(now, this.nextRand() * 0.25, envEnd - now + 0.005);
  }

  /**
   * Radio Bark PTT: Crisp 35ms 1.8 kHz bandpass squelch click + static hiss
   * Triggered whenever a radio callout bubble appears.
   */
  public playRadioPTT(pan = 0, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = this.resolveTime(ctx, atTime);
    if (atTime === undefined && now - this.lastPttTime < 0.12) return;
    if (atTime === undefined) this.lastPttTime = now;

    const panner = this.createPanner(ctx, pan);
    const out = panner.node;

    let remaining = 2;
    const markDone = () => {
      if (--remaining === 0) panner.dispose();
    };

    const click = ctx.createOscillator();
    click.type = 'triangle';
    click.frequency.setValueAtTime(1800, now);
    click.frequency.exponentialRampToValueAtTime(1120, now + 0.018);
    const cGain = ctx.createGain();
    const clickEnd = this.applyPercussiveEnvelope(cGain.gain, now, 0.18, 0.022);
    click.connect(cGain);
    cGain.connect(out);
    click.onended = () => {
      this.safeDisconnect(click, cGain);
      markDone();
    };
    click.start(now);
    click.stop(clickEnd + 0.005);

    const hiss = ctx.createBufferSource();
    hiss.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800;
    bp.Q.value = 2.1;
    const hGain = ctx.createGain();
    const hissEnd = this.applyPercussiveEnvelope(hGain.gain, now, 0.19, 0.036);
    hiss.connect(bp);
    bp.connect(hGain);
    hGain.connect(out);
    hiss.onended = () => {
      this.safeDisconnect(hiss, bp, hGain);
      markDone();
    };
    hiss.start(now, this.nextRand() * 0.5, hissEnd - now + 0.005);
  }

  /**
   * Bunker & Ship Klaxons: Dual-detuned sawtooth (440 Hz + 447 Hz) through 1.2 kHz bandpass
   * with a finite, cleanly ramped metallic echo tail (zero feedback leak).
   */
  private playDetunedKlaxon(muffledBunker: boolean, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const minGap = muffledBunker ? 0.34 : 0.52;
    if (atTime === undefined && now - this.lastKlaxonTime < minGap) return;
    if (atTime === undefined) this.lastKlaxonTime = now;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'sawtooth';

    const dur = muffledBunker ? 0.3 : 0.42;
    osc1.frequency.setValueAtTime(440, now);
    osc2.frequency.setValueAtTime(447, now);
    if (!muffledBunker) {
      osc1.frequency.exponentialRampToValueAtTime(412, now + dur);
      osc2.frequency.exponentialRampToValueAtTime(419, now + dur);
    }

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1200;
    bp.Q.value = 1.65;

    const dryGain = ctx.createGain();
    const peak = muffledBunker ? 0.22 : 0.28;
    const sus = muffledBunker ? 0.2 : 0.25;
    this.applySustainEnvelope(dryGain.gain, now, peak, 0.02, sus, now + dur * 0.7, now + dur + 0.03);

    const postFilter = ctx.createBiquadFilter();
    postFilter.type = 'lowpass';
    postFilter.frequency.value = muffledBunker ? 980 : 3200;

    // Short metallic echo tail with bounded finite feedback ramped to 0 before disconnect
    const delay = ctx.createDelay(0.4);
    delay.delayTime.value = 0.11;
    const fb = ctx.createGain();
    const tailStart = now + dur + 0.18;
    const tailEnd = now + dur + 0.52;
    fb.gain.setValueAtTime(0.28, now);
    fb.gain.setValueAtTime(0.28, tailStart);
    fb.gain.linearRampToValueAtTime(0, tailEnd);

    const echoFilter = ctx.createBiquadFilter();
    echoFilter.type = 'bandpass';
    echoFilter.frequency.value = 1450;
    echoFilter.Q.value = 1.4;

    const wetGain = ctx.createGain();
    wetGain.gain.setValueAtTime(0.38, now);
    wetGain.gain.setValueAtTime(0.38, tailStart + 0.04);
    wetGain.gain.linearRampToValueAtTime(0, tailEnd);

    osc1.connect(bp);
    osc2.connect(bp);
    bp.connect(dryGain);
    dryGain.connect(postFilter);
    postFilter.connect(this.dspInput);

    postFilter.connect(delay);
    delay.connect(echoFilter);
    echoFilter.connect(fb);
    fb.connect(delay);
    echoFilter.connect(wetGain);
    wetGain.connect(this.dspInput);

    const stopTime = tailEnd + 0.02;
    osc1.onended = () => {
      this.safeDisconnect(osc1, osc2, bp, dryGain, postFilter, delay, echoFilter, fb, wetGain);
    };
    osc1.start(now);
    osc2.start(now);
    osc1.stop(stopTime);
    osc2.stop(stopTime);
  }

  /** Act 1: Muffled underground bunker klaxon */
  public playAlarmKlaxon(muffled = true, atTime?: number): void {
    this.playDetunedKlaxon(muffled, atTime);
  }

  /** SHIP_SINKING: Metallic naval klaxon horn */
  public playNavalKlaxon(atTime?: number): void {
    this.playDetunedKlaxon(false, atTime);
  }

  /** Act 1: Heavy mechanical key-turn clack-click */
  public playKeyTurnClick(slotIndex = 0, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);

    const clack = ctx.createOscillator();
    clack.type = 'square';
    clack.frequency.setValueAtTime(340, now);
    clack.frequency.exponentialRampToValueAtTime(82, now + 0.055);
    const clackGain = ctx.createGain();
    const clackEnd = this.applyPercussiveEnvelope(clackGain.gain, now, 0.32, 0.06);
    clack.connect(clackGain);
    clackGain.connect(this.dspInput);
    clack.onended = () => this.safeDisconnect(clack, clackGain);
    clack.start(now);
    clack.stop(clackEnd + 0.005);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2600;
    filter.Q.value = 2.2;
    const nGain = ctx.createGain();
    const nEnd = this.applyPercussiveEnvelope(nGain.gain, now, 0.42, 0.05);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.dspInput);
    src.onended = () => this.safeDisconnect(src, filter, nGain);
    src.start(now, 0, nEnd - now + 0.005);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    const oStart = now + 0.025;
    osc.frequency.setValueAtTime(680 + slotIndex * 185, oStart);
    const oGain = ctx.createGain();
    const oEnd = this.applyPercussiveEnvelope(oGain.gain, oStart, 0.24, 0.115);
    osc.connect(oGain);
    oGain.connect(this.dspInput);
    osc.onended = () => this.safeDisconnect(osc, oGain);
    osc.start(oStart);
    osc.stop(oEnd + 0.005);
  }

  /** Act 1: Big red LAUNCH trigger slam */
  public playLaunchSlam(atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.26);
    const gain = ctx.createGain();
    const oscEnd = this.applyPercussiveEnvelope(gain.gain, now, 0.78, 0.3);
    osc.connect(gain);
    gain.connect(this.dspInput);
    osc.onended = () => this.safeDisconnect(osc, gain);
    osc.start(now);
    osc.stop(oscEnd + 0.005);

    const clack = ctx.createOscillator();
    clack.type = 'square';
    clack.frequency.setValueAtTime(520, now);
    clack.frequency.exponentialRampToValueAtTime(105, now + 0.07);
    const cGain = ctx.createGain();
    const clackEnd = this.applyPercussiveEnvelope(cGain.gain, now, 0.28, 0.08);
    clack.connect(cGain);
    cGain.connect(this.dspInput);
    clack.onended = () => this.safeDisconnect(clack, cGain);
    clack.start(now);
    clack.stop(clackEnd + 0.005);
  }

  /** Supersonic Rocket Booster Exhaust Roar & Ignition Hiss (zero truck rumble) */
  public playRocketRoar(duration = 2.2, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const dur = Math.max(0.4, duration);

    // 1) High-pressure solid-propellant/hydrogen combustion roar (wide bandpass noise)
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(320, now);
    bp.frequency.exponentialRampToValueAtTime(1450, now + dur * 0.4);
    bp.frequency.linearRampToValueAtTime(850, now + dur);
    bp.Q.value = 1.4;

    const gain = ctx.createGain();
    const nEnd = this.applySustainEnvelope(gain.gain, now, 0.82, 0.25, 0.72, now + dur - 0.3, now + dur);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.dspInput);
    src.onended = () => this.safeDisconnect(src, bp, gain);
    src.start(now);
    src.stop(nEnd + 0.005);

    // 2) Supersonic Aerodynamic Thrust Whistle (high oscillator sweep)
    const whistle = ctx.createOscillator();
    whistle.type = 'sawtooth';
    whistle.frequency.setValueAtTime(1200, now);
    whistle.frequency.exponentialRampToValueAtTime(2600, now + dur * 0.6);
    whistle.frequency.linearRampToValueAtTime(1800, now + dur);

    const wLp = ctx.createBiquadFilter();
    wLp.type = 'lowpass';
    wLp.frequency.setValueAtTime(2200, now);

    const wGain = ctx.createGain();
    const wEnd = this.applySustainEnvelope(
      wGain.gain,
      now,
      0.35,
      0.2,
      0.28,
      now + dur - 0.2,
      now + dur,
    );
    whistle.connect(wLp);
    wLp.connect(wGain);
    wGain.connect(this.dspInput);
    whistle.onended = () => this.safeDisconnect(whistle, wLp, wGain);
    whistle.start(now);
    whistle.stop(wEnd + 0.005);
  }

  /** Act 3: Metallic clunk on stage separation */
  public playStageSepClunk(atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);

    const ping = ctx.createOscillator();
    ping.type = 'triangle';
    ping.frequency.setValueAtTime(480, now);
    ping.frequency.exponentialRampToValueAtTime(84, now + 0.17);
    const pGain = ctx.createGain();
    const pingEnd = this.applyPercussiveEnvelope(pGain.gain, now, 0.58, 0.19);
    ping.connect(pGain);
    pGain.connect(this.dspInput);
    ping.onended = () => this.safeDisconnect(ping, pGain);
    ping.start(now);
    ping.stop(pingEnd + 0.005);

    const clang = ctx.createOscillator();
    clang.type = 'square';
    clang.frequency.setValueAtTime(890, now);
    clang.frequency.exponentialRampToValueAtTime(340, now + 0.09);
    const cg = ctx.createGain();
    const clangEnd = this.applyPercussiveEnvelope(cg.gain, now, 0.18, 0.1);
    clang.connect(cg);
    cg.connect(this.dspInput);
    clang.onended = () => this.safeDisconnect(clang, cg);
    clang.start(now);
    clang.stop(clangEnd + 0.005);

    const hiss = ctx.createBufferSource();
    hiss.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800;
    const hGain = ctx.createGain();
    const hissEnd = this.applyPercussiveEnvelope(hGain.gain, now, 0.28, 0.26);
    hiss.connect(hp);
    hp.connect(hGain);
    hGain.connect(this.dspInput);
    hiss.onended = () => this.safeDisconnect(hiss, hp, hGain);
    hiss.start(now, 0, hissEnd - now + 0.005);
  }

  /** Act 3: Rising Shepard-like plasma reentry shriek */
  public playReentryWhistle(duration = 0.95, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const dur = Math.max(0.25, duration);

    const layers = [
      { start: 340, end: 1120, peak: 0.16, peakAt: 0.45 },
      { start: 680, end: 2240, peak: 0.2, peakAt: 0.65 },
      { start: 1360, end: 3600, peak: 0.15, peakAt: 0.82 },
    ];
    layers.forEach((layer) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(layer.start, now);
      osc.frequency.exponentialRampToValueAtTime(layer.end, now + dur);
      const g = ctx.createGain();
      const envEnd = this.applySustainEnvelope(
        g.gain,
        now,
        layer.peak,
        dur * layer.peakAt,
        layer.peak * 0.9,
        now + dur * 0.92,
        now + dur,
      );
      osc.connect(g);
      g.connect(this.dspInput!);
      osc.onended = () => this.safeDisconnect(osc, g);
      osc.start(now);
      osc.stop(envEnd + 0.005);
    });

    const air = ctx.createBufferSource();
    air.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(900, now);
    bp.frequency.exponentialRampToValueAtTime(2400, now + dur);
    bp.Q.value = 1.9;
    const aGain = ctx.createGain();
    const airEnd = this.applySustainEnvelope(
      aGain.gain,
      now,
      0.36,
      dur * 0.85,
      0.32,
      now + dur * 0.92,
      now + dur,
    );
    air.connect(bp);
    bp.connect(aGain);
    aGain.connect(this.dspInput);
    air.onended = () => this.safeDisconnect(air, bp, aGain);
    air.start(now, 0.1, airEnd - now + 0.005);
  }

  public playExplosion(intensity = 1, pan = 0, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = this.resolveTime(ctx, atTime);
    if (atTime === undefined && now - this.lastExplosionTime < 0.065) return;
    if (atTime === undefined) this.lastExplosionTime = now;

    const panner = this.createPanner(ctx, pan);
    const out = panner.node;
    const amp = Math.min(2.5, Math.max(0.35, intensity * this.explosionPunch));
    this.scheduleDuckingWindow(now, now + 0.75, { duckDb: this.ambientDuckDepthDb });

    let remaining = 2;
    const markDone = () => {
      if (--remaining === 0) panner.dispose();
    };

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.5);
    const oscGain = ctx.createGain();
    const oscEnd = this.applyPercussiveEnvelope(oscGain.gain, now, 0.55 * amp, 0.52);
    osc.connect(oscGain);
    oscGain.connect(out);
    osc.onended = () => {
      this.safeDisconnect(osc, oscGain);
      markDone();
    };
    osc.start(now);
    osc.stop(oscEnd + 0.005);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1350 * amp, now);
    filter.frequency.exponentialRampToValueAtTime(120, now + 0.72);
    const nGain = ctx.createGain();
    const nEnd = this.applyPercussiveEnvelope(nGain.gain, now, 0.5 * amp, 0.74);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(out);
    src.onended = () => {
      this.safeDisconnect(src, filter, nGain);
      markDone();
    };
    src.start(now, this.nextRand() * 0.2, nEnd - now + 0.005);
  }

  /** Act 4 Flash: 0.25s total SFX drop-out (dead silence + faint 3.5 kHz ear-ring) */
  public playNukeFlashSilence(atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxDropGain || !this.masterGain) return;
    const now = this.resolveTime(ctx, atTime);

    this.sfxDropGain.gain.cancelScheduledValues(now);
    this.sfxDropGain.gain.setValueAtTime(1.0, now);
    this.sfxDropGain.gain.linearRampToValueAtTime(0.0001, now + SoundEngine.CLICK_RAMP_SEC);
    this.sfxDropGain.gain.setValueAtTime(0.0001, now + 0.245);
    this.sfxDropGain.gain.linearRampToValueAtTime(1.0, now + 0.255);

    const ring = ctx.createOscillator();
    ring.type = 'sine';
    ring.frequency.setValueAtTime(3500, now);
    const rGain = ctx.createGain();
    const ringEnd = this.applySustainEnvelope(rGain.gain, now, 0.045, 0.03, 0.04, now + 0.24, now + 0.95);
    ring.connect(rGain);
    rGain.connect(this.masterGain);
    ring.onended = () => this.safeDisconnect(ring, rGain);
    ring.start(now);
    ring.stop(ringEnd + 0.005);
  }

  /** Act 4 Boom: Massive 110 Hz -> 28 Hz sub-bass shockwave + layered glass-shatter crackle */
  public playNukeBoom(withGlassShatter = true, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(110, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 1.9);
    const subGain = ctx.createGain();
    const subEnd = this.applyPercussiveEnvelope(subGain.gain, now, 0.95, 2.0);
    sub.connect(subGain);
    subGain.connect(this.dspInput);
    sub.onended = () => this.safeDisconnect(sub, subGain);
    sub.start(now);
    sub.stop(subEnd + 0.005);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2800, now);
    filter.frequency.exponentialRampToValueAtTime(75, now + 2.05);
    const nGain = ctx.createGain();
    const nEnd = this.applyPercussiveEnvelope(nGain.gain, now, 0.85, 2.1);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.dspInput);
    src.onended = () => this.safeDisconnect(src, filter, nGain);
    src.start(now, 0, nEnd - now + 0.005);

    if (withGlassShatter) {
      const crackNoise = ctx.createBufferSource();
      crackNoise.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 3200;
      const cGain = ctx.createGain();
      const cnStart = now + 0.03;
      const cnEnd = this.applyPercussiveEnvelope(cGain.gain, cnStart, 0.65, 0.25);
      crackNoise.connect(hp);
      hp.connect(cGain);
      cGain.connect(this.dspInput);
      crackNoise.onended = () => this.safeDisconnect(crackNoise, hp, cGain);
      crackNoise.start(cnStart, 0.1, cnEnd - cnStart + 0.005);

      const shardFreqs = [3100, 4450, 5600, 3900, 4950];
      shardFreqs.forEach((f, i) => {
        const sOsc = ctx.createOscillator();
        sOsc.type = 'triangle';
        const st = now + 0.04 + i * 0.032;
        sOsc.frequency.setValueAtTime(f, st);
        sOsc.frequency.exponentialRampToValueAtTime(f * 0.6, st + 0.12);
        const sGain = ctx.createGain();
        const sEnd = this.applyPercussiveEnvelope(sGain.gain, st, 0.18, 0.13);
        sOsc.connect(sGain);
        sGain.connect(this.dspInput!);
        sOsc.onended = () => this.safeDisconnect(sOsc, sGain);
        sOsc.start(st);
        sOsc.stop(sEnd + 0.005);
      });
    }
  }

  /**
   * Schedules nuke flash dropout immediately followed by the delayed sub-bass shockwave
   * natively on the Web Audio timeline (zero setTimeout).
   */
  public playNukeShockwave(withGlassShatter = true, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = this.resolveTime(ctx, atTime);
    this.playNukeFlashSilence(now);
    this.playNukeBoom(withGlassShatter, now + 0.25);
  }

  /**
   * CHOPPER_MAYDAY: Amplitude-modulated rotor chop (14 Hz slowing down to 4 Hz sputter)
   * across the 2.5s cutaway.
   */
  public playChopperMaydayAudio(duration = 2.5, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const dur = Math.max(0.4, duration);

    const rotorSub = ctx.createOscillator();
    rotorSub.type = 'triangle';
    rotorSub.frequency.setValueAtTime(118, now);
    rotorSub.frequency.linearRampToValueAtTime(110, now + dur);

    const rotorAir = ctx.createBufferSource();
    rotorAir.buffer = this.noiseBuffer;
    rotorAir.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(480, now);
    bp.frequency.linearRampToValueAtTime(260, now + dur);
    bp.Q.value = 1.1;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 110;

    const amGain = ctx.createGain();
    amGain.gain.setValueAtTime(0.45, now);

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(14, now);
    lfo.frequency.exponentialRampToValueAtTime(4, now + dur);
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.setValueAtTime(0.42, now);
    lfo.connect(lfoDepth);
    lfoDepth.connect(amGain.gain);

    const envGain = ctx.createGain();
    const envEnd = this.applySustainEnvelope(envGain.gain, now, 0.24, 0.12, 0.2, now + dur - 0.3, now + dur);

    rotorSub.connect(amGain);
    rotorAir.connect(bp);
    bp.connect(amGain);
    amGain.connect(hp);
    hp.connect(envGain);
    envGain.connect(this.dspInput);

    const stopAt = envEnd + 0.005;
    rotorSub.onended = () => {
      this.safeDisconnect(rotorSub, rotorAir, bp, hp, lfo, lfoDepth, amGain, envGain);
    };
    rotorSub.start(now);
    rotorAir.start(now);
    lfo.start(now);
    rotorSub.stop(stopAt);
    rotorAir.stop(stopAt);
    lfo.stop(stopAt);
  }

  /** CHOPPER_MAYDAY: Urgent 2.8 kHz double-chirp MASTER CAUTION alarm */
  public playCockpitWarningBeep(atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);

    [0, 0.1].forEach((offset) => {
      const st = now + offset;
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(2800, st);
      const g = ctx.createGain();
      const envEnd = this.applySustainEnvelope(g.gain, st, 0.16, 0.006, 0.15, st + 0.055, st + 0.075);
      osc.connect(g);
      g.connect(this.dspInput!);
      osc.onended = () => this.safeDisconnect(osc, g);
      osc.start(st);
      osc.stop(envEnd + 0.005);
    });
  }

  /** CHOPPER_MAYDAY: Cockpit electrical short-circuit crackle */
  public playCockpitCrackle(atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3400;
    const g = ctx.createGain();
    const envEnd = this.applyPercussiveEnvelope(g.gain, now, 0.24, 0.065);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.dspInput);
    src.onended = () => this.safeDisconnect(src, hp, g);
    src.start(now, this.nextRand() * 0.7, envEnd - now + 0.005);
  }

  /** CHOPPER_MAYDAY: Crisp radio static burst & mic-cutoff squelch */
  public playRadioSquelch(atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2100, now);
    bp.frequency.exponentialRampToValueAtTime(1400, now + 0.34);
    bp.Q.value = 1.9;
    const g = ctx.createGain();
    const sEnd = this.applySustainEnvelope(g.gain, now, 0.36, 0.004, 0.32, now + 0.22, now + 0.38);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.dspInput);
    src.onended = () => this.safeDisconnect(src, bp, g);
    src.start(now, 0.05, sEnd - now + 0.005);

    const click = ctx.createOscillator();
    click.type = 'sine';
    const cStart = now + 0.32;
    click.frequency.setValueAtTime(1320, cStart);
    click.frequency.exponentialRampToValueAtTime(480, now + 0.37);
    const cg = ctx.createGain();
    const cEnd = this.applyPercussiveEnvelope(cg.gain, cStart, 0.18, 0.06);
    click.connect(cg);
    cg.connect(this.dspInput);
    click.onended = () => this.safeDisconnect(click, cg);
    click.start(cStart);
    click.stop(cEnd + 0.005);
  }

  /** SHIP_SINKING: Deep metallic hull-crunch + steel buckling clang */
  public playShipHullCrunch(atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(125, now);
    sub.frequency.exponentialRampToValueAtTime(26, now + 0.65);
    const sGain = ctx.createGain();
    const subEnd = this.applyPercussiveEnvelope(sGain.gain, now, 0.84, 0.7);
    sub.connect(sGain);
    sGain.connect(this.dspInput);
    sub.onended = () => this.safeDisconnect(sub, sGain);
    sub.start(now);
    sub.stop(subEnd + 0.005);

    [195, 312, 540].forEach((freq, idx) => {
      const m = ctx.createOscillator();
      m.type = idx === 0 ? 'sawtooth' : 'triangle';
      const st = now + idx * 0.04;
      m.frequency.setValueAtTime(freq, st);
      m.frequency.exponentialRampToValueAtTime(freq * 0.58, now + 0.52);
      const mg = ctx.createGain();
      const mEnd = this.applyPercussiveEnvelope(mg.gain, st, 0.24, Math.max(0.15, 0.52 - idx * 0.04));
      m.connect(mg);
      mg.connect(this.dspInput!);
      m.onended = () => this.safeDisconnect(m, mg);
      m.start(st);
      m.stop(mEnd + 0.005);
    });

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1900, now);
    lp.frequency.exponentialRampToValueAtTime(190, now + 0.62);
    const ng = ctx.createGain();
    const nEnd = this.applyPercussiveEnvelope(ng.gain, now, 0.56, 0.65);
    src.connect(lp);
    lp.connect(ng);
    ng.connect(this.dspInput);
    src.onended = () => this.safeDisconnect(src, lp, ng);
    src.start(now, 0, nEnd - now + 0.005);
  }

  /** SHIP_SINKING: Surging seawater flooding hull compartments (high-passed >= 110 Hz, -14 dB headroom) */
  public playRushingWater(duration = 4.6, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const dur = Math.max(0.6, duration);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 110;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(480, now);
    bp.frequency.linearRampToValueAtTime(880, now + dur * 0.45);
    bp.frequency.linearRampToValueAtTime(360, now + dur);
    bp.Q.value = 0.8;

    const gain = ctx.createGain();
    const envEnd = this.applySustainEnvelope(gain.gain, now, 0.068, 0.25, 0.055, now + dur - 0.4, now + dur);

    src.connect(hp);
    hp.connect(bp);
    bp.connect(gain);
    gain.connect(this.dspInput);
    src.onended = () => this.safeDisconnect(src, hp, bp, gain);
    src.start(now);
    src.stop(envEnd + 0.005);
  }

  /** SHIP_SINKING: Deep metallic hull stress creaks above 110 Hz (subtle, -14 dB headroom) */
  public playShipHullGroan(duration = 4.4, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const dur = Math.max(0.8, duration);

    [114, 172, 246].forEach((baseFreq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.linearRampToValueAtTime(baseFreq * 0.86, now + dur * 0.55);
      osc.frequency.linearRampToValueAtTime(baseFreq * 0.94, now + dur);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(baseFreq * 1.9, now);
      bp.Q.value = 3.2;

      const g = ctx.createGain();
      const peak = idx === 0 ? 0.075 : 0.048;
      const sus = idx === 0 ? 0.06 : 0.038;
      const envEnd = this.applySustainEnvelope(
        g.gain,
        now,
        peak,
        Math.min(dur * 0.35, 0.45 + idx * 0.15),
        sus,
        now + dur - 0.6,
        now + dur,
      );

      osc.connect(bp);
      bp.connect(g);
      g.connect(this.dspInput!);
      osc.onended = () => this.safeDisconnect(osc, bp, g);
      osc.start(now);
      osc.stop(envEnd + 0.005);
    });
  }

  /** SATELLITE_ORBIT_LOCK: Clean high-passed orbital telemetry carrier shimmer */
  public playSatelliteOrbitHum(duration = 4.8, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const dur = Math.max(0.7, duration);

    const hum = ctx.createOscillator();
    hum.type = 'sine';
    hum.frequency.setValueAtTime(160, now);
    hum.frequency.linearRampToValueAtTime(185, now + dur * 0.65);
    hum.frequency.linearRampToValueAtTime(155, now + dur);

    const g = ctx.createGain();
    const envEnd = this.applySustainEnvelope(g.gain, now, 0.042, 0.35, 0.034, now + dur - 0.5, now + dur);

    hum.connect(g);
    g.connect(this.dspInput);
    hum.onended = () => this.safeDisconnect(hum, g);
    hum.start(now);
    hum.stop(envEnd + 0.005);
  }

  public playOrbitLaserPing(locked = false, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);

    const osc = ctx.createOscillator();
    osc.type = locked ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(locked ? 1560 : 980, now);
    if (locked) {
      osc.frequency.setValueAtTime(2080, now + 0.09);
    } else {
      osc.frequency.exponentialRampToValueAtTime(1240, now + 0.14);
    }

    const g = ctx.createGain();
    const envEnd = this.applyPercussiveEnvelope(
      g.gain,
      now,
      locked ? 0.26 : 0.14,
      locked ? 0.24 : 0.16,
      0.01,
    );
    osc.connect(g);
    g.connect(this.dspInput);
    osc.onended = () => this.safeDisconnect(osc, g);
    osc.start(now);
    osc.stop(envEnd + 0.005);
  }

  /** TANK_INTERIOR_CREW: Heavy steel breech slam & hydraulic lock clunk */
  public playBreechSlam(atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(165, now);
    sub.frequency.exponentialRampToValueAtTime(38, now + 0.18);
    const sg = ctx.createGain();
    const subEnd = this.applyPercussiveEnvelope(sg.gain, now, 0.68, 0.2);
    sub.connect(sg);
    sg.connect(this.dspInput);
    sub.onended = () => this.safeDisconnect(sub, sg);
    sub.start(now);
    sub.stop(subEnd + 0.005);

    const clang = ctx.createOscillator();
    clang.type = 'square';
    const cStart = now + 0.03;
    clang.frequency.setValueAtTime(590, cStart);
    clang.frequency.exponentialRampToValueAtTime(210, now + 0.11);
    const cg = ctx.createGain();
    const cEnd = this.applyPercussiveEnvelope(cg.gain, cStart, 0.26, 0.09);
    clang.connect(cg);
    cg.connect(this.dspInput);
    clang.onended = () => this.safeDisconnect(clang, cg);
    clang.start(cStart);
    clang.stop(cEnd + 0.005);

    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1400;
    bp.Q.value = 1.6;
    const ng = ctx.createGain();
    const nEnd = this.applyPercussiveEnvelope(ng.gain, now, 0.32, 0.12);
    n.connect(bp);
    bp.connect(ng);
    ng.connect(this.dspInput);
    n.onended = () => this.safeDisconnect(n, bp, ng);
    n.start(now, 0, nEnd - now + 0.005);
  }

  /** TANK_INTERIOR_CREW: Armor-piercing breach spark shower + metallic tear */
  public playArmorBreachSpark(atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);

    const sub = ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(190, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.35);
    const sg = ctx.createGain();
    const subEnd = this.applyPercussiveEnvelope(sg.gain, now, 0.74, 0.38);
    sub.connect(sg);
    sg.connect(this.dspInput);
    sub.onended = () => this.safeDisconnect(sub, sg);
    sub.start(now);
    sub.stop(subEnd + 0.005);

    const screech = ctx.createOscillator();
    screech.type = 'sawtooth';
    screech.frequency.setValueAtTime(1650, now);
    screech.frequency.exponentialRampToValueAtTime(520, now + 0.28);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800;
    bp.Q.value = 2.0;
    const scg = ctx.createGain();
    const scEnd = this.applyPercussiveEnvelope(scg.gain, now, 0.26, 0.3);
    screech.connect(bp);
    bp.connect(scg);
    scg.connect(this.dspInput);
    screech.onended = () => this.safeDisconnect(screech, bp, scg);
    screech.start(now);
    screech.stop(scEnd + 0.005);

    const hiss = ctx.createBufferSource();
    hiss.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2600;
    const hg = ctx.createGain();
    const hEnd = this.applyPercussiveEnvelope(hg.gain, now, 0.45, 0.48);
    hiss.connect(hp);
    hp.connect(hg);
    hg.connect(this.dspInput);
    hiss.onended = () => this.safeDisconnect(hiss, hp, hg);
    hiss.start(now, 0, hEnd - now + 0.005);
  }

  /** MEDIC_CPR_EVAC: Pressurized red signal flare hiss + rhythmic chest compression thump */
  public playFlareHiss(duration = 4.6, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const dur = Math.max(0.5, duration);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2350;
    bp.Q.value = 1.25;
    const g = ctx.createGain();
    const envEnd = this.applySustainEnvelope(g.gain, now, 0.24, 0.15, 0.22, now + dur - 0.4, now + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.dspInput);
    src.onended = () => this.safeDisconnect(src, bp, g);
    src.start(now);
    src.stop(envEnd + 0.005);
  }

  public playCprThump(atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(105, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.075);
    const g = ctx.createGain();
    const envEnd = this.applyPercussiveEnvelope(g.gain, now, 0.32, 0.085);
    osc.connect(g);
    g.connect(this.dspInput);
    osc.onended = () => this.safeDisconnect(osc, g);
    osc.start(now);
    osc.stop(envEnd + 0.005);
  }

  /** SOLDIER_ADVANCE_RELOAD: Tactical boot step crunch */
  public playFootstep(atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.value = 620 + this.nextRand() * 180;
    lp.Q.value = 0.9;
    const g = ctx.createGain();
    const envEnd = this.applyPercussiveEnvelope(g.gain, now, 0.2, 0.065);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.dspInput);
    src.onended = () => this.safeDisconnect(src, lp, g);
    src.start(now, this.nextRand() * 0.4, envEnd - now + 0.005);
  }

  /** Ultra-dry diplomatic/command room air (HPF >= 180 Hz, zero low-end rumble) */
  public playRoomTone(duration = 3.0, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const dur = Math.max(0.4, duration);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 180;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 950;
    const g = ctx.createGain();
    const envEnd = this.applySustainEnvelope(g.gain, now, 0.028, 0.14, 0.022, now + dur - 0.25, now + dur);

    src.connect(hp);
    hp.connect(lp);
    lp.connect(g);
    g.connect(this.dspInput);
    src.onended = () => this.safeDisconnect(src, hp, lp, g);
    src.start(now);
    src.stop(envEnd + 0.005);
  }

  /** Crisp dossier/parchment page slide & paper rustle */
  public playPaperRustle(atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2400 + this.nextRand() * 600, now);
    bp.Q.value = 1.4;
    const g = ctx.createGain();
    const envEnd = this.applyPercussiveEnvelope(g.gain, now, 0.16, 0.14);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.dspInput);
    src.onended = () => this.safeDisconnect(src, bp, g);
    src.start(now, this.nextRand() * 0.4, envEnd - now + 0.005);
  }

  /** Heavy wooden/rubber executive embargo stamp slamming onto desk parchment */
  public playStampThud(atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);

    // 1. Woody desk body drop
    const body = ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(175, now);
    body.frequency.exponentialRampToValueAtTime(52, now + 0.095);
    const bodyG = ctx.createGain();
    const bodyEnd = this.applyPercussiveEnvelope(bodyG.gain, now, 0.44, 0.12);
    body.connect(bodyG);
    bodyG.connect(this.dspInput);
    body.onended = () => this.safeDisconnect(body, bodyG);
    body.start(now);
    body.stop(bodyEnd + 0.005);

    // 2. Crisp stamp-head & paper slap
    const slap = ctx.createBufferSource();
    slap.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1450;
    bp.Q.value = 1.1;
    const slapG = ctx.createGain();
    const slapEnd = this.applyPercussiveEnvelope(slapG.gain, now, 0.28, 0.065);
    slap.connect(bp);
    bp.connect(slapG);
    slapG.connect(this.dspInput);
    slap.onended = () => this.safeDisconnect(slap, bp, slapG);
    slap.start(now, this.nextRand() * 0.3, slapEnd - now + 0.005);
  }

  /** Heavy conference-room oak table fist slam + dossier rattle */
  public playTableSlam(atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);

    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(138, now);
    thump.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    const thumpG = ctx.createGain();
    const thumpEnd = this.applyPercussiveEnvelope(thumpG.gain, now, 0.5, 0.16);
    thump.connect(thumpG);
    thumpG.connect(this.dspInput);
    thump.onended = () => this.safeDisconnect(thump, thumpG);
    thump.start(now);
    thump.stop(thumpEnd + 0.005);

    const impact = ctx.createBufferSource();
    impact.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.value = 920;
    lp.Q.value = 0.85;
    const impG = ctx.createGain();
    const impEnd = this.applyPercussiveEnvelope(impG.gain, now, 0.32, 0.085);
    impact.connect(lp);
    lp.connect(impG);
    impG.connect(this.dspInput);
    impact.onended = () => this.safeDisconnect(impact, lp, impG);
    impact.start(now, this.nextRand() * 0.3, impEnd - now + 0.005);

    this.playPaperRustle(now + 0.05);
  }

  /** Diplomatic pen nib scratch across treaty parchment + warm solemn chord chime */
  public playPenScratchChime(atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);

    // Two subtle pen-nib strokes
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.22;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.value = 3200 + i * 350;
      hp.Q.value = 2.6;
      const g = ctx.createGain();
      const end = this.applyPercussiveEnvelope(g.gain, t, 0.13, 0.11);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.dspInput);
      src.onended = () => this.safeDisconnect(src, hp, g);
      src.start(t, this.nextRand() * 0.3, end - t + 0.005);
    }

    // Warm solemn harmonic triad (G4, D5, G5)
    const freqs = [392.0, 587.33, 783.99];
    const chimeStart = now + 0.32;
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, chimeStart);
      const g = ctx.createGain();
      const peak = idx === 0 ? 0.12 : idx === 1 ? 0.08 : 0.05;
      const end = this.applySustainEnvelope(g.gain, chimeStart, peak, 0.06, peak * 0.7, chimeStart + 0.42, chimeStart + 1.25);
      osc.connect(g);
      g.connect(this.dspInput!);
      osc.onended = () => this.safeDisconnect(osc, g);
      osc.start(chimeStart);
      osc.stop(end + 0.005);
    });
  }

  /** Crisp 3-note newsroom breaking-bulletin chime */
  public playBroadcastChime(atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);

    const notes = [587.33, 783.99, 1174.66];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.11;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      const g = ctx.createGain();
      const end = this.applyPercussiveEnvelope(g.gain, t, 0.16, idx === 2 ? 0.42 : 0.16);
      osc.connect(g);
      g.connect(this.dspInput!);
      osc.onended = () => this.safeDisconnect(osc, g);
      osc.start(t);
      osc.stop(end + 0.005);
    });
  }

  /** Rapid clean digital telemetry / cyber / ticker micro-ticks */
  public playTelemetryTicks(count = 6, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const n = Math.max(1, Math.min(14, count));

    for (let i = 0; i < n; i++) {
      const t = now + i * (0.09 + (i % 3) * 0.025);
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1680 + ((i * 211) % 720), t);
      const g = ctx.createGain();
      const end = this.applyPercussiveEnvelope(g.gain, t, 0.085, 0.022);
      osc.connect(g);
      g.connect(this.dspInput);
      osc.onended = () => this.safeDisconnect(osc, g);
      osc.start(t);
      osc.stop(end + 0.005);
    }
  }

  /** Classic urgent dual-tone high-command red hotline telephone ring */
  public playPhoneRing(atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const ringDur = 0.62;

    const oscA = ctx.createOscillator();
    oscA.type = 'sine';
    oscA.frequency.setValueAtTime(440, now);
    const oscB = ctx.createOscillator();
    oscB.type = 'sine';
    oscB.frequency.setValueAtTime(480, now);

    const mod = ctx.createOscillator();
    mod.type = 'sine';
    mod.frequency.setValueAtTime(20, now);
    const modGain = ctx.createGain();
    modGain.gain.setValueAtTime(0.45, now);

    const ringGate = ctx.createGain();
    ringGate.gain.setValueAtTime(0.55, now);
    mod.connect(modGain);
    modGain.connect(ringGate.gain);

    const out = ctx.createGain();
    const envEnd = this.applySustainEnvelope(out.gain, now, 0.16, 0.02, 0.15, now + ringDur - 0.04, now + ringDur);

    oscA.connect(ringGate);
    oscB.connect(ringGate);
    ringGate.connect(out);
    out.connect(this.dspInput);

    oscA.onended = () => this.safeDisconnect(oscA, oscB, mod, modGain, ringGate, out);
    oscA.start(now);
    oscB.start(now);
    mod.start(now);
    oscA.stop(envEnd + 0.005);
    oscB.stop(envEnd + 0.005);
    mod.stop(envEnd + 0.005);
  }

  /** High-passed industrial / reactor mechanical hum (>= 110 Hz, -14 dB headroom) */
  public playIndustrialHum(duration = 3.0, freq = 114, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const dur = Math.max(0.5, duration);
    const baseF = Math.max(110, freq);

    const f1 = ctx.createOscillator();
    f1.type = 'sine';
    f1.frequency.setValueAtTime(baseF, now);
    const f2 = ctx.createOscillator();
    f2.type = 'triangle';
    f2.frequency.setValueAtTime(baseF * 2, now);
    const f3 = ctx.createOscillator();
    f3.type = 'triangle';
    f3.frequency.setValueAtTime(baseF * 3, now);
    const f3Gain = ctx.createGain();
    f3Gain.gain.setValueAtTime(0.32, now);

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 110;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 440;
    const g = ctx.createGain();
    const envEnd = this.applySustainEnvelope(g.gain, now, 0.052, 0.14, 0.042, now + dur - 0.28, now + dur);

    f1.connect(hp);
    f2.connect(hp);
    f3.connect(f3Gain);
    f3Gain.connect(hp);
    hp.connect(lp);
    lp.connect(g);
    g.connect(this.dspInput);
    f1.onended = () => this.safeDisconnect(f1, f2, f3, f3Gain, hp, lp, g);
    f1.start(now);
    f2.start(now);
    f3.start(now);
    f1.stop(envEnd + 0.005);
    f2.stop(envEnd + 0.005);
    f3.stop(envEnd + 0.005);
  }

  /** Heavy hydraulic gantry / factory shell press cycle (air hiss + metallic clang) */
  public playIndustrialPress(atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);

    // 1. Pressurized pneumatic hiss
    const hiss = ctx.createBufferSource();
    hiss.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1950, now);
    bp.frequency.exponentialRampToValueAtTime(980, now + 0.24);
    bp.Q.value = 1.6;
    const hissG = ctx.createGain();
    const hissEnd = this.applyPercussiveEnvelope(hissG.gain, now, 0.16, 0.24);
    hiss.connect(bp);
    bp.connect(hissG);
    hissG.connect(this.dspInput);
    hiss.onended = () => this.safeDisconnect(hiss, bp, hissG);
    hiss.start(now, this.nextRand() * 0.3, hissEnd - now + 0.005);

    // 2. Heavy steel press thump + metallic ring
    const clangAt = now + 0.12;
    const thump = ctx.createOscillator();
    thump.type = 'triangle';
    thump.frequency.setValueAtTime(145, clangAt);
    thump.frequency.exponentialRampToValueAtTime(52, clangAt + 0.1);
    const tG = ctx.createGain();
    const tEnd = this.applyPercussiveEnvelope(tG.gain, clangAt, 0.28, 0.12);
    thump.connect(tG);
    tG.connect(this.dspInput);
    thump.onended = () => this.safeDisconnect(thump, tG);
    thump.start(clangAt);
    thump.stop(tEnd + 0.005);

    const ring = ctx.createOscillator();
    ring.type = 'square';
    ring.frequency.setValueAtTime(840, clangAt);
    const rBp = ctx.createBiquadFilter();
    rBp.type = 'bandpass';
    rBp.frequency.value = 1280;
    rBp.Q.value = 4.5;
    const rG = ctx.createGain();
    const rEnd = this.applyPercussiveEnvelope(rG.gain, clangAt, 0.09, 0.16);
    ring.connect(rBp);
    rBp.connect(rG);
    rG.connect(this.dspInput);
    ring.onended = () => this.safeDisconnect(ring, rBp, rG);
    ring.start(clangAt);
    ring.stop(rEnd + 0.005);
  }

  /** Crisp randomized Geiger counter radiation clicks */
  public playGeigerClicks(count = 10, durationSec = 2.8, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const n = Math.max(2, Math.min(24, count));
    const span = Math.max(0.5, durationSec);

    let offset = 0.04;
    for (let i = 0; i < n; i++) {
      const t = now + Math.min(span, offset);
      offset += (span / n) * (0.45 + this.nextRand() * 1.1);
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 3800;
      const g = ctx.createGain();
      const end = this.applyPercussiveEnvelope(g.gain, t, 0.22, 0.012);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.dspInput);
      src.onended = () => this.safeDisconnect(src, hp, g);
      src.start(t, this.nextRand() * 0.4, end - t + 0.004);
    }
  }

  /** Muted lub-dub cardiac tension pulse for hospital, refugee & evacuation scenes */
  public playTensionHeartbeat(beats = 3, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const n = Math.max(1, Math.min(6, beats));

    for (let i = 0; i < n; i++) {
      const lub = now + i * 0.88;
      const dub = lub + 0.19;
      [
        { t: lub, f0: 62, f1: 36, peak: 0.26, d: 0.11 },
        { t: dub, f0: 52, f1: 32, peak: 0.19, d: 0.095 },
      ].forEach(({ t, f0, f1, peak, d }) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f0, t);
        osc.frequency.exponentialRampToValueAtTime(f1, t + d);
        const g = ctx.createGain();
        const end = this.applyPercussiveEnvelope(g.gain, t, peak, d + 0.02);
        osc.connect(g);
        g.connect(this.dspInput!);
        osc.onended = () => this.safeDisconnect(osc, g);
        osc.start(t);
        osc.stop(end + 0.005);
      });
    }
  }

  /** Helicopter rotor chop bed (HPF >= 110 Hz, -14 dB headroom below transients) */
  public playDistantRotorMurmur(duration = 2.6, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const dur = Math.max(0.5, duration);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 110;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 460;

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(11.5, now);
    const lfoG = ctx.createGain();
    lfoG.gain.setValueAtTime(0.38, now);

    const modGate = ctx.createGain();
    modGate.gain.setValueAtTime(0.62, now);
    lfo.connect(lfoG);
    lfoG.connect(modGate.gain);

    const out = ctx.createGain();
    const envEnd = this.applySustainEnvelope(out.gain, now, 0.056, 0.2, 0.045, now + dur - 0.35, now + dur);

    src.connect(hp);
    hp.connect(lp);
    lp.connect(modGate);
    modGate.connect(out);
    out.connect(this.dspInput);
    src.onended = () => this.safeDisconnect(src, hp, lp, lfo, lfoG, modGate, out);
    src.start(now);
    lfo.start(now);
    src.stop(envEnd + 0.005);
    lfo.stop(envEnd + 0.005);
  }

  /** Heavy diesel armored column / truck / rail convoy bed (HPF >= 110 Hz, -14 dB headroom) */
  public playDieselConvoyRumble(duration = 2.8, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const dur = Math.max(0.5, duration);

    const eng = ctx.createOscillator();
    eng.type = 'sawtooth';
    eng.frequency.setValueAtTime(114, now);
    const sub = ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(171, now);

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 110;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 340;

    const tread = ctx.createBufferSource();
    tread.buffer = this.noiseBuffer;
    tread.loop = true;
    const treadBp = ctx.createBiquadFilter();
    treadBp.type = 'bandpass';
    treadBp.frequency.value = 310;
    treadBp.Q.value = 0.85;
    const treadG = ctx.createGain();
    treadG.gain.setValueAtTime(0.3, now);

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(7.2, now);
    const lfoG = ctx.createGain();
    lfoG.gain.setValueAtTime(0.22, now);
    const gate = ctx.createGain();
    gate.gain.setValueAtTime(0.78, now);
    lfo.connect(lfoG);
    lfoG.connect(gate.gain);

    const out = ctx.createGain();
    const envEnd = this.applySustainEnvelope(out.gain, now, 0.06, 0.18, 0.05, now + dur - 0.32, now + dur);

    eng.connect(hp);
    sub.connect(hp);
    hp.connect(lp);
    tread.connect(treadBp);
    treadBp.connect(treadG);
    treadG.connect(gate);
    lp.connect(gate);
    gate.connect(out);
    out.connect(this.dspInput);
    eng.onended = () =>
      this.safeDisconnect(eng, sub, hp, lp, tread, treadBp, treadG, lfo, lfoG, gate, out);
    eng.start(now);
    sub.start(now);
    tread.start(now);
    lfo.start(now);
    eng.stop(envEnd + 0.005);
    sub.stop(envEnd + 0.005);
    tread.stop(envEnd + 0.005);
    lfo.stop(envEnd + 0.005);
  }

  /** Smooth supersonic/fighter wing flypast jet whoosh */
  public playJetFlybyWhoosh(duration = 1.9, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const dur = Math.max(0.6, duration);
    const peakT = now + dur * 0.45;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(420, now);
    bp.frequency.exponentialRampToValueAtTime(1850, peakT);
    bp.frequency.exponentialRampToValueAtTime(320, now + dur);
    bp.Q.value = 1.1;

    const g = ctx.createGain();
    const envEnd = this.applySustainEnvelope(g.gain, now, 0.24, dur * 0.38, 0.18, now + dur * 0.65, now + dur);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.dspInput);
    src.onended = () => this.safeDisconnect(src, bp, g);
    src.start(now);
    src.stop(envEnd + 0.005);
  }

  /** FPV quadcopter buzz dive or USV drone boat motor surge ending in abrupt impact cut */
  public playDroneBuzzImpact(isBoat: boolean, duration = 4.5, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const dur = Math.max(0.9, duration);
    const hitAt = now + dur * 0.85;

    const buzz = ctx.createOscillator();
    buzz.type = 'sawtooth';
    buzz.frequency.setValueAtTime(isBoat ? 120 : 285, now);
    buzz.frequency.exponentialRampToValueAtTime(isBoat ? 195 : 560, hitAt);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(isBoat ? 420 : 1250, now);
    bp.frequency.exponentialRampToValueAtTime(isBoat ? 780 : 2400, hitAt);
    bp.Q.value = isBoat ? 1.2 : 2.2;

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(isBoat ? 18 : 36, now);
    const lfoG = ctx.createGain();
    lfoG.gain.setValueAtTime(0.28, now);
    const gate = ctx.createGain();
    gate.gain.setValueAtTime(0.72, now);
    lfo.connect(lfoG);
    lfoG.connect(gate.gain);

    const envG = ctx.createGain();
    const envEnd = this.applySustainEnvelope(
      envG.gain,
      now,
      isBoat ? 0.24 : 0.2,
      0.16,
      isBoat ? 0.22 : 0.18,
      hitAt - 0.04,
      hitAt,
    );

    buzz.connect(bp);
    bp.connect(gate);
    gate.connect(envG);
    envG.connect(this.dspInput);
    buzz.onended = () => this.safeDisconnect(buzz, bp, lfo, lfoG, gate, envG);
    buzz.start(now);
    lfo.start(now);
    buzz.stop(envEnd + 0.005);
    lfo.stop(envEnd + 0.005);

    if (isBoat) {
      this.playRushingWater(Math.max(0.6, dur * 0.78), now);
    }

    // Impact crunch & abrupt signal static cut
    this.playExplosion(0.88, 0, hitAt);
    if (!isBoat) {
      this.playCockpitCrackle(hitAt + 0.02);
    }
  }

  /** Mechanical split-flap DEFCON board clicks */
  public playBoardFlipClicks(count = 5, spanSec = 3.2, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const n = Math.max(2, Math.min(8, count));
    const step = Math.max(0.18, spanSec / n);

    for (let i = 0; i < n; i++) {
      const t = now + i * step;
      const clack = ctx.createOscillator();
      clack.type = 'square';
      clack.frequency.setValueAtTime(640 - i * 45, t);
      clack.frequency.exponentialRampToValueAtTime(140, t + 0.045);
      const cg = ctx.createGain();
      const cEnd = this.applyPercussiveEnvelope(cg.gain, t, 0.22, 0.05);
      clack.connect(cg);
      cg.connect(this.dspInput);
      clack.onended = () => this.safeDisconnect(clack, cg);
      clack.start(t);
      clack.stop(cEnd + 0.005);

      const snap = ctx.createBufferSource();
      snap.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1950;
      bp.Q.value = 1.6;
      const sg = ctx.createGain();
      const sEnd = this.applyPercussiveEnvelope(sg.gain, t, 0.2, 0.04);
      snap.connect(bp);
      bp.connect(sg);
      sg.connect(this.dspInput);
      snap.onended = () => this.safeDisconnect(snap, bp, sg);
      snap.start(t, this.nextRand() * 0.3, sEnd - t + 0.004);
    }
  }

  /** Sharp downward digital access-revoked / carrier-lost cutoff beeps */
  public playAccessRevokedBeeps(atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const tones = [980, 620, 310];
    tones.forEach((freq, idx) => {
      const t = now + idx * 0.13;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      const g = ctx.createGain();
      const end = this.applyPercussiveEnvelope(g.gain, t, 0.2, idx === 2 ? 0.26 : 0.1);
      osc.connect(g);
      g.connect(this.dspInput!);
      osc.onended = () => this.safeDisconnect(osc, g);
      osc.start(t);
      osc.stop(end + 0.005);
    });
  }

  /** Distant muffled artillery rumble (HPF >= 95 Hz, light ambient level, strictly clamped to duration) */
  public playMuffledDistantRumble(duration = 2.0, atTime?: number): void {
    if (this.muted || duration <= 0.08) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const dur = Math.max(0.1, duration);
    const atk = Math.min(0.15, dur * 0.25);
    const relStart = Math.max(now + atk * 0.5, now + dur - Math.min(0.22, dur * 0.3));

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 95;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(220, now);
    lp.frequency.exponentialRampToValueAtTime(140, now + dur);

    const g = ctx.createGain();
    const envEnd = this.applySustainEnvelope(g.gain, now, 0.07, atk, 0.055, relStart, now + dur - 0.004);
    src.connect(hp);
    hp.connect(lp);
    lp.connect(g);
    g.connect(this.dspInput);
    src.onended = () => this.safeDisconnect(src, hp, lp, g);
    src.start(now);
    src.stop(Math.min(now + dur, envEnd + 0.002));
  }

  /** Continuous jet turbine / afterburner bed (HPF >= 110 Hz, -14 dB headroom below transients) */
  public playJetTurbineBed(duration = 4.5, isDroneOrRotor = false, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const dur = Math.max(0.5, duration);

    const air = ctx.createBufferSource();
    air.buffer = this.noiseBuffer;
    air.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 110;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(isDroneOrRotor ? 540 : 380, now);
    bp.frequency.linearRampToValueAtTime(isDroneOrRotor ? 760 : 820, now + dur * 0.52);
    bp.frequency.linearRampToValueAtTime(isDroneOrRotor ? 500 : 440, now + dur);
    bp.Q.value = isDroneOrRotor ? 1.2 : 0.8;

    const turb = ctx.createOscillator();
    turb.type = 'sawtooth';
    turb.frequency.setValueAtTime(isDroneOrRotor ? 190 : 125, now);
    turb.frequency.linearRampToValueAtTime(isDroneOrRotor ? 235 : 160, now + dur * 0.6);
    const turbLp = ctx.createBiquadFilter();
    turbLp.type = 'lowpass';
    turbLp.frequency.value = isDroneOrRotor ? 620 : 420;
    const turbG = ctx.createGain();
    turbG.gain.setValueAtTime(0.24, now);

    const out = ctx.createGain();
    const envEnd = this.applySustainEnvelope(
      out.gain,
      now,
      0.064,
      0.16,
      0.052,
      now + dur - 0.3,
      now + dur,
    );

    air.connect(hp);
    hp.connect(bp);
    bp.connect(out);
    turb.connect(turbLp);
    turbLp.connect(turbG);
    turbG.connect(out);
    out.connect(this.dspInput);

    air.onended = () => this.safeDisconnect(air, hp, bp, turb, turbLp, turbG, out);
    air.start(now);
    turb.start(now);
    air.stop(envEnd + 0.005);
    turb.stop(envEnd + 0.005);
  }

  /** Light outdoor wind ambiance (HPF >= 140 Hz, -14 dB headroom, strictly clamped to duration) */
  public playUrbanWindBed(duration = 4.5, atTime?: number): void {
    if (this.muted || duration <= 0.08) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const dur = Math.max(0.1, duration);
    const atk = Math.min(0.2, dur * 0.25);
    const relStart = Math.max(now + atk * 0.5, now + dur - Math.min(0.22, dur * 0.3));

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 140;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(420, now);
    bp.frequency.linearRampToValueAtTime(720, now + dur * 0.45);
    bp.frequency.linearRampToValueAtTime(460, now + dur);
    bp.Q.value = 1.15;

    const g = ctx.createGain();
    const envEnd = this.applySustainEnvelope(g.gain, now, 0.048, atk, 0.04, relStart, now + dur - 0.004);

    src.connect(hp);
    hp.connect(bp);
    bp.connect(g);
    g.connect(this.dspInput);
    src.onended = () => this.safeDisconnect(src, hp, bp, g);
    src.start(now);
    src.stop(Math.min(now + dur, envEnd + 0.002));
  }

  /** Ultra-dry command bunker room ventilation whisper (HPF >= 180 Hz, zero sub-bass hum) */
  public playCommandBunkerBed(duration = 4.5, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const dur = Math.max(0.5, duration);

    const vent = ctx.createBufferSource();
    vent.buffer = this.noiseBuffer;
    vent.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 180;
    const ventBp = ctx.createBiquadFilter();
    ventBp.type = 'bandpass';
    ventBp.frequency.value = 520;
    ventBp.Q.value = 0.9;

    const out = ctx.createGain();
    const envEnd = this.applySustainEnvelope(out.gain, now, 0.03, 0.18, 0.025, now + dur - 0.3, now + dur);

    vent.connect(hp);
    hp.connect(ventBp);
    ventBp.connect(out);
    out.connect(this.dspInput);

    vent.onended = () => this.safeDisconnect(vent, hp, ventBp, out);
    vent.start(now);
    vent.stop(envEnd + 0.005);
  }

  /** Crisp high-passed cyber / telemetry stream shimmer (no 220 Hz lowpass drone) */
  public playDigitalDataBed(duration = 4.5, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const dur = Math.max(0.5, duration);

    const stream = ctx.createBufferSource();
    stream.buffer = this.noiseBuffer;
    stream.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 600;
    const sBp = ctx.createBiquadFilter();
    sBp.type = 'bandpass';
    sBp.frequency.value = 1850;
    sBp.Q.value = 2.2;

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(9, now);
    const lfoG = ctx.createGain();
    lfoG.gain.setValueAtTime(0.3, now);
    const gate = ctx.createGain();
    gate.gain.setValueAtTime(0.7, now);
    lfo.connect(lfoG);
    lfoG.connect(gate.gain);

    const out = ctx.createGain();
    const envEnd = this.applySustainEnvelope(out.gain, now, 0.04, 0.14, 0.034, now + dur - 0.25, now + dur);

    stream.connect(hp);
    hp.connect(sBp);
    sBp.connect(gate);
    gate.connect(out);
    out.connect(this.dspInput);

    stream.onended = () => this.safeDisconnect(lfo, lfoG, gate, stream, hp, sBp, out);
    lfo.start(now);
    stream.start(now);
    lfo.stop(envEnd + 0.005);
    stream.stop(envEnd + 0.005);
  }

  /** Continuous crackling inferno / burning wreckage blaze + crisp ember pops (HPF >= 120 Hz, strictly clamped) */
  public playFireCrackleBed(duration = 4.5, atTime?: number): void {
    if (this.muted || duration <= 0.08) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const dur = Math.max(0.1, duration);
    const atk = Math.min(0.18, dur * 0.25);
    const relStart = Math.max(now + atk * 0.5, now + dur - Math.min(0.22, dur * 0.3));

    const blaze = ctx.createBufferSource();
    blaze.buffer = this.noiseBuffer;
    blaze.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 120;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(440, now);
    bp.Q.value = 0.75;
    const g = ctx.createGain();
    const envEnd = this.applySustainEnvelope(g.gain, now, 0.064, atk, 0.054, relStart, now + dur - 0.004);

    blaze.connect(hp);
    hp.connect(bp);
    bp.connect(g);
    g.connect(this.dspInput);
    blaze.onended = () => this.safeDisconnect(blaze, hp, bp, g);
    blaze.start(now);
    blaze.stop(Math.min(now + dur, envEnd + 0.002));

    const maxPopEnd = now + dur - 0.04;
    if (maxPopEnd <= now + 0.08) return;
    const pops = Math.max(1, Math.min(18, Math.floor(dur * 3.0)));
    for (let i = 0; i < pops; i++) {
      const popT = Math.min(maxPopEnd - 0.025, now + 0.06 + (i / pops) * Math.max(0.02, dur - 0.18) + this.nextRand() * 0.08);
      if (popT >= maxPopEnd - 0.015) continue;
      const snap = ctx.createBufferSource();
      snap.buffer = this.noiseBuffer;
      const snapHp = ctx.createBiquadFilter();
      snapHp.type = 'highpass';
      snapHp.frequency.value = 2600 + this.nextRand() * 1400;
      const sg = ctx.createGain();
      const sEnd = Math.min(now + dur - 0.005, this.applyPercussiveEnvelope(sg.gain, popT, 0.16, 0.018));
      snap.connect(snapHp);
      snapHp.connect(sg);
      sg.connect(this.dspInput);
      snap.onended = () => this.safeDisconnect(snap, snapHp, sg);
      snap.start(popT, this.nextRand() * 0.5, Math.max(0.01, sEnd - popT));
    }
  }
}

export { SoundEngine as CinemaAudioDSP };
