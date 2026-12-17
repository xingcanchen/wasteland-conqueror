import { SOUND_BY_ID, soundFiles, type SoundBus, type SoundCue } from "./soundManifest";

/**
 * 声音播放器：音乐、音效、界面音三路音量分开调。
 * 音效用 Web Audio 解码后缓存，同一条随机挑一个版本、音高微调，听着不机械；
 * 音乐用 <audio> 流式播放，切换时淡入淡出。
 * 清单里还没有文件的条目直接跳过；浏览器要求先有一次点击才能出声，第一次点击前的请求会被忽略。
 */

export interface AudioLevels {
  music: number;
  sfx: number;
  ui: number;
  muted: boolean;
}

const FADE_MS = 900;

class AudioEngine {
  private ctx: AudioContext | null = null;
  private gains: Partial<Record<SoundBus, GainNode>> = {};
  private buffers = new Map<string, Promise<AudioBuffer | null>>();
  private lastPlayed = new Map<string, number>();
  private levels: AudioLevels = { music: 0.6, sfx: 0.8, ui: 0.7, muted: false };
  private musicEl: HTMLAudioElement | null = null;
  private musicId: string | null = null;
  private wantedMusic: string | null = null;
  private unlocked = false;

  constructor() {
    if (typeof window === "undefined") return;
    const unlock = () => {
      this.unlocked = true;
      void this.context()?.resume();
      if (this.wantedMusic && this.wantedMusic !== this.musicId) this.playMusic(this.wantedMusic);
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
  }

  setLevels(levels: AudioLevels) {
    this.levels = levels;
    for (const bus of ["sfx", "ui"] as const) {
      const g = this.gains[bus];
      if (g) g.gain.value = levels.muted ? 0 : levels[bus];
    }
    if (this.musicEl) this.musicEl.volume = this.musicVolume(this.musicId);
  }

  /** 放一条音效或界面音（找不到、没文件、冷却中都静默跳过） */
  play(id: string, delayMs = 0) {
    const cue = SOUND_BY_ID[id];
    if (!cue || !cue.ready) return;
    if (cue.bus === "music") {
      window.setTimeout(() => this.playSting(cue), delayMs);
      return;
    }
    if (!this.unlocked || this.levels.muted) return;
    const now = performance.now() + delayMs;
    if (now - (this.lastPlayed.get(id) ?? -1e9) < (cue.cooldownMs ?? 0)) return;
    this.lastPlayed.set(id, now);
    const files = soundFiles(cue);
    const file = files[Math.floor(Math.random() * files.length)];
    void this.buffer(file).then((buf) => {
      const ctx = this.ctx;
      const bus = this.gains[cue.bus];
      if (!buf || !ctx || !bus) return;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = cue.bus === "sfx" ? 0.95 + Math.random() * 0.1 : 1;
      const g = ctx.createGain();
      g.gain.value = cue.volume;
      src.connect(g).connect(bus);
      src.start(ctx.currentTime + delayMs / 1000);
    });
  }

  /** 换背景音乐；同一首不重来。没有文件的曲目等于静音 */
  playMusic(id: string | null) {
    this.wantedMusic = id;
    if (id === this.musicId) return;
    const cue = id ? SOUND_BY_ID[id] : undefined;
    const old = this.musicEl;
    this.musicEl = null;
    this.musicId = null;
    if (old) this.fade(old, 0, () => old.pause());
    if (!cue || !cue.ready || !this.unlocked) return;
    const el = new Audio(soundFiles(cue)[0]);
    el.loop = !!cue.loop;
    el.volume = 0;
    this.musicEl = el;
    this.musicId = cue.id;
    void el.play().catch(() => undefined);
    this.fade(el, this.musicVolume(cue.id));
  }

  private playSting(cue: SoundCue) {
    if (!this.unlocked || this.levels.muted) return;
    const el = new Audio(soundFiles(cue)[0]);
    el.volume = Math.min(1, this.levels.music * cue.volume);
    // 短乐句响的时候背景音乐压低
    const bg = this.musicEl;
    if (bg) this.fade(bg, this.musicVolume(this.musicId) * 0.25);
    el.onended = () => {
      if (bg && bg === this.musicEl) this.fade(bg, this.musicVolume(this.musicId));
    };
    void el.play().catch(() => undefined);
  }

  private musicVolume(id: string | null): number {
    if (this.levels.muted || !id) return 0;
    return Math.min(1, this.levels.music * (SOUND_BY_ID[id]?.volume ?? 1));
  }

  private fade(el: HTMLAudioElement, to: number, done?: () => void) {
    const from = el.volume;
    const start = performance.now();
    const step = () => {
      const t = Math.min(1, (performance.now() - start) / FADE_MS);
      el.volume = Math.max(0, Math.min(1, from + (to - from) * t));
      if (t < 1) requestAnimationFrame(step);
      else done?.();
    };
    requestAnimationFrame(step);
  }

  private context(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof AudioContext === "undefined") return null;
    const ctx = new AudioContext();
    for (const bus of ["sfx", "ui"] as const) {
      const g = ctx.createGain();
      g.gain.value = this.levels.muted ? 0 : this.levels[bus];
      g.connect(ctx.destination);
      this.gains[bus] = g;
    }
    this.ctx = ctx;
    return ctx;
  }

  private buffer(file: string): Promise<AudioBuffer | null> {
    let p = this.buffers.get(file);
    if (!p) {
      const ctx = this.context();
      p = ctx
        ? fetch(file)
            .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
            .then((data) => ctx.decodeAudioData(data))
            .catch(() => null)
        : Promise.resolve(null);
      this.buffers.set(file, p);
    }
    return p;
  }
}

export const audio = new AudioEngine();
