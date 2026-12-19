// 王國章節的合成音效（沿用 2D 城堡塔防，靜音設定改由遊戲存檔統一管理）
class SoundEngine {
  private ctx: AudioContext | null = null;
  private isMuted: boolean = false;
  private volume: number = 0.3;

  private initCtx() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
  }

  /** 手機要在使用者點擊時建立／恢復聲音，iOS 靜音鍵開著也要能出聲 */
  public unlock(): void {
    try {
      const nav = navigator as Navigator & { audioSession?: { type: string } };
      if (nav.audioSession) nav.audioSession.type = 'playback';
    } catch {
      // ignore
    }
    this.initCtx();
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
  }

  public arrow() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(800, t);
      osc.frequency.exponentialRampToValueAtTime(350, t + 0.08);

      gain.gain.setValueAtTime(this.volume * 0.4, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.09);
    } catch {
      // ignore
    }
  }

  public magic() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(600, t);
      osc.frequency.linearRampToValueAtTime(1100, t + 0.08);
      osc.frequency.exponentialRampToValueAtTime(450, t + 0.22);

      gain.gain.setValueAtTime(this.volume * 0.35, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.23);
    } catch {
      // ignore
    }
  }

  public bomb() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      // White noise buffer for explosion rattle
      const bufferSize = this.ctx.sampleRate * 0.3;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }

      const whiteNoise = this.ctx.createBufferSource();
      whiteNoise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(400, t);
      filter.frequency.exponentialRampToValueAtTime(60, t + 0.3);

      const noiseGain = this.ctx.createGain();
      noiseGain.gain.setValueAtTime(this.volume * 0.6, t);
      noiseGain.gain.exponentialRampToValueAtTime(0.01, t + 0.3);

      whiteNoise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(this.ctx.destination);

      // Low frequency punch
      const subOsc = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      subOsc.type = 'sawtooth';
      subOsc.frequency.setValueAtTime(150, t);
      subOsc.frequency.exponentialRampToValueAtTime(30, t + 0.35);

      subGain.gain.setValueAtTime(this.volume * 0.5, t);
      subGain.gain.exponentialRampToValueAtTime(0.01, t + 0.35);

      subOsc.connect(subGain);
      subGain.connect(this.ctx.destination);

      whiteNoise.start(t);
      subOsc.start(t);
      whiteNoise.stop(t + 0.32);
      subOsc.stop(t + 0.36);
    } catch {
      // ignore
    }
  }

  public hit() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(220, t);
      osc.frequency.exponentialRampToValueAtTime(80, t + 0.08);
      gain.gain.setValueAtTime(this.volume * 0.35, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.09);
    } catch {
      // ignore
    }
  }

  public sword() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(1200, t);
      osc.frequency.exponentialRampToValueAtTime(300, t + 0.06);

      gain.gain.setValueAtTime(this.volume * 0.25, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.07);
    } catch {
      // ignore
    }
  }

  public meteor() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      // Incoming whistling howl
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1200, t);
      osc.frequency.exponentialRampToValueAtTime(180, t + 0.45);

      gain.gain.setValueAtTime(this.volume * 0.4, t);
      gain.gain.linearRampToValueAtTime(this.volume * 0.7, t + 0.4);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.5);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.5);

      // Delayed earth-shattering boom
      setTimeout(() => this.bomb(), 400);
    } catch {
      // ignore
    }
  }

  public coin() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const osc1 = this.ctx.createOscillator();
      const gain1 = this.ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(987.77, t); // B5
      gain1.gain.setValueAtTime(this.volume * 0.25, t);
      gain1.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc1.connect(gain1);
      gain1.connect(this.ctx.destination);
      osc1.start(t);
      osc1.stop(t + 0.11);

      const osc2 = this.ctx.createOscillator();
      const gain2 = this.ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(1318.51, t + 0.07); // E6
      gain2.gain.setValueAtTime(this.volume * 0.28, t + 0.07);
      gain2.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc2.connect(gain2);
      gain2.connect(this.ctx.destination);
      osc2.start(t + 0.07);
      osc2.stop(t + 0.22);
    } catch {
      // ignore
    }
  }

  public horn() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const notes = [293.66, 369.99, 440, 587.33]; // D4, F#4, A4, D5 fanfare
      notes.forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t + idx * 0.1);
        gain.gain.setValueAtTime(this.volume * 0.28, t + idx * 0.1);
        gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.1 + (idx === notes.length - 1 ? 0.6 : 0.2));
        osc.connect(gain);
        gain.connect(this.ctx!.destination);
        osc.start(t + idx * 0.1);
        osc.stop(t + idx * 0.1 + (idx === notes.length - 1 ? 0.65 : 0.22));
      });
    } catch {
      // ignore
    }
  }

  public soldierReady() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(320, t);
      osc.frequency.exponentialRampToValueAtTime(640, t + 0.15);
      gain.gain.setValueAtTime(this.volume * 0.35, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.21);
    } catch {
      // ignore
    }
  }

  public victory() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const chords = [
        { f: 523.25, time: 0, dur: 0.25 }, // C5
        { f: 659.25, time: 0.2, dur: 0.25 }, // E5
        { f: 783.99, time: 0.4, dur: 0.25 }, // G5
        { f: 1046.50, time: 0.6, dur: 0.8 }, // C6
      ];
      chords.forEach(({ f, time, dur }) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t + time);
        gain.gain.setValueAtTime(this.volume * 0.35, t + time);
        gain.gain.exponentialRampToValueAtTime(0.001, t + time + dur);
        osc.connect(gain);
        gain.connect(this.ctx!.destination);
        osc.start(t + time);
        osc.stop(t + time + dur + 0.05);
      });
    } catch {
      // ignore
    }
  }

  public defeat() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const notes = [440, 415.3, 392, 349.23];
      notes.forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t + idx * 0.25);
        gain.gain.setValueAtTime(this.volume * 0.3, t + idx * 0.25);
        gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.25 + 0.35);
        osc.connect(gain);
        gain.connect(this.ctx!.destination);
        osc.start(t + idx * 0.25);
        osc.stop(t + idx * 0.25 + 0.36);
      });
    } catch {
      // ignore
    }
  }

  // 1. 建造塔樓音效 (Hammer strike & stone foundation thud)
  public buildTower() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      // Stone thud
      const thud = this.ctx.createOscillator();
      const thudGain = this.ctx.createGain();
      thud.type = 'triangle';
      thud.frequency.setValueAtTime(260, t);
      thud.frequency.exponentialRampToValueAtTime(65, t + 0.16);
      thudGain.gain.setValueAtTime(this.volume * 0.45, t);
      thudGain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      thud.connect(thudGain);
      thudGain.connect(this.ctx.destination);
      thud.start(t);
      thud.stop(t + 0.19);

      // Hammer metallic clink
      const clink = this.ctx.createOscillator();
      const clinkGain = this.ctx.createGain();
      clink.type = 'sine';
      clink.frequency.setValueAtTime(1480, t + 0.05);
      clink.frequency.exponentialRampToValueAtTime(950, t + 0.18);
      clinkGain.gain.setValueAtTime(this.volume * 0.35, t + 0.05);
      clinkGain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      clink.connect(clinkGain);
      clinkGain.connect(this.ctx.destination);
      clink.start(t + 0.05);
      clink.stop(t + 0.24);
    } catch {
      // ignore
    }
  }

  // 2. 升級塔樓音效 (Grand ascending golden fanfare)
  public upgradeTower() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      const notes = [
        { f: 523.25, time: 0, dur: 0.12 }, // C5
        { f: 659.25, time: 0.08, dur: 0.12 }, // E5
        { f: 783.99, time: 0.16, dur: 0.14 }, // G5
        { f: 1046.5, time: 0.24, dur: 0.35 }, // C6
      ];
      notes.forEach(({ f, time, dur }) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, t + time);
        gain.gain.setValueAtTime(this.volume * 0.4, t + time);
        gain.gain.exponentialRampToValueAtTime(0.001, t + time + dur);
        osc.connect(gain);
        gain.connect(this.ctx!.destination);
        osc.start(t + time);
        osc.stop(t + time + dur + 0.04);
      });
    } catch {
      // ignore
    }
  }

  // 3. 召喚援軍音效 (Rally call whistle & boots muster)
  public reinforce() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      // High rally whistle
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(580, t);
      osc.frequency.linearRampToValueAtTime(1150, t + 0.1);
      osc.frequency.exponentialRampToValueAtTime(700, t + 0.2);
      gain.gain.setValueAtTime(this.volume * 0.38, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.23);

      // Marching muster thump
      const sub = this.ctx.createOscillator();
      const subGain = this.ctx.createGain();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(320, t + 0.06);
      sub.frequency.exponentialRampToValueAtTime(90, t + 0.24);
      subGain.gain.setValueAtTime(this.volume * 0.35, t + 0.06);
      subGain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      sub.connect(subGain);
      subGain.connect(this.ctx.destination);
      sub.start(t + 0.06);
      sub.stop(t + 0.27);
    } catch {
      // ignore
    }
  }

  // 4. 英雄技能施放音效 (Holy divine radiant shockwave chime)
  public heroSkill() {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      // Holy bell chime (harmonic octaves)
      [659.25, 1318.51].forEach((freq) => {
        const osc = this.ctx!.createOscillator();
        const gain = this.ctx!.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(this.volume * 0.35, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
        osc.connect(gain);
        gain.connect(this.ctx!.destination);
        osc.start(t);
        osc.stop(t + 0.58);
      });

      // Radiant wave whoosh
      const wave = this.ctx.createOscillator();
      const waveGain = this.ctx.createGain();
      wave.type = 'triangle';
      wave.frequency.setValueAtTime(380, t);
      wave.frequency.exponentialRampToValueAtTime(880, t + 0.2);
      waveGain.gain.setValueAtTime(this.volume * 0.3, t);
      waveGain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      wave.connect(waveGain);
      waveGain.connect(this.ctx.destination);
      wave.start(t);
      wave.stop(t + 0.32);
    } catch {
      // ignore
    }
  }

  // 5. 敵軍陣亡音效 (Squish / death pop or boss explosion)
  public enemyDeath(isBoss: boolean = false) {
    if (this.isMuted) return;
    this.initCtx();
    if (!this.ctx) return;
    try {
      const t = this.ctx.currentTime;
      if (isBoss) {
        this.bomb();
        return;
      }
      // Monster defeat squish
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(280, t);
      osc.frequency.exponentialRampToValueAtTime(60, t + 0.12);
      gain.gain.setValueAtTime(this.volume * 0.25, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.13);
    } catch {
      // ignore
    }
  }
}

export const sound = new SoundEngine();
