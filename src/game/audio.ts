import {
  clampAudioMix,
  computeEffectiveBusGain,
  DEFAULT_AUDIO_MIX,
  DEFAULT_HIT_FEEDBACK,
  sanitizeHeadshotSoundId,
  WEAPON_CONFIGS,
  type AudioMixSettings,
  type HeadshotSoundId,
  type WeaponId,
} from './fpsRules';

const MUSIC_BASS_NOTES = [73.42, 73.42, 87.31, 65.41, 73.42, 73.42, 82.41, 55.0]; // D2, F2, C2, E2, A1
const MUSIC_ARP_NOTES = [293.66, 0, 349.23, 0, 329.63, 261.63, 220.0, 0]; // D4, F4, E4, C4, A3

export class FpsAudioEngine {
  private ctx: AudioContext | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private loading = new Set<string>();
  private mix: AudioMixSettings = { ...DEFAULT_AUDIO_MIX };
  private headshotSound: HeadshotSoundId = DEFAULT_HIT_FEEDBACK.headshotSound;

  private musicActive = false;
  private musicTimerId: number | null = null;
  private musicStep = 0;
  private droneOsc: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private lastPreviewMs = 0;

  public get muted(): boolean {
    return this.mix.muted;
  }

  public set muted(val: boolean) {
    this.setMix({ ...this.mix, muted: val });
  }

  public getMix(): AudioMixSettings {
    return { ...this.mix };
  }

  public setMix(next: Partial<AudioMixSettings>): void {
    this.mix = clampAudioMix({ ...this.mix, ...next });
    this.applyBusGains();
    if (this.mix.muted || this.mix.musicVolume <= 0) {
      this.stopMusicLoop();
    } else if (this.musicActive && this.ctx && this.ctx.state === 'running') {
      this.startMusicLoop();
    }
  }

  public setHeadshotSound(id: HeadshotSoundId): void {
    this.headshotSound = sanitizeHeadshotSoundId(id);
  }

  public playHeadshotPreview(id?: HeadshotSoundId): void {
    const soundId = id ? sanitizeHeadshotSoundId(id) : this.headshotSound;
    this.ensureContext(true);
    if (soundId === 'silent') {
      // Subtle body thump preview when Visual Only is selected
      this.playZombieHit(false);
      return;
    }
    this.playZombieHitWithPreset(true, soundId);
  }

  public setMusicActive(active: boolean): void {
    this.musicActive = active;
    if (!active) {
      this.stopMusicLoop();
      return;
    }
    if (this.mix.muted || this.mix.musicVolume <= 0) return;
    if (this.ctx && this.ctx.state === 'running') {
      this.startMusicLoop();
    }
  }

  private applyBusGains(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const sfxGain = computeEffectiveBusGain(this.mix.sfxVolume, this.mix.muted);
    const musicGain = computeEffectiveBusGain(this.mix.musicVolume, this.mix.muted) * 0.42;
    if (this.sfxBus) {
      this.sfxBus.gain.setTargetAtTime(sfxGain, now, 0.02);
    }
    if (this.musicBus) {
      this.musicBus.gain.setTargetAtTime(musicGain, now, 0.04);
    }
  }

  private ensureContext(allowWhenMuted = false): AudioContext | null {
    if (!allowWhenMuted && this.mix.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        this.ctx = new Ctx();
        this.sfxBus = this.ctx.createGain();
        this.musicBus = this.ctx.createGain();
        this.sfxBus.connect(this.ctx.destination);
        this.musicBus.connect(this.ctx.destination);
        this.applyBusGains();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx
        .resume()
        .then(() => {
          this.applyBusGains();
          if (this.musicActive && !this.mix.muted && this.mix.musicVolume > 0) {
            this.startMusicLoop();
          }
        })
        .catch(() => {});
    }
    return this.ctx;
  }

