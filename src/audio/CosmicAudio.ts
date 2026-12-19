import { starMoments } from '../config/StarMoments';

// 沿用流星雨版的环境底音与正弦钟声，只有真实操作才启动音频。
export class CosmicAudio {
  private context?: AudioContext;
  private output?: GainNode;
  private readonly button = document.createElement('button');
  private readonly events = new AbortController();
  private muted = false;
  private lastTrailAt = -1;

  constructor() {
    if (!window.AudioContext) return;
    const { signal } = this.events;
    this.button.type = 'button';
    this.button.className = 'gift-sound';
    this.button.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true"><path d="M3 10v4m4-8v12m5-15v18m5-14v10m4-7v4"/><path class="mute" d="M3 3l18 18"/></svg>';
    this.button.setAttribute('aria-label', '星空声音');
    this.button.addEventListener('click', () => {
      this.muted = !this.muted;
      this.updateSound();
      if (!this.muted) {
        this.unlock();
        this.tone(392, .026, .9);
      }
    });
    this.updateSound();
    document.body.append(this.button);
    window.addEventListener('pointerdown', this.unlock, { signal, capture: true });
    window.addEventListener('pointerup', this.unlock, { signal, capture: true });
    window.addEventListener('keydown', this.unlock, { signal, capture: true });
    document.addEventListener('visibilitychange', this.updateSound, { signal });
  }

  private unlock = (event?: Event): void => {
    if (this.muted || document.hidden || !window.AudioContext) return;
    if (event?.target instanceof Node && this.button.contains(event.target)) return;
    if (event instanceof KeyboardEvent && !['Enter', ' '].includes(event.key)) return;
    try {
      if (!this.context) {
        const ctx = this.context = new AudioContext();
        this.output = ctx.createGain();
        this.output.gain.value = 0;
        this.output.connect(ctx.destination);
        // 两个轻微错开的低音产生自然起伏。
        const bed = ctx.createGain();
        bed.gain.value = .009;
        bed.connect(this.output);
        for (const hz of [130.81, 131]) {
          const wave = ctx.createOscillator();
          wave.frequency.value = hz;
          wave.connect(bed);
          wave.start();
        }
        this.updateSound();
      }
      if (this.context.state !== 'running') void this.context.resume().catch(() => this.dispose());
    } catch {
      this.dispose();
    }
  };

  private updateSound = (): void => {
    this.button.setAttribute('aria-pressed', String(!this.muted));
    this.button.title = this.muted ? '开启声音' : '关闭声音';
    if (this.output && this.context) {
      this.output.gain.setTargetAtTime(this.muted || document.hidden ? 0 : 1, this.context.currentTime, .025);
    }
  };

  private tone(hz: number, volume: number, duration: number, delay = 0): void {
    const ctx = this.context;
    if (!ctx || !this.output || this.muted || document.hidden) return;
    const start = ctx.currentTime + delay;
    const wave = ctx.createOscillator();
    const gain = ctx.createGain();
    wave.frequency.value = hz;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + .045);
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    wave.connect(gain).connect(this.output);
    wave.start(start);
    wave.stop(start + duration + .02);
  }

  trail(index: number, speed: number): void {
    if (!this.context || this.muted || this.context.currentTime - this.lastTrailAt < .16) return;
    this.lastTrailAt = this.context.currentTime;
    this.tone(starMoments[index % starMoments.length].note * 2, .007 + speed * .009, .55);
  }

  catchStar(index: number): void {
    const note = starMoments[index % starMoments.length].note;
    this.tone(note, .095, 2.6);
    this.tone(note * 2, .022, 1.1);
  }

  finale(): void {
    starMoments.forEach(({ note }, index) => this.tone(note, .054, 4, index * .18));
  }

  dispose(): void {
    this.events.abort();
    this.button.remove();
    void this.context?.close().catch(() => {});
    this.context = undefined;
    this.output = undefined;
  }
}
