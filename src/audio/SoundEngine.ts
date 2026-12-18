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

  // Shared static WAV manifest cache across live preview & offline export instances
  private static sfxManifestUrl = '';
  private static sfxManifestLoaded = false;
  private static sfxManifestPromise: Promise<void> | null = null;
  private static sfxManifestEntries = new Map<string, { urls: string[]; gain: number }>();
  private static sfxRawBuffers = new Map<string, ArrayBuffer | null>();
  private static sfxDecodedByCtx = new WeakMap<BaseAudioContext, Map<string, AudioBuffer | null>>();

  private ctx: BaseAudioContext | null = null;
  private isOffline = false;
  private rngState = 0x517cc1b7;

  private dspInput: AudioNode | null = null;
  private sfxBus: GainNode | null = null;
  private sfxSubHpf: BiquadFilterNode | null = null;
  private lowShelf: BiquadFilterNode | null = null;
  private sfxHighShelf: BiquadFilterNode | null = null;
  private sfxLpf: BiquadFilterNode | null = null;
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
  private masterCompressor: DynamicsCompressorNode | null = null;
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
      this.sfxHighShelf,
      this.sfxLpf,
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
      this.masterCompressor,
      this.brickwallLimiter,
      this.brickwallClipper,
    );
    this.sfxBus = null;
    this.sfxHighShelf = null;
    this.sfxLpf = null;
    this.masterCompressor = null;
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
        this.sfxBus.gain.setValueAtTime(1.12, now);
        this.voGain.gain.setValueAtTime(0.95, now);
        this.lowShelf.gain.setValueAtTime(3.2, now);
        this.voPresence.gain.setValueAtTime(2.0, now);
        this.compressor.threshold.setValueAtTime(-16, now);
        this.compressor.ratio.setValueAtTime(5, now);
        break;
      case 'dialogue_focus':
        this.sfxBus.gain.setValueAtTime(0.8, now);
        this.voGain.gain.setValueAtTime(1.15, now);
        this.lowShelf.gain.setValueAtTime(1.5, now);
        this.voPresence.gain.setValueAtTime(4.0, now);
        this.compressor.threshold.setValueAtTime(-12, now);
        this.compressor.ratio.setValueAtTime(3.5, now);
        break;
      case 'cinematic':
      default:
        this.sfxBus.gain.setValueAtTime(1.0, now);
        this.voGain.gain.setValueAtTime(1.0, now);
        this.lowShelf.gain.setValueAtTime(2.5, now);
        this.voPresence.gain.setValueAtTime(2.5, now);
        this.compressor.threshold.setValueAtTime(-14, now);
        this.compressor.ratio.setValueAtTime(4, now);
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

  /** Applies gentle +1.5 dB SFX boost when no VO track is active (live preview or offline render). */
  public setNoVoSfxBoost(enabled: boolean): void {
    this.noVoSfxBoost = enabled;
    if (!this.sfxNoVoBoostGain) return;
    const target = enabled ? Math.pow(10, 1.5 / 20) : 1.0;
    const now = this.ctx ? Math.max(0, this.ctx.currentTime) : 0;
    if (this.isOffline || typeof this.sfxNoVoBoostGain.gain.setTargetAtTime !== 'function') {
      this.sfxNoVoBoostGain.gain.setValueAtTime(target, now);
    } else {
      this.sfxNoVoBoostGain.gain.setTargetAtTime(target, now, 0.02);
    }
  }

  private createSoftClipperCurve(drive = 1.12): Float32Array<ArrayBuffer> {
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
    // sfxBus -> sfxSubHpf (32Hz) -> lowShelf (+2.5dB @ 70Hz) -> sfxHighShelf (-3dB @ 4.8kHz) -> sfxLpf (12kHz) -> compressor -> softClipper -> sfxDropGain -> sfxNoVoBoostGain -> sfxDuckGain -> masterGain
    this.sfxSubHpf = ctx.createBiquadFilter();
    this.sfxSubHpf.type = 'highpass';
    this.sfxSubHpf.frequency.value = 32;

    this.lowShelf = ctx.createBiquadFilter();
    this.lowShelf.type = 'lowshelf';
    this.lowShelf.frequency.value = 70;
    this.lowShelf.gain.value = 2.5;

    this.sfxHighShelf = ctx.createBiquadFilter();
    this.sfxHighShelf.type = 'highshelf';
    this.sfxHighShelf.frequency.value = 4800;
    this.sfxHighShelf.gain.value = -3.0;

    this.sfxLpf = ctx.createBiquadFilter();
    this.sfxLpf.type = 'lowpass';
    this.sfxLpf.frequency.value = 12000;
    this.sfxLpf.Q.value = 0.7;

    this.compressor = ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -14;
    this.compressor.knee.value = 18;
    this.compressor.ratio.value = 4;
    this.compressor.attack.value = 0.004;
    this.compressor.release.value = 0.14;

    this.softClipper = ctx.createWaveShaper();
    this.softClipper.curve = this.createSoftClipperCurve(1.12);
    this.softClipper.oversample = '2x';

    this.sfxDropGain = ctx.createGain();
    this.sfxDropGain.gain.value = 1.0;

    this.sfxNoVoBoostGain = ctx.createGain();
    this.sfxNoVoBoostGain.gain.value = this.noVoSfxBoost ? Math.pow(10, 1.5 / 20) : 1.0;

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

    // Master Mix -> Soft-Knee Glue Compressor -> Soft-Knee Limiter -> -1 dBTP Ceiling -> destination
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.isOffline ? 0.88 : 0.65;

    this.masterCompressor = ctx.createDynamicsCompressor();
    this.masterCompressor.threshold.value = -6;
    this.masterCompressor.knee.value = 16;
    this.masterCompressor.ratio.value = 4;
    this.masterCompressor.attack.value = 0.003;
    this.masterCompressor.release.value = 0.12;

    this.brickwallLimiter = ctx.createDynamicsCompressor();
    this.brickwallLimiter.threshold.value = -1.8;
    this.brickwallLimiter.knee.value = 6;
    this.brickwallLimiter.ratio.value = 12;
    this.brickwallLimiter.attack.value = 0.001;
    this.brickwallLimiter.release.value = 0.08;

    this.brickwallClipper = ctx.createWaveShaper();
    this.brickwallClipper.curve = this.createBrickwallCurve();
    this.brickwallClipper.oversample = '4x';

    this.sfxBus = ctx.createGain();
    this.sfxBus.gain.value = 1.0;

    this.sfxBus.connect(this.sfxSubHpf);
    this.sfxSubHpf.connect(this.lowShelf);
    this.lowShelf.connect(this.sfxHighShelf);
    this.sfxHighShelf.connect(this.sfxLpf);
    this.sfxLpf.connect(this.compressor);
    this.compressor.connect(this.softClipper);
    this.softClipper.connect(this.sfxDropGain);
    this.sfxDropGain.connect(this.sfxNoVoBoostGain);
    this.sfxNoVoBoostGain.connect(this.sfxDuckGain);
    this.sfxDuckGain.connect(this.masterGain);

    this.voInput.connect(this.voPresence);
    this.voPresence.connect(this.voCompressor);
    this.voCompressor.connect(this.voGain);
    this.voGain.connect(this.masterGain);

    this.masterGain.connect(this.masterCompressor);
    this.masterCompressor.connect(this.brickwallLimiter);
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
    const prevGain = this.sfxBus ? this.sfxBus.gain.value : 1.0;
    this.safeDisconnect(this.sfxBus);
    const freshBus = this.ctx.createGain();
    freshBus.gain.value = Number.isFinite(prevGain) ? prevGain : 1.0;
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

  private static normalizeSfxKey(raw: string): string {
    return raw
      .trim()
      .toLowerCase()
      .replace(/\.wav$/i, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
  }

  private static resolveSfxUrl(file: string): string | null {
    const cleaned = file.trim().replace(/\\/g, '/').replace(/^\.\//, '');
    if (!cleaned || /^(https?:|data:|javascript:|blob:)/i.test(cleaned) || cleaned.includes('..')) {
      return null;
    }
    if (cleaned.startsWith('/')) return cleaned;
    if (cleaned.startsWith('public/assets/')) return `/${cleaned.slice('public/'.length)}`;
    if (cleaned.startsWith('assets/')) return `/${cleaned}`;
    if (cleaned.startsWith('sfx/')) return `/assets/${cleaned}`;
    return `/assets/sfx/${cleaned}`;
  }

  private static addManifestEntry(key: string, urls: string[], gain: number): void {
    const norm = SoundEngine.normalizeSfxKey(key);
    if (!norm || urls.length === 0) return;
    const safeGain = Number.isFinite(gain) ? Math.max(0.05, Math.min(2.0, gain)) : 1.0;
    const existing = SoundEngine.sfxManifestEntries.get(norm);
    if (existing) {
      const merged = Array.from(new Set([...existing.urls, ...urls]));
      SoundEngine.sfxManifestEntries.set(norm, { urls: merged, gain: existing.gain });
    } else {
      SoundEngine.sfxManifestEntries.set(norm, { urls: Array.from(new Set(urls)), gain: safeGain });
    }
    for (const u of urls) {
      const base = u.split('/').pop() ?? '';
      const baseKey = SoundEngine.normalizeSfxKey(base);
      if (baseKey && baseKey !== norm && !SoundEngine.sfxManifestEntries.has(baseKey)) {
        SoundEngine.sfxManifestEntries.set(baseKey, { urls: [u], gain: safeGain });
      }
    }
  }

  private static registerManifestObject(obj: Record<string, unknown>, depth = 0): void {
    if (depth > 3) return;
    const nestedKeys = new Set(['map', 'cues', 'sfx', 'files', 'entries']);
    for (const [rawKey, value] of Object.entries(obj)) {
      if (value == null) continue;
      if (typeof value === 'string') {
        const url = SoundEngine.resolveSfxUrl(value);
        if (url) SoundEngine.addManifestEntry(rawKey, [url], 1.0);
        continue;
      }
      if (Array.isArray(value)) {
        const urls = value
          .filter((item): item is string => typeof item === 'string')
          .map((item) => SoundEngine.resolveSfxUrl(item))
          .filter((u): u is string => Boolean(u));
        if (urls.length > 0) SoundEngine.addManifestEntry(rawKey, urls, 1.0);
        continue;
      }
      if (typeof value === 'object') {
        const rec = value as Record<string, unknown>;
        if (nestedKeys.has(rawKey.toLowerCase()) && !('file' in rec) && !('path' in rec) && !('url' in rec) && !('src' in rec)) {
          SoundEngine.registerManifestObject(rec, depth + 1);
          continue;
        }
        const gain = typeof rec.gain === 'number' ? rec.gain : typeof rec.volume === 'number' ? rec.volume : 1.0;
        const single = rec.file ?? rec.path ?? rec.url ?? rec.src;
        if (typeof single === 'string') {
          const url = SoundEngine.resolveSfxUrl(single);
          if (url) SoundEngine.addManifestEntry(rawKey, [url], gain);
          continue;
        }
        const list = rec.files ?? rec.urls ?? rec.variants ?? rec.sources;
        if (Array.isArray(list)) {
          const urls = list
            .filter((item): item is string => typeof item === 'string')
            .map((item) => SoundEngine.resolveSfxUrl(item))
            .filter((u): u is string => Boolean(u));
          if (urls.length > 0) SoundEngine.addManifestEntry(rawKey, urls, gain);
          continue;
        }
        SoundEngine.registerManifestObject(rec, depth + 1);
      }
    }
  }

  private static async fetchRawWav(url: string): Promise<ArrayBuffer | null> {
    if (SoundEngine.sfxRawBuffers.has(url)) {
      return SoundEngine.sfxRawBuffers.get(url) ?? null;
    }
    try {
      const res = await fetch(url);
      const ct = res.headers.get('content-type') || '';
      if (!res.ok || /text\/html/i.test(ct)) {
        SoundEngine.sfxRawBuffers.set(url, null);
        return null;
      }
      const buf = await res.arrayBuffer();
      if (buf.byteLength < 44) {
        SoundEngine.sfxRawBuffers.set(url, null);
        return null;
      }
      SoundEngine.sfxRawBuffers.set(url, buf);
      return buf;
    } catch {
      SoundEngine.sfxRawBuffers.set(url, null);
      return null;
    }
  }

  private static async ensureSfxManifestFetched(manifestUrl: string): Promise<void> {
    if (typeof fetch !== 'function') return;
    if (SoundEngine.sfxManifestLoaded && SoundEngine.sfxManifestUrl === manifestUrl) return;
    if (SoundEngine.sfxManifestPromise && SoundEngine.sfxManifestUrl === manifestUrl) {
      await SoundEngine.sfxManifestPromise;
      return;
    }
    SoundEngine.sfxManifestUrl = manifestUrl;
    SoundEngine.sfxManifestEntries.clear();
    const job = (async () => {
      try {
        const res = await fetch(manifestUrl);
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || /text\/html/i.test(ct)) {
          SoundEngine.sfxManifestLoaded = true;
          return;
        }
        const parsed: unknown = await res.json();
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          SoundEngine.registerManifestObject(parsed as Record<string, unknown>);
        }
        SoundEngine.sfxManifestLoaded = true;

        const uniqueUrls = new Set<string>();
        for (const entry of SoundEngine.sfxManifestEntries.values()) {
          for (const u of entry.urls) uniqueUrls.add(u);
        }
        const list = Array.from(uniqueUrls);
        for (let i = 0; i < list.length; i += 8) {
          await Promise.all(list.slice(i, i + 8).map((u) => SoundEngine.fetchRawWav(u)));
        }
      } catch {
        // Leave manifest unloaded on transient failure; callers stay silent for unmapped cues
      } finally {
        SoundEngine.sfxManifestPromise = null;
      }
    })();
    SoundEngine.sfxManifestPromise = job;
    await job;
  }

  private async decodeCachedWav(
    ctx: BaseAudioContext,
    url: string,
    cache: Map<string, AudioBuffer | null>,
  ): Promise<AudioBuffer | null> {
    if (cache.has(url)) return cache.get(url) ?? null;
    const raw = SoundEngine.sfxRawBuffers.get(url);
    if (!raw) {
      cache.set(url, null);
      return null;
    }
    try {
      const decoded = await ctx.decodeAudioData(raw.slice(0));
      cache.set(url, decoded);
      return decoded;
    } catch {
      cache.set(url, null);
      return null;
    }
  }

  /**
   * Loads `public/assets/sfx/sfx_map.json`, fetches mapped WAV buffers once, and decodes
   * them into the active AudioContext / OfflineAudioContext. Safe on code-only branches
   * where `/assets/sfx/` is absent (rejects SPA HTML fallback responses cleanly).
   */
  public async preloadSfxManifest(manifestUrl = '/assets/sfx/sfx_map.json'): Promise<number> {
    await SoundEngine.ensureSfxManifestFetched(manifestUrl);
    const ctx = this.ctx;
    if (!ctx || SoundEngine.sfxManifestEntries.size === 0) return 0;

    let decodedMap = SoundEngine.sfxDecodedByCtx.get(ctx);
    if (!decodedMap) {
      decodedMap = new Map<string, AudioBuffer | null>();
      SoundEngine.sfxDecodedByCtx.set(ctx, decodedMap);
    }

    const uniqueUrls = new Set<string>();
    for (const entry of SoundEngine.sfxManifestEntries.values()) {
      for (const u of entry.urls) uniqueUrls.add(u);
    }
    const list = Array.from(uniqueUrls);
    for (let i = 0; i < list.length; i += 8) {
      await Promise.all(list.slice(i, i + 8).map((u) => this.decodeCachedWav(ctx, u, decodedMap)));
    }

    let ready = 0;
    for (const buf of decodedMap.values()) {
      if (buf) ready += 1;
    }
    return ready;
  }

  /** Plays a preloaded real WAV cue routed through `this.dspInput`. Returns `true` if played. */
  public playMappedWav(
    keys: string | readonly string[],
    atTime?: number,
    opts?: { gain?: number; pan?: number; maxDuration?: number; loop?: boolean },
  ): boolean {
    if (this.muted || !this.ctx || !this.dspInput || SoundEngine.sfxManifestEntries.size === 0) {
      return false;
    }
    const ctx = this.ctx;
    const decodedMap = SoundEngine.sfxDecodedByCtx.get(ctx);
    if (!decodedMap || decodedMap.size === 0) return false;

    const candidates = typeof keys === 'string' ? [keys] : keys;
    let matchedEntry: { urls: string[]; gain: number } | undefined;
    for (const rawKey of candidates) {
      const norm = SoundEngine.normalizeSfxKey(rawKey);
      if (!norm) continue;
      const found = SoundEngine.sfxManifestEntries.get(norm);
      if (found) {
        matchedEntry = found;
        break;
      }
    }
    if (!matchedEntry) return false;

    const readyBuffers: AudioBuffer[] = [];
    for (const url of matchedEntry.urls) {
      const buf = decodedMap.get(url);
      if (buf && buf.duration > 0.005) readyBuffers.push(buf);
    }
    if (readyBuffers.length === 0) return false;

    const chosen = readyBuffers[Math.floor(this.nextRand() * readyBuffers.length) % readyBuffers.length];
    const t0 = this.resolveTime(ctx, atTime);
    const shouldLoop = Boolean(opts?.loop && opts?.maxDuration && opts.maxDuration > chosen.duration);
    const requestedDur = opts?.maxDuration !== undefined ? Math.max(0.015, opts.maxDuration) : chosen.duration;
    const playDur = shouldLoop ? requestedDur : Math.min(requestedDur, chosen.duration);
    if (playDur <= 0.008) return false;

    const peak = Math.max(0.005, Math.min(1.5, (opts?.gain ?? 0.85) * matchedEntry.gain));
    const fadeIn = Math.min(SoundEngine.CLICK_RAMP_SEC, playDur * 0.25);
    const fadeOut = Math.min(0.012, playDur * 0.3);
    const holdEnd = Math.max(t0 + fadeIn, t0 + playDur - fadeOut);
    const endT = t0 + playDur;

    const panner = this.createPanner(ctx, opts?.pan ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = chosen;
    src.loop = shouldLoop;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(peak, t0 + fadeIn);
    gain.gain.setValueAtTime(peak, holdEnd);
    gain.gain.linearRampToValueAtTime(0, endT);

    src.connect(gain);
    gain.connect(panner.node);
    src.onended = () => {
      this.safeDisconnect(src, gain);
      panner.dispose();
    };
    src.start(t0);
    src.stop(endT + 0.005);
    return true;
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
    opts?: { gain?: number; duck?: boolean; duckDb?: number; maxDuration?: number },
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.voInput) return;

    const t0 = this.resolveTime(ctx, atTime);
    const dur =
      typeof opts?.maxDuration === 'number' && opts.maxDuration > 0.02
        ? Math.min(buffer.duration, opts.maxDuration)
        : Math.max(0.01, buffer.duration);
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

    src.start(t0, 0, dur + 0.005);
    src.stop(endT + 0.008);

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
    if (
      this.playMappedWav(['tension_bed', 'drone_bed', 'dark_drone', 'underscore', 'ambience'], t0, {
        gain: Math.min(0.6, level * 2.4),
        maxDuration: duration,
        loop: true,
      })
    ) {
      return;
    }
    const fadeIn = Math.min(0.08, duration * 0.2);
    const fadeOut = Math.min(0.25, duration * 0.25);
    const susEnd = Math.max(t0 + fadeIn + 0.01, t0 + duration - fadeOut);

    const drone = ctx.createOscillator();
    drone.type = 'sine';
    drone.frequency.setValueAtTime(55, t0);

    const harm = ctx.createOscillator();
    harm.type = 'sine';
    harm.frequency.setValueAtTime(110, t0);

    const midHarm = ctx.createOscillator();
    midHarm.type = 'sine';
    midHarm.frequency.setValueAtTime(165, t0);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(260, t0);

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
        this.playMappedWav(['beat_one', 'braam', 'impact_hit', 'sub_drop', 'boom_hit'], t0 + 0.02, {
          gain: 0.9,
          maxDuration: dur,
        });
      }
      if (sfxTag && this.playMappedWav([sfxTag, sfxTag.toLowerCase()], t0 + 0.04, { maxDuration: dur })) {
        return;
      }
      if (this.playMappedWav([v, v.toLowerCase()], t0 + 0.04, { maxDuration: dur })) {
        return;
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

      // Clean fallback: play mapped ambient bed only (never harsh synthesized placeholder beeps)
      this.playMappedWav(['tactical_bed', 'ambience', 'room_tone'], t0 + 0.08, {
        gain: 0.5,
        maxDuration: dur,
      });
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
        if (this.playMappedWav(['fire_burn', 'fire_crackle', 'fire', 'inferno'], t0, { gain: 0.85, maxDuration: dur, loop: true })) {
          return;
        }
        this.playFireCrackleBed(dur, t0);
        this.playMuffledDistantRumble(dur, t0);
      } else if (tail === 'rain_storm') {
        if (this.playMappedWav(['rain_storm', 'rain', 'storm'], t0, { gain: 0.85, maxDuration: dur, loop: true })) {
          return;
        }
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
    if (this.playMappedWav(['rifle', 'rifle_shot', 'gunshot', 'gunfire', 'rifle_burst'], now, { pan, gain: 0.85 })) {
      return;
    }

    this.playLayeredGunshot(ctx, pan, 1.0, atTime);
  }

  public playHeavyGun(pan = 0, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = this.resolveTime(ctx, atTime);
    if (atTime === undefined && now - this.lastHmgTime < 0.052) return;
    if (atTime === undefined) this.lastHmgTime = now;
    if (this.playMappedWav(['heavy_gun', 'hmg', 'machine_gun', 'ciws', 'autocannon', 'gunfire'], now, { pan, gain: 0.9 })) {
      return;
    }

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

    let remaining = 3;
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

    // Layer 3: Distant Blast Echo / Tail Reflection (+0.045s)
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
    if (this.playMappedWav(['tank_fire', 'tank_cannon', 'cannon_fire', 'cannon', 'artillery'], now, { pan, gain: 0.95 })) {
      return;
    }
    const panner = this.createPanner(ctx, pan);
    const out = panner.node;

    let remaining = 2;
    const markDone = () => {
      if (--remaining === 0) panner.dispose();
    };

    // 1) Warm Sub-Bass Chest Thump (210Hz -> 20Hz)
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(210, now);
    sub.frequency.exponentialRampToValueAtTime(20, now + 0.55);
    const subGain = ctx.createGain();
    const subEnd = this.applyPercussiveEnvelope(subGain.gain, now, 0.92, 0.5);
    sub.connect(subGain);
    subGain.connect(out);
    sub.onended = () => {
      this.safeDisconnect(sub, subGain);
      markDone();
    };
    sub.start(now);
    sub.stop(subEnd + 0.005);

    // 2) Wide Muzzle Noise Blast & Shockwave Tail
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2800, now);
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
  }

  public playMortarFire(pan = 0, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = this.resolveTime(ctx, atTime);
    if (this.playMappedWav(['mortar', 'mortar_fire', 'artillery'], now, { pan, gain: 0.85 })) return;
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
    if (this.playMappedWav(['missile_launch', 'missile', 'rocket_launch', 'sam_launch'], now, { pan, gain: 0.9 })) {
      return;
    }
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
    this.playMappedWav(['reload', 'reload_click', 'gun_reload', 'mag_click'], atTime, { pan, gain: 0.7 });
  }

  /** JET_CLOSEUP: Wing-rail air-to-air missile ignition shriek */
  public playJetMissile(pan = 0, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = this.resolveTime(ctx, atTime);
    if (this.playMappedWav(['jet_missile', 'missile_launch', 'missile'], now, { pan, gain: 0.85 })) return;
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
    if (this.playMappedWav(['radio_ptt', 'radio_click', 'radio', 'comms'], now, { pan, gain: 0.65 })) return;

    const panner = this.createPanner(ctx, pan);
    const out = panner.node;

    let remaining = 1;
    const markDone = () => {
      if (--remaining === 0) panner.dispose();
    };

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

    this.playMappedWav(
      muffledBunker
        ? ['bunker_alarm', 'alarm_klaxon', 'alarm', 'siren']
        : ['naval_horn', 'naval_klaxon', 'klaxon', 'siren', 'air_raid', 'alarm'],
      now,
      { gain: 0.8 },
    );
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
  public playKeyTurnClick(_slotIndex = 0, atTime?: number): void {
    if (this.muted) return;
    this.playMappedWav(['key_turn', 'key_click', 'switch_click', 'click'], atTime, { gain: 0.65 });
  }

  /** Act 1: Big red LAUNCH trigger slam */
  public playLaunchSlam(atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    if (this.playMappedWav(['launch_slam', 'impact', 'slam', 'thud'], now, { gain: 0.9 })) return;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.26);
    const gain = ctx.createGain();
    const oscEnd = this.applyPercussiveEnvelope(gain.gain, now, 0.72, 0.3);
    osc.connect(gain);
    gain.connect(this.dspInput);
    osc.onended = () => this.safeDisconnect(osc, gain);
    osc.start(now);
    osc.stop(oscEnd + 0.005);
  }

  /** Supersonic Rocket Booster Exhaust Roar & Ignition Hiss (zero truck rumble) */
  public playRocketRoar(duration = 2.2, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const dur = Math.max(0.4, duration);
    if (this.playMappedWav(['rocket_roar', 'rocket', 'missile_roar', 'afterburner'], now, { gain: 0.85, maxDuration: dur })) {
      return;
    }

    // High-pressure solid-propellant/hydrogen combustion roar (wide bandpass noise)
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
    const nEnd = this.applySustainEnvelope(gain.gain, now, 0.72, 0.25, 0.64, now + dur - 0.3, now + dur);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.dspInput);
    src.onended = () => this.safeDisconnect(src, bp, gain);
    src.start(now);
    src.stop(nEnd + 0.005);
  }

  /** Act 3: Metallic clunk on stage separation */
  public playStageSepClunk(atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    if (this.playMappedWav(['stage_sep', 'metal_clunk', 'clunk', 'impact'], now, { gain: 0.85 })) return;

    const ping = ctx.createOscillator();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(220, now);
    ping.frequency.exponentialRampToValueAtTime(64, now + 0.17);
    const pGain = ctx.createGain();
    const pingEnd = this.applyPercussiveEnvelope(pGain.gain, now, 0.52, 0.19);
    ping.connect(pGain);
    pGain.connect(this.dspInput);
    ping.onended = () => this.safeDisconnect(ping, pGain);
    ping.start(now);
    ping.stop(pingEnd + 0.005);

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
    if (this.playMappedWav(['reentry', 'reentry_whistle', 'missile_incoming', 'whoosh'], now, { gain: 0.85, maxDuration: dur })) {
      return;
    }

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

    const amp = Math.min(2.5, Math.max(0.35, intensity * this.explosionPunch));
    if (
      this.playMappedWav(
        ['explosion', 'blast', 'boom', 'impact', 'intercept_blast', 'artillery_impact'],
        now,
        { pan, gain: Math.min(1.0, 0.55 * amp) },
      )
    ) {
      return;
    }

    const panner = this.createPanner(ctx, pan);
    const out = panner.node;
    this.scheduleDuckingWindow(now, now + 0.75, { duckDb: this.ambientDuckDepthDb });

    let remaining = 2;
    const markDone = () => {
      if (--remaining === 0) panner.dispose();
    };

    const osc = ctx.createOscillator();
    osc.type = 'sine';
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

    this.playMappedWav(['nuke_flash', 'ear_ring', 'flashbang'], now, { gain: 0.45 });
  }

  /** Act 4 Boom: Massive 110 Hz -> 28 Hz sub-bass shockwave + layered glass-shatter crackle */
  public playNukeBoom(withGlassShatter = true, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    if (this.playMappedWav(['nuke_boom', 'nuclear_explosion', 'big_explosion', 'explosion'], now, { gain: 1.0 })) {
      return;
    }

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
    if (this.playMappedWav(['chopper_mayday', 'helicopter', 'rotor'], now, { gain: 0.8, maxDuration: dur })) return;

    const rotorSub = ctx.createOscillator();
    rotorSub.type = 'sine';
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
    this.playMappedWav(['cockpit_warning', 'master_caution', 'warning_beep', 'radar_lock', 'alarm'], atTime, {
      gain: 0.7,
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
    if (this.playMappedWav(['radio_squelch', 'radio_static', 'radio', 'comms'], now, { gain: 0.6 })) return;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2100, now);
    bp.frequency.exponentialRampToValueAtTime(1400, now + 0.34);
    bp.Q.value = 1.9;
    const g = ctx.createGain();
    const sEnd = this.applySustainEnvelope(g.gain, now, 0.28, 0.004, 0.24, now + 0.22, now + 0.38);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.dspInput);
    src.onended = () => this.safeDisconnect(src, bp, g);
    src.start(now, 0.05, sEnd - now + 0.005);
  }

  /** SHIP_SINKING: Deep metallic hull-crunch + steel buckling clang */
  public playShipHullCrunch(atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    if (this.playMappedWav(['ship_crunch', 'hull_crunch', 'explosion', 'impact'], now, { gain: 0.9 })) return;

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(125, now);
    sub.frequency.exponentialRampToValueAtTime(26, now + 0.65);
    const sGain = ctx.createGain();
    const subEnd = this.applyPercussiveEnvelope(sGain.gain, now, 0.78, 0.7);
    sub.connect(sGain);
    sGain.connect(this.dspInput);
    sub.onended = () => this.safeDisconnect(sub, sGain);
    sub.start(now);
    sub.stop(subEnd + 0.005);

    [165, 240].forEach((freq, idx) => {
      const m = ctx.createOscillator();
      m.type = 'sine';
      const st = now + idx * 0.04;
      m.frequency.setValueAtTime(freq, st);
      m.frequency.exponentialRampToValueAtTime(freq * 0.58, now + 0.52);
      const mg = ctx.createGain();
      const mEnd = this.applyPercussiveEnvelope(mg.gain, st, 0.12, Math.max(0.15, 0.52 - idx * 0.04));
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
    if (this.playMappedWav(['ship_groan', 'hull_groan', 'metal_groan', 'sub_groan'], now, { gain: 0.75, maxDuration: dur })) {
      return;
    }

    [114, 172, 246].forEach((baseFreq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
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
    this.playMappedWav(['orbit_hum', 'satellite', 'space_hum', 'ambience'], atTime, {
      gain: 0.45,
      maxDuration: Math.max(0.7, duration),
      loop: true,
    });
  }

  public playOrbitLaserPing(locked = false, atTime?: number): void {
    if (this.muted) return;
    this.playMappedWav(
      locked ? ['radar_lock', 'sonar_ping', 'laser_ping', 'ping'] : ['radar_ping', 'sonar_ping', 'ping'],
      atTime,
      { gain: 0.65 },
    );
  }

  /** TANK_INTERIOR_CREW: Heavy steel breech slam & hydraulic lock clunk */
  public playBreechSlam(atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    if (this.playMappedWav(['breech_slam', 'reload', 'slam', 'thud'], now, { gain: 0.85 })) return;

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(165, now);
    sub.frequency.exponentialRampToValueAtTime(38, now + 0.18);
    const sg = ctx.createGain();
    const subEnd = this.applyPercussiveEnvelope(sg.gain, now, 0.62, 0.2);
    sub.connect(sg);
    sg.connect(this.dspInput);
    sub.onended = () => this.safeDisconnect(sub, sg);
    sub.start(now);
    sub.stop(subEnd + 0.005);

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
    this.playMappedWav(['armor_breach', 'ricochet', 'metal_spark', 'spark'], atTime, { gain: 0.75 });
  }

  /** MEDIC_CPR_EVAC: Pressurized red signal flare hiss + rhythmic chest compression thump */
  public playFlareHiss(duration = 4.6, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const dur = Math.max(0.5, duration);
    if (this.playMappedWav(['flare', 'flare_hiss', 'hiss'], now, { gain: 0.7, maxDuration: dur })) return;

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
    if (this.playMappedWav(['footstep', 'boot_step', 'march', 'steps'], now, { gain: 0.65 })) return;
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
    if (this.playMappedWav(['room_tone', 'ambience'], now, { gain: 0.4, maxDuration: dur, loop: true })) return;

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
    if (this.playMappedWav(['paper_rustle', 'paper', 'dossier'], now, { gain: 0.65 })) return;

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
    if (this.playMappedWav(['stamp', 'stamp_thud', 'thud', 'table_slam'], now, { gain: 0.85 })) return;

    // 1. Woody desk body drop
    const body = ctx.createOscillator();
    body.type = 'sine';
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
    if (this.playMappedWav(['table_slam', 'slam', 'thud', 'impact'], now, { gain: 0.85 })) return;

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
    this.playMappedWav(['pen_scratch', 'signature', 'chime', 'diplomatic'], atTime, { gain: 0.65 });
  }

  /** Crisp 3-note newsroom breaking-bulletin chime (WAV-only) */
  public playBroadcastChime(atTime?: number): void {
    if (this.muted) return;
    this.playMappedWav(['broadcast_chime', 'breaking_news', 'news_chime', 'news_sting'], atTime, { gain: 0.7 });
  }

  /** Digital telemetry / cyber / ticker micro-ticks (WAV-only) */
  public playTelemetryTicks(_count = 6, atTime?: number): void {
    if (this.muted) return;
    this.playMappedWav(['telemetry_ticks', 'ticker', 'data_ticks', 'typing'], atTime, { gain: 0.55 });
  }

  /** High-command red hotline telephone ring (WAV-only) */
  public playPhoneRing(atTime?: number): void {
    if (this.muted) return;
    this.playMappedWav(['phone_ring', 'red_phone', 'hotline', 'telephone'], atTime, { gain: 0.7 });
  }

  /** High-passed industrial / reactor mechanical hum (>= 110 Hz, -14 dB headroom) */
  public playIndustrialHum(duration = 3.0, freq = 114, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const dur = Math.max(0.5, duration);
    if (this.playMappedWav(['industrial_hum', 'factory_hum', 'reactor_hum'], now, { gain: 0.45, maxDuration: dur, loop: true })) {
      return;
    }
    const baseF = Math.max(110, freq);

    const f1 = ctx.createOscillator();
    f1.type = 'sine';
    f1.frequency.setValueAtTime(baseF, now);
    const f2 = ctx.createOscillator();
    f2.type = 'sine';
    f2.frequency.setValueAtTime(baseF * 2, now);
    const f3 = ctx.createOscillator();
    f3.type = 'sine';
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
    if (this.playMappedWav(['industrial_press', 'press', 'hydraulic', 'factory'], now, { gain: 0.75 })) return;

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

    // 2. Heavy steel press thump
    const clangAt = now + 0.12;
    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(145, clangAt);
    thump.frequency.exponentialRampToValueAtTime(52, clangAt + 0.1);
    const tG = ctx.createGain();
    const tEnd = this.applyPercussiveEnvelope(tG.gain, clangAt, 0.28, 0.12);
    thump.connect(tG);
    tG.connect(this.dspInput);
    thump.onended = () => this.safeDisconnect(thump, tG);
    thump.start(clangAt);
    thump.stop(tEnd + 0.005);
  }

  /** Crisp randomized Geiger counter radiation clicks */
  public playGeigerClicks(count = 10, durationSec = 2.8, atTime?: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const n = Math.max(2, Math.min(24, count));
    const span = Math.max(0.5, durationSec);
    if (this.playMappedWav(['geiger', 'geiger_clicks', 'radiation'], now, { gain: 0.7, maxDuration: span })) return;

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
    if (this.playMappedWav(['heartbeat', 'tension_heartbeat'], now, { gain: 0.75 })) return;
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
    if (this.playMappedWav(['helicopter', 'rotor', 'chopper', 'helo'], now, { gain: 0.75, maxDuration: dur })) return;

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
    if (this.playMappedWav(['tank_engine', 'diesel_rumble', 'convoy', 'engine_rumble'], now, { gain: 0.7, maxDuration: dur })) {
      return;
    }

    const eng = ctx.createOscillator();
    eng.type = 'sine';
    eng.frequency.setValueAtTime(114, now);
    const sub = ctx.createOscillator();
    sub.type = 'sine';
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
    if (this.playMappedWav(['jet_flyby', 'fighter_jet', 'jet_pass', 'jet', 'whoosh'], now, { gain: 0.85, maxDuration: dur })) {
      return;
    }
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

    if (
      this.playMappedWav(
        isBoat ? ['usv_boat', 'boat_engine', 'drone_boat'] : ['fpv_drone', 'drone_buzz', 'drone'],
        now,
        { gain: 0.75, maxDuration: dur },
      )
    ) {
      return;
    }

    if (isBoat) {
      this.playRushingWater(Math.max(0.6, dur * 0.78), now);
    }

    // Impact crunch & abrupt signal static cut (raw sawtooth buzz stripped)
    this.playExplosion(0.88, 0, hitAt);
    if (!isBoat) {
      this.playCockpitCrackle(hitAt + 0.02);
    }
  }

  /** Mechanical split-flap DEFCON board clicks (WAV-only) */
  public playBoardFlipClicks(_count = 5, _spanSec = 3.2, atTime?: number): void {
    if (this.muted) return;
    this.playMappedWav(['board_flip', 'defcon_flip', 'split_flap', 'ticker', 'click'], atTime, { gain: 0.65 });
  }

  /** Downward digital access-revoked / carrier-lost cutoff beeps (WAV-only) */
  public playAccessRevokedBeeps(atTime?: number): void {
    if (this.muted) return;
    this.playMappedWav(['access_revoked', 'access_denied', 'error_beep', 'alarm'], atTime, { gain: 0.65 });
  }

  /** Distant muffled artillery rumble (HPF >= 95 Hz, light ambient level, strictly clamped to duration) */
  public playMuffledDistantRumble(duration = 2.0, atTime?: number): void {
    if (this.muted || duration <= 0.08) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const dur = Math.max(0.1, duration);
    if (this.playMappedWav(['distant_rumble', 'rumble', 'artillery_distant'], now, { gain: 0.55, maxDuration: dur, loop: true })) {
      return;
    }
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
    if (this.playMappedWav(['jet_turbine', 'jet_engine', 'afterburner', 'jet'], now, { gain: 0.65, maxDuration: dur })) {
      return;
    }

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
    turb.type = 'sine';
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
    if (this.playMappedWav(['wind', 'urban_wind', 'wind_bed', 'ambience'], now, { gain: 0.45, maxDuration: dur, loop: true })) {
      return;
    }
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
    if (this.playMappedWav(['bunker_bed', 'command_bunker', 'room_tone', 'ambience'], now, { gain: 0.45, maxDuration: dur, loop: true })) {
      return;
    }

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
    this.playMappedWav(['digital_data', 'cyber_bed', 'data_bed', 'server_room'], atTime, {
      gain: 0.5,
      maxDuration: Math.max(0.5, duration),
      loop: true,
    });
  }

  /** Continuous crackling inferno / burning wreckage blaze + crisp ember pops (HPF >= 120 Hz, strictly clamped) */
  public playFireCrackleBed(duration = 4.5, atTime?: number): void {
    if (this.muted || duration <= 0.08) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || !this.dspInput) return;
    const now = this.resolveTime(ctx, atTime);
    const dur = Math.max(0.1, duration);
    if (this.playMappedWav(['fire_crackle', 'fire_burn', 'fire'], now, { gain: 0.55, maxDuration: dur, loop: true })) {
      return;
    }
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