  private getSfxTarget(): { ctx: AudioContext; bus: GainNode } | null {
    if (this.mix.muted || this.mix.sfxVolume <= 0) return null;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxBus) return null;
    return { ctx, bus: this.sfxBus };
  }

  public unlockAndPreload(): void {
    const ctx = this.ensureContext(true);
    if (!ctx) return;
    this.applyBusGains();
    if (this.musicActive && !this.mix.muted && this.mix.musicVolume > 0) {
      this.startMusicLoop();
    }
    const urls: string[] = [
      '/assets/audios/barrel/explosion.ogg',
      '/assets/audios/barrel/impact.ogg',
      '/assets/audios/character/fall/jump/0.ogg',
      '/assets/audios/character/footsteep/concrete/0.ogg',
      '/assets/audios/character/footsteep/concrete/1.ogg',
      '/assets/audios/character/footsteep/concrete/2.ogg',
    ];
    for (const w of WEAPON_CONFIGS) {
      urls.push(w.shootAudioUrl, w.reloadAudioUrl, w.drawAudioUrl, w.outAudioUrl);
    }
    for (const url of urls) {
      void this.loadBuffer(url);
    }
  }

  private startMusicLoop(): void {
    if (this.musicTimerId !== null) return;
    const ctx = this.ctx;
    const bus = this.musicBus;
    if (!ctx || !bus || this.mix.muted || this.mix.musicVolume <= 0) return;

    // Subtle brooding low sub-drone under the rhythmic survival pulse
    try {
      const now = ctx.currentTime;
      const drone = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      drone.type = 'sawtooth';
      drone.frequency.setValueAtTime(36.71, now); // D1
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(110, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.6);
      drone.connect(filter);
      filter.connect(gain);
      gain.connect(bus);
      drone.start(now);
      this.droneOsc = drone;
      this.droneGain = gain;
    } catch {
      // Ignore Web Audio errors in headless environments
    }

    const triggerStep = () => {
      if (!this.ctx || !this.musicBus || this.mix.muted || this.mix.musicVolume <= 0) return;
      if (this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const stepIdx = this.musicStep % MUSIC_BASS_NOTES.length;

      // Dark survival bass pulse on every 2nd step
      if (this.musicStep % 2 === 0) {
        const bassFreq = MUSIC_BASS_NOTES[Math.floor(this.musicStep / 2) % MUSIC_BASS_NOTES.length];
        const osc = this.ctx.createOscillator();
        const filt = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(bassFreq, now);
        filt.type = 'lowpass';
        filt.frequency.setValueAtTime(260, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.32, now + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
        osc.connect(filt);
        filt.connect(g);
        g.connect(this.musicBus);
        osc.start(now);
        osc.stop(now + 0.46);
      }

      // Sparse eerie dark synth arpeggio
      const arpFreq = MUSIC_ARP_NOTES[stepIdx];
      if (arpFreq > 0) {
        const osc = this.ctx.createOscillator();
        const filt = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(arpFreq, now);
        filt.type = 'lowpass';
        filt.frequency.setValueAtTime(900, now);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.11, now + 0.025);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
        osc.connect(filt);
        filt.connect(g);
        g.connect(this.musicBus);
        osc.start(now);
        osc.stop(now + 0.38);
      }

      this.musicStep += 1;
    };

    triggerStep();
    this.musicTimerId = window.setInterval(triggerStep, 285);
  }

  private stopMusicLoop(): void {
    if (this.musicTimerId !== null) {
      window.clearInterval(this.musicTimerId);
      this.musicTimerId = null;
    }
    if (this.droneOsc && this.droneGain && this.ctx) {
      try {
        const now = this.ctx.currentTime;
        this.droneGain.gain.cancelScheduledValues(now);
        this.droneGain.gain.setTargetAtTime(0.0001, now, 0.04);
        this.droneOsc.stop(now + 0.14);
      } catch {
        // Ignore already-stopped oscillator
      }
    }
    this.droneOsc = null;
    this.droneGain = null;
  }

  public playSfxPreview(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastPreviewMs < 140) return;
    this.lastPreviewMs = nowMs;
    this.synthClick(660, 0.045);
  }

  private async loadBuffer(url: string): Promise<AudioBuffer | null> {
    if (this.buffers.has(url)) return this.buffers.get(url) ?? null;
    if (this.loading.has(url)) return null;
    const ctx = this.ensureContext(true);
    if (!ctx) return null;
    this.loading.add(url);
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const arr = await res.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arr);
      this.buffers.set(url, decoded);
      return decoded;
    } catch {
      return null;
    } finally {
      this.loading.delete(url);
    }
  }

  private playUrl(url: string, volume = 0.65, pitchMin = 0.92, pitchMax = 1.08): boolean {
    const target = this.getSfxTarget();
    if (!target) return false;
    const buf = this.buffers.get(url);
    if (!buf) {
      void this.loadBuffer(url);
      return false;
    }
    try {
      const src = target.ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = pitchMin + Math.random() * (pitchMax - pitchMin);
      const gain = target.ctx.createGain();
      gain.gain.value = volume;
      src.connect(gain);
      gain.connect(target.bus);
      src.start();
      return true;
    } catch {
      return false;
    }
  }

  public playShoot(weaponId: WeaponId): void {
    const cfg = WEAPON_CONFIGS.find((w) => w.id === weaponId) ?? WEAPON_CONFIGS[0];
    if (this.playUrl(cfg.shootAudioUrl, 0.72, 0.92, 1.08)) return;
    this.synthShot(weaponId === 'kriss' ? 210 : weaponId === 'mk_23' ? 135 : 165);
  }

  public playEmpty(weaponId: WeaponId): void {
    const cfg = WEAPON_CONFIGS.find((w) => w.id === weaponId) ?? WEAPON_CONFIGS[0];
    if (this.playUrl(cfg.outAudioUrl, 0.55, 0.95, 1.05)) return;
    this.synthClick(900, 0.03);
  }

  public playReload(weaponId: WeaponId): void {
    const cfg = WEAPON_CONFIGS.find((w) => w.id === weaponId) ?? WEAPON_CONFIGS[0];
    if (this.playUrl(cfg.reloadAudioUrl, 0.6, 0.98, 1.03)) return;
    this.synthClick(520, 0.06);
  }

  public playDraw(weaponId: WeaponId): void {
    const cfg = WEAPON_CONFIGS.find((w) => w.id === weaponId) ?? WEAPON_CONFIGS[0];
    if (this.playUrl(cfg.drawAudioUrl, 0.5, 0.96, 1.04)) return;
    this.synthClick(380, 0.05);
  }

  public playBarrelImpact(): void {
    if (this.playUrl('/assets/audios/barrel/impact.ogg', 0.7, 0.9, 1.1)) return;
    this.synthClick(440, 0.07);
  }

  public playExplosion(): void {
    if (this.playUrl('/assets/audios/barrel/explosion.ogg', 0.9, 0.88, 1.08)) return;
    this.synthExplosion();
  }

  public playFootstep(): void {
    const idx = Math.floor(Math.random() * 3);
    if (this.playUrl(`/assets/audios/character/footsteep/concrete/${idx}.ogg`, 0.3, 0.9, 1.12)) {
      return;
    }
    this.synthClick(140, 0.03);
  }

  public playJump(): void {
    if (this.playUrl('/assets/audios/character/fall/jump/0.ogg', 0.4, 0.95, 1.05)) return;
    this.synthClick(240, 0.04);
  }

  public playZombieHit(headshot: boolean): void {
    this.playZombieHitWithPreset(headshot, this.headshotSound);
  }

  private playZombieHitWithPreset(headshot: boolean, preset: HeadshotSoundId): void {
    const target = this.getSfxTarget();
    if (!target) return;
    const { ctx, bus } = target;
    const now = ctx.currentTime;

    // Base impact thud
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(headshot ? 320 : 185, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.08);
    gain.gain.setValueAtTime(headshot ? 0.28 : 0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(now);
    osc.stop(now + 0.09);

    if (!headshot || preset === 'silent') return;

    if (preset === 'classic') {
      const ping = ctx.createOscillator();
      const pg = ctx.createGain();
      ping.type = 'sine';
      ping.frequency.setValueAtTime(1180, now);
      ping.frequency.exponentialRampToValueAtTime(740, now + 0.11);
      pg.gain.setValueAtTime(0.24, now);
      pg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      ping.connect(pg);
      pg.connect(bus);
      ping.start(now);
      ping.stop(now + 0.12);
      return;
    }

    if (preset === 'helmet_dink') {
      // Iconic steel helmet metallic double-ring + bright transient click
      const partials = [
        { freq: 2480, end: 1860, dur: 0.14, amp: 0.22, type: 'triangle' as OscillatorType, delay: 0 },
        { freq: 3720, end: 2940, dur: 0.11, amp: 0.15, type: 'sine' as OscillatorType, delay: 0.012 },
      ];
      partials.forEach((p) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = p.type;
        const t = now + p.delay;
        o.frequency.setValueAtTime(p.freq, t);
        o.frequency.exponentialRampToValueAtTime(p.end, t + p.dur);
        g.gain.setValueAtTime(p.amp, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + p.dur + 0.01);
        o.connect(g);
        g.connect(bus);
        o.start(t);
        o.stop(t + p.dur + 0.015);
      });
      return;
    }

    if (preset === 'crunch') {
      // Filtered white-noise bone crack + punchy mid-snap
      const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * 0.12));
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.5);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1950, now);
      filter.frequency.exponentialRampToValueAtTime(620, now + 0.11);
      filter.Q.value = 1.9;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.42, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      noise.connect(filter);
      filter.connect(ng);
      ng.connect(bus);
      noise.start(now);

      const snap = ctx.createOscillator();
      const sg = ctx.createGain();
      snap.type = 'sawtooth';
      snap.frequency.setValueAtTime(520, now);
      snap.frequency.exponentialRampToValueAtTime(140, now + 0.085);
      sg.gain.setValueAtTime(0.2, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      snap.connect(sg);
      sg.connect(bus);
      snap.start(now);
      snap.stop(now + 0.095);
      return;
    }

    if (preset === 'bell') {
      // Bright harmonic esports bell chime (D6 + A6)
      [1174.66, 1760.0].forEach((freq, idx) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        const t = now + idx * 0.025;
        o.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(idx === 0 ? 0.24 : 0.18, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        o.connect(g);
        g.connect(bus);
        o.start(t);
        o.stop(t + 0.23);
      });
      return;
    }

    if (preset === 'arcade') {
      // Punchy rising laser crit chime
      const notes = [880, 1318.5, 1975.5];
      notes.forEach((freq, idx) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = idx === 2 ? 'sine' : 'triangle';
        const t = now + idx * 0.032;
        o.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.18, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
        o.connect(g);
        g.connect(bus);
        o.start(t);
        o.stop(t + 0.12);
      });
    }
  }

  public playZombieDeath(): void {
    const target = this.getSfxTarget();
    if (!target) return;
    const { ctx, bus } = target;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145 + Math.random() * 25, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.42);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(now);
    osc.stop(now + 0.44);
  }

  public playZombieGroan(): void {
    const target = this.getSfxTarget();
    if (!target) return;
    const { ctx, bus } = target;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    const base = 78 + Math.random() * 24;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.linearRampToValueAtTime(base * 0.72, now + 0.36);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.085, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(now);
    osc.stop(now + 0.39);
  }

  public playPlayerHurt(): void {
    const target = this.getSfxTarget();
    if (!target) return;
    const { ctx, bus } = target;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.24);
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  public playPickup(type: 'hp' | 'ammo'): void {
    const target = this.getSfxTarget();
    if (!target) return;
    const { ctx, bus } = target;
    const now = ctx.currentTime;
    const notes = type === 'hp' ? [523, 659, 880] : [440, 587, 740];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type === 'hp' ? 'sine' : 'triangle';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain);
      gain.connect(bus);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  public playWaveStart(): void {
    const target = this.getSfxTarget();
    if (!target) return;
    const { ctx, bus } = target;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.5);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(now);
    osc.stop(now + 0.56);
  }

  public playGrenadePinPull(): void {
    const target = this.getSfxTarget();
    if (!target) return;
    const { ctx, bus } = target;
    const now = ctx.currentTime;
    // Crisp metallic ring snap + spring spoon ping
    const freqs = [1650, 2320];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.045;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.62, t + 0.06);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      osc.connect(gain);
      gain.connect(bus);
      osc.start(t);
      osc.stop(t + 0.08);
    });
  }

  public playKnifeDraw(): void {
    const target = this.getSfxTarget();
    if (!target) return;
    const { ctx, bus } = target;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(2480, now + 0.14);
    gain.gain.setValueAtTime(0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playKnifeSlash(): void {
    const target = this.getSfxTarget();
    if (!target) return;
    const { ctx, bus } = target;
    const now = ctx.currentTime;
    // Air-whoosh filtered white noise burst + steel edge sweep
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * 0.16));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(380, now + 0.15);
    filter.Q.value = 1.6;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    noise.start(now);
  }

  public playTutorialStepComplete(): void {
    const target = this.getSfxTarget();
    if (!target) return;
    const { ctx, bus } = target;
    const now = ctx.currentTime;
    [587.33, 880, 1174.66].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.06;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      gain.connect(bus);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  public playCageTick(secondsLeft: number): void {
    const target = this.getSfxTarget();
    if (!target) return;
    const { ctx, bus } = target;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const baseFreq = secondsLeft <= 1 ? 1046.5 : secondsLeft <= 2 ? 880 : 660;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.82, now + 0.11);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playCageOpen(): void {
    const target = this.getSfxTarget();
    if (!target) return;
    const { ctx, bus } = target;
    const now = ctx.currentTime;
    // Heavy laser barrier power-down + metallic gate drop + battle horn
    const sweep = ctx.createOscillator();
    const sg = ctx.createGain();
    sweep.type = 'sawtooth';
    sweep.frequency.setValueAtTime(740, now);
    sweep.frequency.exponentialRampToValueAtTime(92, now + 0.34);
    sg.gain.setValueAtTime(0.24, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    sweep.connect(sg);
    sg.connect(bus);
    sweep.start(now);
    sweep.stop(now + 0.38);

    [523.25, 783.99, 1046.5].forEach((freq, idx) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      const t = now + 0.04 + idx * 0.045;
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      o.connect(g);
      g.connect(bus);
      o.start(t);
      o.stop(t + 0.24);
    });
  }

  public playRoundBanner(won: boolean): void {
    const target = this.getSfxTarget();
    if (!target) return;
    const { ctx, bus } = target;
    const now = ctx.currentTime;
    const notes = won ? [523.25, 659.25, 783.99, 1046.5] : [392.0, 349.23, 293.66];
    notes.forEach((freq, idx) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = won ? 'triangle' : 'sawtooth';
      const t = now + idx * 0.07;
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(won ? 0.2 : 0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      o.connect(g);
      g.connect(bus);
      o.start(t);
      o.stop(t + 0.3);
    });
  }

  public playMatchVictory(won: boolean): void {
    const target = this.getSfxTarget();
    if (!target) return;
    const { ctx, bus } = target;
    const now = ctx.currentTime;
    const chord = won
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
      : [329.63, 293.66, 261.63, 196.0];
    chord.forEach((freq, idx) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = won ? 'triangle' : 'sawtooth';
      const t = now + idx * 0.09;
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(won ? 0.24 : 0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      o.connect(g);
      g.connect(bus);
      o.start(t);
      o.stop(t + 0.58);
    });
  }

  public playEmoteSfx(emoteId: 'hey' | 'clap' | 'salute' | 'gg'): void {
    const target = this.getSfxTarget();
    if (!target) return;
    const { ctx, bus } = target;
    const now = ctx.currentTime;

    if (emoteId === 'clap') {
      // 4 crisp rhythmic hand-clap bursts using bandpass-filtered noise snaps
      const clapTimes = [0, 0.24, 0.48, 0.72, 0.96];
      const bufferSize = Math.floor(ctx.sampleRate * 0.085);
      const noiseBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
      }

      clapTimes.forEach((offset) => {
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1250 + Math.random() * 240, now + offset);
        filter.Q.setValueAtTime(1.4, now + offset);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.32, now + offset);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.08);
        src.connect(filter);
        filter.connect(g);
        g.connect(bus);
        src.start(now + offset);
      });
      return;
    }

    if (emoteId === 'hey') {
      // Friendly bright double-note wave chime
      const notes = [587.33, 880.0];
      notes.forEach((freq, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        const t = now + i * 0.11;
        o.frequency.setValueAtTime(freq, t);
        o.frequency.exponentialRampToValueAtTime(freq * 1.06, t + 0.14);
        g.gain.setValueAtTime(0.19, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        o.connect(g);
        g.connect(bus);
        o.start(t);
        o.stop(t + 0.24);
      });
      return;
    }

    if (emoteId === 'salute') {
      // Crisp tactical bugle-style two-step salute chime
      const notes = [440, 659.25, 880];
      notes.forEach((freq, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        const t = now + i * 0.08;
        o.frequency.setValueAtTime(freq, t);
        g.gain.setValueAtTime(0.18, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
        o.connect(g);
        g.connect(bus);
        o.start(t);
        o.stop(t + 0.26);
      });
      return;
    }

    // GG energetic chord hit
    [523.25, 659.25, 1046.5].forEach((freq, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      const t = now + i * 0.05;
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      o.connect(g);
      g.connect(bus);
      o.start(t);
      o.stop(t + 0.36);
    });
  }

  private synthShot(baseFreq: number): void {
    const target = this.getSfxTarget();
    if (!target) return;
    const { ctx, bus } = target;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.11);
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  private synthClick(freq: number, dur: number): void {
    const target = this.getSfxTarget();
    if (!target) return;
    const { ctx, bus } = target;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.5, now + dur);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(now);
    osc.stop(now + dur);
  }

  private synthExplosion(): void {
    const target = this.getSfxTarget();
    if (!target) return;
    const { ctx, bus } = target;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(22, now + 0.55);
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(now);
    osc.stop(now + 0.6);
  }

  public dispose(): void {
    this.stopMusicLoop();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.sfxBus = null;
    this.musicBus = null;
    this.buffers.clear();
  }
}
