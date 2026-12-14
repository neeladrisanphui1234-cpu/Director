export class SoundEngine {
  private ctx: AudioContext | null = null;
  private dspInput: AudioNode | null = null;
  private lowShelf: BiquadFilterNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private softClipper: WaveShaperNode | null = null;
  private sfxDropGain: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private streamDest: MediaStreamAudioDestinationNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = true;
  private lastRifleTime = 0;
  private lastHmgTime = 0;
  private lastExplosionTime = 0;
  private lastKlaxonTime = 0;
  private lastPttTime = 0;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (!mute) {
      this.ensureContext();
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : 0.65, this.ctx.currentTime, 0.025);
    }
  }

  public unlock(): void {
    if (!this.muted) {
      this.ensureContext();
    }
  }

  public getAudioStream(): MediaStream | null {
    if (this.muted || !this.streamDest) return null;
    return this.streamDest.stream;
  }

  private createSoftClipperCurve(drive = 1.65): Float32Array<ArrayBuffer> {
    const samples = 2048;
    const buffer = new ArrayBuffer(samples * Float32Array.BYTES_PER_ELEMENT);
    const curve = new Float32Array(buffer);
    const norm = Math.tanh(drive);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / (samples - 1) - 1;
      curve[i] = Math.tanh(x * drive) / norm;
    }
    return curve;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      // Master Cinema Audio DSP Chain:
      // sfxInput -> Low-Shelf (+6 dB @ 70 Hz) -> Heavy Compressor -> Soft-Clipper -> sfxDropGain -> masterGain
      this.lowShelf = this.ctx.createBiquadFilter();
      this.lowShelf.type = 'lowshelf';
      this.lowShelf.frequency.value = 70;
      this.lowShelf.gain.value = 6.0;

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -16;
      this.compressor.knee.value = 12;
      this.compressor.ratio.value = 10;
      this.compressor.attack.value = 0.0015;
      this.compressor.release.value = 0.14;

      this.softClipper = this.ctx.createWaveShaper();
      this.softClipper.curve = this.createSoftClipperCurve(1.85);
      this.softClipper.oversample = '2x';

      this.sfxDropGain = this.ctx.createGain();
      this.sfxDropGain.gain.value = 1.0;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.65;

      this.streamDest = this.ctx.createMediaStreamDestination();

      this.lowShelf.connect(this.compressor);
      this.compressor.connect(this.softClipper);
      this.softClipper.connect(this.sfxDropGain);
      this.sfxDropGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.masterGain.connect(this.streamDest);

      this.dspInput = this.lowShelf;

      const sampleRate = this.ctx.sampleRate;
      const length = Math.floor(sampleRate * 2.5);
      this.noiseBuffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private createPanner(ctx: AudioContext, pan: number): StereoPannerNode | AudioNode {
    if (typeof ctx.createStereoPanner === 'function') {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-0.85, Math.min(0.85, pan));
      p.connect(this.dspInput!);
      return p;
    }
    return this.dspInput!;
  }

  /**
   * Gunfight Punch (dish-kyun): 3-layer burst with ±8% organic pitch variance:
   * 1) 120 Hz -> 45 Hz 40ms chest-thump sine drop
   * 2) 900 Hz bandpass noise crack
   * 3) 2.4 kHz subtle metallic shell/ricochet ping
   */
  public playRifle(pan = 0): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    if (now - this.lastRifleTime < 0.042) return;
    this.lastRifleTime = now;

    this.playLayeredGunshot(ctx, pan, 1.0);
  }

  public playHeavyGun(pan = 0): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    if (now - this.lastHmgTime < 0.052) return;
    this.lastHmgTime = now;

    this.playLayeredGunshot(ctx, pan, 1.28);
  }

  private playLayeredGunshot(ctx: AudioContext, pan: number, weight: number): void {
    const now = ctx.currentTime;
    const out = this.createPanner(ctx, pan);
    const pv = 0.92 + Math.random() * 0.16; // ±8% pitch variation per shot

    // Layer 1: 120 Hz -> 45 Hz 40ms chest-thump sine drop
    const thump = ctx.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(120 * pv, now);
    thump.frequency.exponentialRampToValueAtTime(45 * pv, now + 0.04);
    const thumpGain = ctx.createGain();
    thumpGain.gain.setValueAtTime(0.36 * weight, now);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    thump.connect(thumpGain);
    thumpGain.connect(out);
    thump.start(now);
    thump.stop(now + 0.06);

    // Layer 2: 900 Hz bandpass noise crack
    const crack = ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(900 * pv, now);
    bp.Q.value = 1.05;
    const crackGain = ctx.createGain();
    crackGain.gain.setValueAtTime(0.34 * weight, now);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    crack.connect(bp);
    bp.connect(crackGain);
    crackGain.connect(out);
    crack.start(now, Math.random() * 0.6, 0.1);

    // Layer 3: Subtle metallic shell / ricochet ping (2.4 kHz)
    const ping = ctx.createOscillator();
    ping.type = 'triangle';
    ping.frequency.setValueAtTime(2400 * pv, now + 0.008);
    ping.frequency.exponentialRampToValueAtTime(1750 * pv, now + 0.052);
    const pingGain = ctx.createGain();
    pingGain.gain.setValueAtTime(0.075, now + 0.008);
    pingGain.gain.exponentialRampToValueAtTime(0.001, now + 0.058);
    ping.connect(pingGain);
    pingGain.connect(out);
    ping.start(now + 0.008);
    ping.stop(now + 0.062);
  }

  /** Heavy cannon thump: chest-punch sub drop + metallic breech slam */
  public playTankFire(pan = 0): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const out = this.createPanner(ctx, pan);
    const pv = 0.94 + Math.random() * 0.12;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(155 * pv, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.38);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.72, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(oscGain);
    oscGain.connect(out);
    osc.start(now);
    osc.stop(now + 0.44);

    const click = ctx.createOscillator();
    click.type = 'square';
    click.frequency.setValueAtTime(420 * pv, now);
    click.frequency.exponentialRampToValueAtTime(90, now + 0.05);
    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(0.18, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    click.connect(clickGain);
    clickGain.connect(out);
    click.start(now);
    click.stop(now + 0.065);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1500, now);
    filter.frequency.exponentialRampToValueAtTime(160, now + 0.38);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.46, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(out);
    src.start(now, 0, 0.42);
  }

  public playMortarFire(pan = 0): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.createPanner(ctx, pan);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.19);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.34, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.21);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playMissileLaunch(pan = 0): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const out = this.createPanner(ctx, pan);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(750, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.35);
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.03, now);
    gain.gain.linearRampToValueAtTime(0.3, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(now, Math.random() * 0.3, 0.46);
  }

  /** SOLDIER_RUN_RELOAD: Crisp mag release + bolt-rack metallic snap */
  public playReloadClick(pan = 0): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const out = this.createPanner(ctx, pan);

    const snap = ctx.createOscillator();
    snap.type = 'triangle';
    snap.frequency.setValueAtTime(1650, now);
    snap.frequency.exponentialRampToValueAtTime(520, now + 0.032);
    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.18, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
    snap.connect(sGain);
    sGain.connect(out);
    snap.start(now);
    snap.stop(now + 0.04);

    const bolt = ctx.createOscillator();
    bolt.type = 'square';
    bolt.frequency.setValueAtTime(2250, now + 0.075);
    bolt.frequency.exponentialRampToValueAtTime(980, now + 0.115);
    const bGain = ctx.createGain();
    bGain.gain.setValueAtTime(0.13, now + 0.075);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.125);
    bolt.connect(bGain);
    bGain.connect(out);
    bolt.start(now + 0.075);
    bolt.stop(now + 0.13);
  }

  /** JET_CLOSEUP: Wing-rail air-to-air missile ignition shriek */
  public playJetMissile(pan = 0): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const out = this.createPanner(ctx, pan);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1100, now);
    bp.frequency.exponentialRampToValueAtTime(3100, now + 0.36);
    bp.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.04, now);
    g.gain.linearRampToValueAtTime(0.42, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    src.connect(bp);
    bp.connect(g);
    g.connect(out);
    src.start(now, Math.random() * 0.25, 0.48);
  }

  /**
   * Radio Bark PTT: Crisp 35ms 1.8 kHz bandpass squelch click + static hiss
   * Triggered whenever a radio callout bubble appears.
   */
  public playRadioPTT(pan = 0): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    if (now - this.lastPttTime < 0.12) return;
    this.lastPttTime = now;

    const out = this.createPanner(ctx, pan);

    const click = ctx.createOscillator();
    click.type = 'triangle';
    click.frequency.setValueAtTime(1800, now);
    click.frequency.exponentialRampToValueAtTime(1120, now + 0.018);
    const cGain = ctx.createGain();
    cGain.gain.setValueAtTime(0.18, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.022);
    click.connect(cGain);
    cGain.connect(out);
    click.start(now);
    click.stop(now + 0.025);

    const hiss = ctx.createBufferSource();
    hiss.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800;
    bp.Q.value = 2.1;
    const hGain = ctx.createGain();
    hGain.gain.setValueAtTime(0.19, now);
    hGain.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
    hiss.connect(bp);
    bp.connect(hGain);
    hGain.connect(out);
    hiss.start(now, Math.random() * 0.5, 0.04);
  }

  /**
   * Bunker & Ship Klaxons: Dual-detuned sawtooth (440 Hz + 447 Hz) through 1.2 kHz bandpass
   * with a short metallic echo tail.
   */
  private playDetunedKlaxon(muffledBunker: boolean): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const minGap = muffledBunker ? 0.34 : 0.52;
    if (now - this.lastKlaxonTime < minGap) return;
    this.lastKlaxonTime = now;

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
    dryGain.gain.setValueAtTime(0.001, now);
    dryGain.gain.linearRampToValueAtTime(muffledBunker ? 0.22 : 0.28, now + 0.02);
    dryGain.gain.setValueAtTime(muffledBunker ? 0.2 : 0.25, now + dur * 0.7);
    dryGain.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.03);

    // Optional bunker muffling lowpass before master DSP
    const postFilter = ctx.createBiquadFilter();
    postFilter.type = 'lowpass';
    postFilter.frequency.value = muffledBunker ? 980 : 3200;

    // Short metallic echo tail
    const delay = ctx.createDelay(0.4);
    delay.delayTime.value = 0.11;
    const fb = ctx.createGain();
    fb.gain.value = 0.28;
    const echoFilter = ctx.createBiquadFilter();
    echoFilter.type = 'bandpass';
    echoFilter.frequency.value = 1450;
    echoFilter.Q.value = 1.4;
    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.38;

    osc1.connect(bp);
    osc2.connect(bp);
    bp.connect(dryGain);
    dryGain.connect(postFilter);
    postFilter.connect(this.dspInput!);

    postFilter.connect(delay);
    delay.connect(echoFilter);
    echoFilter.connect(fb);
    fb.connect(delay);
    echoFilter.connect(wetGain);
    wetGain.connect(this.dspInput!);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + dur + 0.05);
    osc2.stop(now + dur + 0.05);
  }

  /** Act 1: Muffled underground bunker klaxon */
  public playAlarmKlaxon(muffled = true): void {
    this.playDetunedKlaxon(muffled);
  }

  /** SHIP_SINKING: Metallic naval klaxon horn */
  public playNavalKlaxon(): void {
    this.playDetunedKlaxon(false);
  }

  /** Act 1: Heavy mechanical key-turn clack-click */
  public playKeyTurnClick(slotIndex = 0): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Heavy mechanical latch clack
    const clack = ctx.createOscillator();
    clack.type = 'square';
    clack.frequency.setValueAtTime(340, now);
    clack.frequency.exponentialRampToValueAtTime(82, now + 0.055);
    const clackGain = ctx.createGain();
    clackGain.gain.setValueAtTime(0.32, now);
    clackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    clack.connect(clackGain);
    clackGain.connect(this.dspInput!);
    clack.start(now);
    clack.stop(now + 0.065);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2600;
    filter.Q.value = 2.2;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.42, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.dspInput!);
    src.start(now, 0, 0.055);

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(680 + slotIndex * 185, now + 0.025);
    const oGain = ctx.createGain();
    oGain.gain.setValueAtTime(0.24, now + 0.025);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(oGain);
    oGain.connect(this.dspInput!);
    osc.start(now + 0.025);
    osc.stop(now + 0.15);
  }

  /** Act 1: Big red LAUNCH trigger slam */
  public playLaunchSlam(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.26);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.78, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain);
    gain.connect(this.dspInput!);
    osc.start(now);
    osc.stop(now + 0.32);

    const clack = ctx.createOscillator();
    clack.type = 'square';
    clack.frequency.setValueAtTime(520, now);
    clack.frequency.exponentialRampToValueAtTime(105, now + 0.07);
    const cGain = ctx.createGain();
    cGain.gain.setValueAtTime(0.28, now);
    cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    clack.connect(cGain);
    cGain.connect(this.dspInput!);
    clack.start(now);
    clack.stop(now + 0.09);
  }

  /** Act 2: Deep filtered rumble (60–180 Hz) swelling during launch */
  public playRocketRoar(duration = 2.2): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(60, now);
    bp.frequency.exponentialRampToValueAtTime(180, now + duration * 0.72);
    bp.frequency.linearRampToValueAtTime(115, now + duration);
    bp.Q.value = 0.85;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.02, now);
    gain.gain.linearRampToValueAtTime(0.72, now + 0.42);
    gain.gain.setValueAtTime(0.65, now + duration - 0.3);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.dspInput!);
    src.start(now);
    src.stop(now + duration + 0.05);

    const sub = ctx.createOscillator();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(64, now);
    sub.frequency.linearRampToValueAtTime(92, now + duration * 0.8);
    const subLp = ctx.createBiquadFilter();
    subLp.type = 'lowpass';
    subLp.frequency.setValueAtTime(95, now);
    subLp.frequency.linearRampToValueAtTime(180, now + duration * 0.75);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.01, now);
    subGain.gain.linearRampToValueAtTime(0.48, now + 0.35);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    sub.connect(subLp);
    subLp.connect(subGain);
    subGain.connect(this.dspInput!);
    sub.start(now);
    sub.stop(now + duration + 0.05);
  }

  /** Act 3: Metallic clunk on stage separation */
  public playStageSepClunk(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const ping = ctx.createOscillator();
    ping.type = 'triangle';
    ping.frequency.setValueAtTime(480, now);
    ping.frequency.exponentialRampToValueAtTime(84, now + 0.17);
    const pGain = ctx.createGain();
    pGain.gain.setValueAtTime(0.58, now);
    pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    ping.connect(pGain);
    pGain.connect(this.dspInput!);
    ping.start(now);
    ping.stop(now + 0.21);

    const clang = ctx.createOscillator();
    clang.type = 'square';
    clang.frequency.setValueAtTime(890, now);
    clang.frequency.exponentialRampToValueAtTime(340, now + 0.09);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.18, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    clang.connect(cg);
    cg.connect(this.dspInput!);
    clang.start(now);
    clang.stop(now + 0.11);

    const hiss = ctx.createBufferSource();
    hiss.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800;
    const hGain = ctx.createGain();
    hGain.gain.setValueAtTime(0.28, now);
    hGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    hiss.connect(hp);
    hp.connect(hGain);
    hGain.connect(this.dspInput!);
    hiss.start(now, 0, 0.28);
  }

  /** Act 3: Rising Shepard-like plasma reentry shriek */
  public playReentryWhistle(duration = 0.95): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // 3 octave-spaced rising layers with overlapping fades for a Shepard-tone ascent feel
    const layers = [
      { start: 340, end: 1120, peak: 0.16, peakAt: 0.45 },
      { start: 680, end: 2240, peak: 0.2, peakAt: 0.65 },
      { start: 1360, end: 3600, peak: 0.15, peakAt: 0.82 },
    ];
    layers.forEach((layer) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(layer.start, now);
      osc.frequency.exponentialRampToValueAtTime(layer.end, now + duration);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(layer.peak, now + duration * layer.peakAt);
      g.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(g);
      g.connect(this.dspInput!);
      osc.start(now);
      osc.stop(now + duration + 0.04);
    });

    const air = ctx.createBufferSource();
    air.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(900, now);
    bp.frequency.exponentialRampToValueAtTime(2400, now + duration);
    bp.Q.value = 1.9;
    const aGain = ctx.createGain();
    aGain.gain.setValueAtTime(0.02, now);
    aGain.gain.linearRampToValueAtTime(0.36, now + duration * 0.85);
    aGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    air.connect(bp);
    bp.connect(aGain);
    aGain.connect(this.dspInput!);
    air.start(now, 0.1, duration + 0.05);
  }

  public playExplosion(intensity = 1, pan = 0): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    if (now - this.lastExplosionTime < 0.065) return;
    this.lastExplosionTime = now;

    const out = this.createPanner(ctx, pan);
    const amp = Math.min(1.25, Math.max(0.35, intensity));

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.5);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.55 * amp, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    osc.connect(oscGain);
    oscGain.connect(out);
    osc.start(now);
    osc.stop(now + 0.55);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1350 * amp, now);
    filter.frequency.exponentialRampToValueAtTime(120, now + 0.72);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.5 * amp, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.74);

    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(out);
    src.start(now, Math.random() * 0.2, 0.76);
  }

  /** Act 4 Flash: 0.25s total SFX drop-out (dead silence + faint 3.5 kHz ear-ring) */
  public playNukeFlashSilence(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxDropGain || !this.masterGain) return;
    const now = ctx.currentTime;

    // Hard audio drop-out across battle SFX bus for 0.25s
    this.sfxDropGain.gain.cancelScheduledValues(now);
    this.sfxDropGain.gain.setValueAtTime(0.0001, now);
    this.sfxDropGain.gain.setValueAtTime(0.0001, now + 0.245);
    this.sfxDropGain.gain.linearRampToValueAtTime(1.0, now + 0.255);

    // Faint 3.5 kHz tinnitus ear-ringing straight into masterGain
    const ring = ctx.createOscillator();
    ring.type = 'sine';
    ring.frequency.setValueAtTime(3500, now);
    const rGain = ctx.createGain();
    rGain.gain.setValueAtTime(0.001, now);
    rGain.gain.linearRampToValueAtTime(0.045, now + 0.03);
    rGain.gain.setValueAtTime(0.04, now + 0.24);
    rGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.95);
    ring.connect(rGain);
    rGain.connect(this.masterGain);
    ring.start(now);
    ring.stop(now + 1.0);
  }

  /** Act 4 Boom: Massive 110 Hz -> 28 Hz sub-bass shockwave + layered glass-shatter crackle */
  public playNukeBoom(withGlassShatter = true): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(110, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 1.9);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.95, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 2.0);
    sub.connect(subGain);
    subGain.connect(this.dspInput!);
    sub.start(now);
    sub.stop(now + 2.05);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2800, now);
    filter.frequency.exponentialRampToValueAtTime(75, now + 2.05);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.85, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 2.1);
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.dspInput!);
    src.start(now, 0, 2.15);

    if (withGlassShatter) {
      const crackNoise = ctx.createBufferSource();
      crackNoise.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 3200;
      const cGain = ctx.createGain();
      cGain.gain.setValueAtTime(0.65, now + 0.03);
      cGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      crackNoise.connect(hp);
      hp.connect(cGain);
      cGain.connect(this.dspInput!);
      crackNoise.start(now + 0.03, 0.1, 0.28);

      const shardFreqs = [3100, 4450, 5600, 3900, 4950];
      shardFreqs.forEach((f, i) => {
        const sOsc = ctx.createOscillator();
        sOsc.type = 'triangle';
        const st = now + 0.04 + i * 0.032;
        sOsc.frequency.setValueAtTime(f, st);
        sOsc.frequency.exponentialRampToValueAtTime(f * 0.6, st + 0.12);
        const sGain = ctx.createGain();
        sGain.gain.setValueAtTime(0.18, st);
        sGain.gain.exponentialRampToValueAtTime(0.001, st + 0.13);
        sOsc.connect(sGain);
        sGain.connect(this.dspInput!);
        sOsc.start(st);
        sOsc.stop(st + 0.14);
      });
    }
  }

  public playNukeShockwave(withGlassShatter = true): void {
    this.playNukeFlashSilence();
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    window.setTimeout(() => {
      if (!this.muted) {
        this.playNukeBoom(withGlassShatter);
      }
    }, 250);
  }

  /**
   * CHOPPER_MAYDAY: Amplitude-modulated rotor chop (14 Hz slowing down to 4 Hz sputter)
   * across the 2.5s cutaway.
   */
  public playChopperMaydayAudio(duration = 2.5): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const rotorSub = ctx.createOscillator();
    rotorSub.type = 'triangle';
    rotorSub.frequency.setValueAtTime(72, now);
    rotorSub.frequency.linearRampToValueAtTime(42, now + duration);

    const rotorAir = ctx.createBufferSource();
    rotorAir.buffer = this.noiseBuffer;
    rotorAir.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(460, now);
    bp.frequency.linearRampToValueAtTime(240, now + duration);
    bp.Q.value = 1.1;

    const amGain = ctx.createGain();
    amGain.gain.value = 0.45;

    // LFO sweeping 14 Hz -> 4 Hz sputter modulating rotor amplitude
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(14, now);
    lfo.frequency.exponentialRampToValueAtTime(4, now + duration);
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 0.42;
    lfo.connect(lfoDepth);
    lfoDepth.connect(amGain.gain);

    const envGain = ctx.createGain();
    envGain.gain.setValueAtTime(0.02, now);
    envGain.gain.linearRampToValueAtTime(0.55, now + 0.12);
    envGain.gain.setValueAtTime(0.5, now + duration - 0.3);
    envGain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    rotorSub.connect(amGain);
    rotorAir.connect(bp);
    bp.connect(amGain);
    amGain.connect(envGain);
    envGain.connect(this.dspInput!);

    rotorSub.start(now);
    rotorAir.start(now);
    lfo.start(now);
    rotorSub.stop(now + duration + 0.05);
    rotorAir.stop(now + duration + 0.05);
    lfo.stop(now + duration + 0.05);
  }

  /** CHOPPER_MAYDAY: Urgent 2.8 kHz double-chirp MASTER CAUTION alarm */
  public playCockpitWarningBeep(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [0, 0.1].forEach((offset) => {
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(2800, now + offset);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(0.16, now + offset + 0.006);
      g.gain.setValueAtTime(0.15, now + offset + 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.075);
      osc.connect(g);
      g.connect(this.dspInput!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.08);
    });
  }

  /** CHOPPER_MAYDAY: Cockpit electrical short-circuit crackle */
  public playCockpitCrackle(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3400;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.dspInput!);
    src.start(now, Math.random() * 0.7, 0.07);
  }

  /** CHOPPER_MAYDAY: Crisp radio static burst & mic-cutoff squelch */
  public playRadioSquelch(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2100, now);
    bp.frequency.exponentialRampToValueAtTime(1400, now + 0.34);
    bp.Q.value = 1.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.36, now);
    g.gain.setValueAtTime(0.32, now + 0.22);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.dspInput!);
    src.start(now, 0.05, 0.4);

    const click = ctx.createOscillator();
    click.type = 'sine';
    click.frequency.setValueAtTime(1320, now + 0.32);
    click.frequency.exponentialRampToValueAtTime(480, now + 0.37);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.18, now + 0.32);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    click.connect(cg);
    cg.connect(this.dspInput!);
    click.start(now + 0.32);
    click.stop(now + 0.39);
  }

  /** SHIP_SINKING: Deep metallic hull-crunch + steel buckling clang */
  public playShipHullCrunch(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(125, now);
    sub.frequency.exponentialRampToValueAtTime(26, now + 0.65);
    const sGain = ctx.createGain();
    sGain.gain.setValueAtTime(0.84, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    sub.connect(sGain);
    sGain.connect(this.dspInput!);
    sub.start(now);
    sub.stop(now + 0.72);

    [195, 312, 540].forEach((freq, idx) => {
      const m = ctx.createOscillator();
      m.type = idx === 0 ? 'sawtooth' : 'triangle';
      m.frequency.setValueAtTime(freq, now + idx * 0.04);
      m.frequency.exponentialRampToValueAtTime(freq * 0.58, now + 0.52);
      const mg = ctx.createGain();
      mg.gain.setValueAtTime(0.24, now + idx * 0.04);
      mg.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      m.connect(mg);
      mg.connect(this.dspInput!);
      m.start(now + idx * 0.04);
      m.stop(now + 0.58);
    });

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1900, now);
    lp.frequency.exponentialRampToValueAtTime(190, now + 0.62);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.56, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
    src.connect(lp);
    lp.connect(ng);
    ng.connect(this.dspInput!);
    src.start(now, 0, 0.68);
  }

  /** SHIP_SINKING: Surging seawater flooding hull compartments */
  public playRushingWater(duration = 4.6): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(420, now);
    bp.frequency.linearRampToValueAtTime(840, now + duration * 0.45);
    bp.frequency.linearRampToValueAtTime(320, now + duration);
    bp.Q.value = 0.75;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.48, now + 0.28);
    gain.gain.setValueAtTime(0.42, now + duration - 0.45);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(this.dspInput!);
    src.start(now);
    src.stop(now + duration + 0.05);
  }

  /** SHIP_SINKING: Deep metallic hull groans & twisting steel bulkhead stress */
  public playShipHullGroan(duration = 4.4): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [56, 89, 134].forEach((baseFreq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.linearRampToValueAtTime(baseFreq * 0.84, now + duration * 0.55);
      osc.frequency.linearRampToValueAtTime(baseFreq * 0.92, now + duration);

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(baseFreq * 2.2, now);
      bp.Q.value = 3.2;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(idx === 0 ? 0.34 : 0.2, now + 0.45 + idx * 0.15);
      g.gain.setValueAtTime(idx === 0 ? 0.28 : 0.16, now + duration - 0.6);
      g.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(bp);
      bp.connect(g);
      g.connect(this.dspInput!);
      osc.start(now);
      osc.stop(now + duration + 0.05);
    });
  }

  /** SATELLITE_ORBIT_LOCK: Orbital telemetry hum + red laser targeting sweep & lock chirp */
  public playSatelliteOrbitHum(duration = 4.8): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const hum = ctx.createOscillator();
    hum.type = 'sine';
    hum.frequency.setValueAtTime(68, now);
    hum.frequency.linearRampToValueAtTime(82, now + duration * 0.65);
    hum.frequency.linearRampToValueAtTime(64, now + duration);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.28, now + 0.4);
    g.gain.setValueAtTime(0.24, now + duration - 0.5);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);

    hum.connect(g);
    g.connect(this.dspInput!);
    hum.start(now);
    hum.stop(now + duration + 0.05);
  }

  public playOrbitLaserPing(locked = false): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = locked ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(locked ? 1560 : 980, now);
    if (locked) {
      osc.frequency.setValueAtTime(2080, now + 0.09);
    } else {
      osc.frequency.exponentialRampToValueAtTime(1240, now + 0.14);
    }

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(locked ? 0.26 : 0.14, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + (locked ? 0.24 : 0.16));
    osc.connect(g);
    g.connect(this.dspInput!);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  /** TANK_INTERIOR_CREW: Heavy steel breech slam & hydraulic lock clunk */
  public playBreechSlam(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Low steel slam impact
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(165, now);
    sub.frequency.exponentialRampToValueAtTime(38, now + 0.18);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.68, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    sub.connect(sg);
    sg.connect(this.dspInput!);
    sub.start(now);
    sub.stop(now + 0.22);

    // Metallic breech latch clang
    const clang = ctx.createOscillator();
    clang.type = 'square';
    clang.frequency.setValueAtTime(590, now + 0.03);
    clang.frequency.exponentialRampToValueAtTime(210, now + 0.11);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.26, now + 0.03);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    clang.connect(cg);
    cg.connect(this.dspInput!);
    clang.start(now + 0.03);
    clang.stop(now + 0.13);

    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1400;
    bp.Q.value = 1.6;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.32, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    n.connect(bp);
    bp.connect(ng);
    ng.connect(this.dspInput!);
    n.start(now, 0, 0.13);
  }

  /** TANK_INTERIOR_CREW: Armor-piercing breach spark shower + metallic tear */
  public playArmorBreachSpark(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const sub = ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(190, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.35);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.74, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    sub.connect(sg);
    sg.connect(this.dspInput!);
    sub.start(now);
    sub.stop(now + 0.4);

    const screech = ctx.createOscillator();
    screech.type = 'sawtooth';
    screech.frequency.setValueAtTime(1650, now);
    screech.frequency.exponentialRampToValueAtTime(520, now + 0.28);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800;
    bp.Q.value = 2.0;
    const scg = ctx.createGain();
    scg.gain.setValueAtTime(0.26, now);
    scg.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    screech.connect(bp);
    bp.connect(scg);
    scg.connect(this.dspInput!);
    screech.start(now);
    screech.stop(now + 0.32);

    const hiss = ctx.createBufferSource();
    hiss.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2600;
    const hg = ctx.createGain();
    hg.gain.setValueAtTime(0.45, now);
    hg.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    hiss.connect(hp);
    hp.connect(hg);
    hg.connect(this.dspInput!);
    hiss.start(now, 0, 0.5);
  }

  /** MEDIC_CPR_EVAC: Pressurized red signal flare hiss + rhythmic chest compression thump */
  public playFlareHiss(duration = 4.6): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2350;
    bp.Q.value = 1.25;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.15);
    g.gain.setValueAtTime(0.22, now + duration - 0.4);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.dspInput!);
    src.start(now);
    src.stop(now + duration + 0.05);
  }

  public playCprThump(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(105, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.075);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(g);
    g.connect(this.dspInput!);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  /** SOLDIER_ADVANCE_RELOAD: Tactical boot step crunch */
  public playFootstep(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.value = 620 + Math.random() * 180;
    lp.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.dspInput!);
    src.start(now, Math.random() * 0.4, 0.07);
  }
}

export { SoundEngine as CinemaAudioDSP };
