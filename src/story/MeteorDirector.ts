import { GiftConfig, MeteorIntensity, MeteorMoment } from '../config/GiftConfig';
import { MeteorShowerEffect } from '../effects/MeteorShowerEffect';
import { CosmicAudio } from '../audio/CosmicAudio';
import { UIManager } from '../ui/UIManager';

type StoryStage = 'opening' | 'automatic' | 'interactive' | 'finale' | 'complete';

const MESSAGE_ANCHORS = [
  { x: 0.25, y: 0.68 },
  { x: 0.7, y: 0.34 },
  { x: 0.32, y: 0.42 },
  { x: 0.68, y: 0.64 },
];

export class MeteorDirector {
  private config: GiftConfig;
  private meteorEffect: MeteorShowerEffect;
  private audio: CosmicAudio;
  private ui: UIManager;
  private stage: StoryStage = 'opening';
  private timers: number[] = [];
  private clickIndex = 0;
  private lastTouchTime = 0;
  private finaleQueued = false;

  constructor(
    config: GiftConfig,
    meteorEffect: MeteorShowerEffect,
    audio: CosmicAudio,
    ui: UIManager
  ) {
    this.config = config;
    this.meteorEffect = meteorEffect;
    this.audio = audio;
    this.ui = ui;
  }

  async start(): Promise<void> {
    if (this.stage !== 'opening') return;

    await this.audio.start();
    this.clearTimers();
    this.meteorEffect.clear();
    this.clickIndex = 0;
    this.finaleQueued = false;
    this.stage = 'automatic';
    this.ui.hideOpening();
    this.ui.hideFinale();
    this.ui.hideInteractionHint();

    this.schedule(() => {
      this.ui.showMessage(this.config.waitingLine, { x: 0.5, y: 0.68 }, 3600);
    }, 900);

    this.config.meteors.forEach((moment, index) => {
      this.schedule(() => this.playScriptedMeteor(moment, index), moment.delay * 1000);
    });

    this.scheduleAmbientMeteor(6500);

    const lastMoment = this.config.meteors[this.config.meteors.length - 1];
    const interactionDelay = (lastMoment?.delay ?? 40) * 1000 + 7200;
    this.schedule(() => this.beginInteraction(), interactionDelay);
  }

  handleSkyTouch(normalizedX: number, normalizedY: number): void {
    if (this.stage !== 'interactive') return;

    const now = performance.now();
    if (now - this.lastTouchTime < 1350) return;
    this.lastTouchTime = now;

    const message = this.config.clickMeteorPool[this.clickIndex % this.config.clickMeteorPool.length];
    const intensity: MeteorIntensity = this.clickIndex === this.config.clickMeteorPool.length - 1
      ? 'radiant'
      : 'bright';
    const anchor = {
      x: Math.min(0.76, Math.max(0.24, (normalizedX + 1) / 2)),
      y: Math.min(0.72, Math.max(0.3, 1 - (normalizedY + 1) / 2 + 0.16)),
    };

    this.audio.playMeteor(intensity);
    this.meteorEffect.spawn({
      intensity,
      target: { x: normalizedX, y: normalizedY },
      onIlluminate: () => this.ui.showMessage(message, anchor, 5200),
    });
    this.clickIndex += 1;

    if (this.clickIndex >= this.config.clickMeteorPool.length && !this.finaleQueued) {
      this.finaleQueued = true;
      this.schedule(() => this.beginFinale(), 6200);
    }
  }

  replay(): void {
    this.clearTimers();
    this.meteorEffect.clear();
    this.stage = 'opening';
    this.clickIndex = 0;
    this.finaleQueued = false;
    this.ui.resetExperience();
  }

  setMuted(muted: boolean): void {
    this.audio.setMuted(muted);
  }

  dispose(): void {
    this.clearTimers();
  }

  private playScriptedMeteor(moment: MeteorMoment, index: number): void {
    if (this.stage !== 'automatic') return;

    this.audio.playMeteor(moment.intensity);
    this.meteorEffect.spawn({
      intensity: moment.intensity,
      onIlluminate: () => {
        this.ui.showMessage(moment.message, MESSAGE_ANCHORS[index % MESSAGE_ANCHORS.length], 6200);
      },
    });

    const companionCount = moment.intensity === 'radiant' ? 3 : moment.intensity === 'bright' ? 2 : 1;
    for (let i = 0; i < companionCount; i++) {
      this.schedule(() => {
        if (this.stage === 'automatic') {
          this.meteorEffect.spawn({ intensity: 'gentle' });
        }
      }, 220 + i * 210);
    }
  }

  private beginInteraction(): void {
    if (this.stage !== 'automatic') return;

    this.stage = 'interactive';
    this.ui.showInteractionHint(this.config.responseLine);
    this.schedule(() => this.beginFinale(), 28000);
  }

  private beginFinale(): void {
    if (this.stage === 'finale' || this.stage === 'complete' || this.stage === 'opening') return;

    this.stage = 'finale';
    this.clearTimers();
    this.ui.hideInteractionHint();
    this.ui.clearMessage();

    const finalePattern: Array<{ delay: number; intensity: MeteorIntensity }> = [
      { delay: 0, intensity: 'bright' },
      { delay: 220, intensity: 'gentle' },
      { delay: 440, intensity: 'radiant' },
      { delay: 690, intensity: 'gentle' },
      { delay: 940, intensity: 'bright' },
      { delay: 1240, intensity: 'radiant' },
    ];
    finalePattern.forEach(item => {
      this.schedule(() => {
        this.audio.playMeteor(item.intensity);
        this.meteorEffect.spawn({ intensity: item.intensity });
      }, item.delay);
    });

    this.schedule(() => {
      this.audio.playFinale();
      this.meteorEffect.formName(this.config.recipientName);
    }, 2450);

    this.schedule(() => {
      this.stage = 'complete';
      this.ui.showFinale();
    }, 8000);
  }

  private scheduleAmbientMeteor(delay: number): void {
    this.schedule(() => {
      if (this.stage === 'automatic' || this.stage === 'interactive') {
        this.meteorEffect.spawn({ intensity: 'gentle' });
        this.scheduleAmbientMeteor(5200 + Math.random() * 3600);
      }
    }, delay);
  }

  private schedule(callback: () => void, delay: number): void {
    const timer = window.setTimeout(() => {
      this.timers = this.timers.filter(item => item !== timer);
      callback();
    }, delay);
    this.timers.push(timer);
  }

  private clearTimers(): void {
    this.timers.forEach(timer => window.clearTimeout(timer));
    this.timers = [];
  }
}
