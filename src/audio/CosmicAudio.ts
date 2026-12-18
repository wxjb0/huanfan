import { AudioConfig, MeteorIntensity } from '../config/GiftConfig';

const INTENSITY_GAIN: Record<MeteorIntensity, number> = {
  gentle: 0.72,
  bright: 0.9,
  radiant: 1.08,
};

export class CosmicAudio {
  private config: AudioConfig;
  private context: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientNodes: AudioNode[] = [];
  private muted: boolean;

  constructor(config: AudioConfig, muted: boolean) {
    this.config = config;
    this.muted = muted;
  }

  async start(): Promise<void> {
    if (!this.context) {
      const AudioContextClass = window.AudioContext
        || (window as typeof window & { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;
      this.context = new AudioContextClass();
      this.createAudioGraph();
    }

    if (this.context.state === 'suspended') {
      await this.context.resume();
    }
    this.applyMuteState(0.45);
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyMuteState(0.28);
  }

  isMuted(): boolean {
    return this.muted;
  }

  playMeteor(intensity: MeteorIntensity): void {
    if (!this.context || !this.masterGain || this.muted) return;

    const now = this.context.currentTime;
    const duration = intensity === 'radiant' ? 1.8 : 1.35;
    const gainScale = this.config.meteorVolume * INTENSITY_GAIN[intensity];

    const tone = this.context.createOscillator();
    const toneGain = this.context.createGain();
    const toneFilter = this.context.createBiquadFilter();
    tone.type = 'sine';
    tone.frequency.setValueAtTime(intensity === 'radiant' ? 1500 : 1180, now);
    tone.frequency.exponentialRampToValueAtTime(360, now + duration);
    toneFilter.type = 'lowpass';
    toneFilter.frequency.setValueAtTime(2400, now);
    toneGain.gain.setValueAtTime(0.0001, now);
    toneGain.gain.exponentialRampToValueAtTime(gainScale * 0.42, now + 0.08);
    toneGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    tone.connect(toneFilter).connect(toneGain).connect(this.masterGain);
    tone.start(now);
    tone.stop(now + duration + 0.05);

    const air = this.context.createBufferSource();
    const airFilter = this.context.createBiquadFilter();
    const airGain = this.context.createGain();
    air.buffer = this.createNoiseBuffer(duration);
    airFilter.type = 'bandpass';
    airFilter.Q.value = 0.7;
    airFilter.frequency.setValueAtTime(1800, now);
    airFilter.frequency.exponentialRampToValueAtTime(720, now + duration);
    airGain.gain.setValueAtTime(0.0001, now);
    airGain.gain.exponentialRampToValueAtTime(gainScale * 0.34, now + 0.12);
    airGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    air.connect(airFilter).connect(airGain).connect(this.masterGain);
    air.start(now);
  }

  playFinale(): void {
    if (!this.context || !this.masterGain || this.muted) return;

    const now = this.context.currentTime;
    [392, 523.25, 659.25].forEach((frequency, index) => {
      const oscillator = this.context!.createOscillator();
      const gain = this.context!.createGain();
      const start = now + index * 0.34;
      oscillator.type = 'sine';
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(this.config.meteorVolume * 0.26, start + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 2.4);
      oscillator.connect(gain).connect(this.masterGain!);
      oscillator.start(start);
      oscillator.stop(start + 2.5);
    });
  }

  dispose(): void {
    this.ambientNodes.forEach(node => {
      if ('stop' in node && typeof node.stop === 'function') {
        try {
          node.stop();
        } catch {
          // 已结束的音频节点不需要重复停止。
        }
      }
      node.disconnect();
    });
    this.ambientNodes = [];
    void this.context?.close();
    this.context = null;
  }

  private createAudioGraph(): void {
    if (!this.context) return;

    this.masterGain = this.context.createGain();
    this.masterGain.gain.value = 0;
    this.masterGain.connect(this.context.destination);

    this.ambientGain = this.context.createGain();
    this.ambientGain.gain.value = this.config.ambientVolume;
    this.ambientGain.connect(this.masterGain);

    const noise = this.context.createBufferSource();
    const lowpass = this.context.createBiquadFilter();
    noise.buffer = this.createNoiseBuffer(5);
    noise.loop = true;
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 310;
    lowpass.Q.value = 0.5;
    noise.connect(lowpass).connect(this.ambientGain);
    noise.start();

    const drone = this.context.createOscillator();
    const droneGain = this.context.createGain();
    drone.type = 'sine';
    drone.frequency.value = 73.42;
    droneGain.gain.value = 0.16;
    drone.connect(droneGain).connect(this.ambientGain);
    drone.start();

    const breath = this.context.createOscillator();
    const breathDepth = this.context.createGain();
    breath.type = 'sine';
    breath.frequency.value = 0.075;
    breathDepth.gain.value = this.config.ambientVolume * 0.28;
    breath.connect(breathDepth).connect(this.ambientGain.gain);
    breath.start();

    this.ambientNodes.push(noise, lowpass, drone, droneGain, breath, breathDepth);
  }

  private applyMuteState(duration: number): void {
    if (!this.context || !this.masterGain) return;
    const now = this.context.currentTime;
    const target = this.muted ? 0 : 1;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(0.0001, this.masterGain.gain.value), now);
    this.masterGain.gain.exponentialRampToValueAtTime(Math.max(0.0001, target), now + duration);
    if (target === 0) {
      this.masterGain.gain.setValueAtTime(0, now + duration + 0.01);
    }
  }

  private createNoiseBuffer(duration: number): AudioBuffer {
    const context = this.context!;
    const length = Math.floor(context.sampleRate * duration);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    let previous = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      previous = previous * 0.965 + white * 0.035;
      data[i] = previous * 0.72;
    }
    return buffer;
  }
}
