import { HeartPose, Pinch } from '../interaction/HandGestures';
import type { HandFrame } from '../interaction/HandGestures';
import type { HandTracker } from '../interaction/HandTracker';
import { starMoments } from '../config/StarMoments';
import { screenPoint } from './GiftStarTrails';
import { appendPoint, type StarTrailPoint } from './StarPath';
import { playHeart } from './HeartSky';

interface Actions {
  draw(points: StarTrailPoint[]): void;
  release(x: number, y: number): void;
  touch(x: number, y: number, spread: boolean): void;
}

export class GiftHands {
  private button = document.createElement('button');
  private status = document.createElement('p');
  private cursor = document.createElement('i');
  private listeners = new AbortController();
  private phase: 'intro' | 'ready' | 'wish' | 'gather' | 'heart' | 'done' = 'intro';
  private mode: 'off' | 'loading' | 'active' = 'off';
  private generation = 0;
  private pinch = new Pinch();
  private pose = new HeartPose();
  private points: StarTrailPoint[] = [];
  private lastPoint = 0;
  private readonly dust = Array.from({ length: 6 }, () => document.createElement('i'));
  private lastDust?: { x: number; y: number };
  private timeout?: number;
  private heartCleanup?: () => void;

  constructor(private tracker: HandTracker, private actions: Actions) {
    this.button.className = 'gift-hand';
    this.button.type = 'button';
    this.status.className = 'gift-hand-status';
    this.status.setAttribute('role', 'status');
    this.cursor.className = 'gift-fingertip';
    this.cursor.hidden = true;
    for (const dot of this.dust) dot.className = 'gift-hand-dust';
    document.body.append(this.button, this.status, this.cursor, ...this.dust);
    this.render();
    this.button.onclick = () => {
      if (this.mode === 'off') void this.start();
      else this.stop();
      this.button.blur();
    };
    tracker.setOnTracking(frame => this.frame(frame));
    tracker.onError = () => this.failure();
    const signal = this.listeners.signal;
    // 手动输入优先，避免两种输入同时改写正在绘制的星迹。
    window.addEventListener('pointerdown', event => {
      if (this.running && event.target instanceof Element && event.target.closest('#canvas,.gift-interaction-hint,.gift-letter-open')) {
        this.stop();
      }
    }, { capture: true, signal });
    window.addEventListener('keydown', event => {
      if (event.key === 'Escape' || (['Enter', ' '].includes(event.key) &&
          event.target instanceof Element && event.target.matches('body,#canvas,.gift-interaction-hint,.gift-letter-open'))) {
        this.stop();
      }
    }, { capture: true, signal });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.stop();
    }, { signal });
    window.addEventListener('pagehide', () => this.stop(), { signal });
  }

  get running(): boolean { return this.mode !== 'off'; }

  ready(index: number): void {
    this.phase = 'ready';
    this.cursor.style.color = starMoments[index % starMoments.length].trail;
    this.render();
  }

  collected(last: boolean): void {
    clearTimeout(this.timeout);
    this.phase = last ? 'gather' : 'wish';
    this.points = [];
    this.reset();
    if (last) this.stop();
    this.render();
  }

  finale(): void {
    this.phase = 'heart';
    this.render();
  }

  private render(): void {
    const heart = this.phase === 'heart';
    this.button.hidden = !['ready', 'heart'].includes(this.phase) && !this.running;
    this.button.textContent = this.mode === 'loading' ? '取消开启' : this.running ? '关闭摄像头'
      : heart ? '用镜头比个心' : '用镜头摘星';
    this.button.setAttribute('aria-pressed', String(this.running));
    this.button.title = this.running ? '关闭摄像头' : '开启摄像头，仅在本机识别手势';
    document.body.classList.toggle('hand-mode', this.running);
    this.say(this.mode === 'loading' ? '正在准备镜头 · 画面只在本机处理'
      : !this.running ? '' : heart ? '双手比心，食指在上，拇指在下，停一会儿'
      : this.phase === 'ready' ? '伸出一只手，张开拇指和食指' : '');
  }

  private say(message: string): void {
    if (this.status.textContent !== message) this.status.textContent = message;
  }

  private async start(): Promise<void> {
    const id = ++this.generation;
    this.mode = 'loading';
    this.render();
    this.timeout = window.setTimeout(() => this.failure(), 30000);
    const ok = await this.tracker.start(undefined, this.phase === 'heart');
    if (id !== this.generation) return;
    clearTimeout(this.timeout);
    if (!ok) return this.failure();
    this.mode = 'active';
    this.render();
    if (this.phase === 'heart') this.timeout = window.setTimeout(() => this.stop(), 30000);
  }

  private failure(): void {
    this.stop();
    this.say(this.phase === 'heart' ? '镜头未能开启，仍可读信' : '镜头未能开启，轻点夜空也能接星');
    this.timeout = window.setTimeout(() => this.say(''), 3800);
  }

  stop(): void {
    clearTimeout(this.timeout);
    ++this.generation;
    if (this.running) this.tracker.stop();
    this.mode = 'off';
    this.reset();
    this.render();
  }

  private reset(): void {
    this.pinch.reset();
    this.pose.reset();
    this.cursor.hidden = true;
    this.lastDust = undefined;
    for (const dot of this.dust) dot.getAnimations().forEach(animation => animation.cancel());
    if (this.points.length) this.actions.draw([]);
    this.points = [];
  }

  private frame(frame: HandFrame): void {
    if (this.mode !== 'active') return;
    const now = performance.now();
    if (this.phase === 'heart') {
      if (this.pose.update(frame, now)) {
        this.phase = 'done';
        this.stop();
        this.heartCleanup = playHeart();
      }
      return;
    }
    if (this.phase !== 'ready') return;
    const finger = this.pinch.update(frame, now);
    if (!finger) {
      this.reset();
      this.say('伸出一只手，张开拇指和食指');
      return;
    }
    const x = finger.x * innerWidth;
    const y = finger.y * innerHeight;
    this.cursor.hidden = false;
    this.cursor.classList.toggle('holding', finger.holding);
    this.cursor.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
    if (finger.released && this.points.length) {
      this.actions.release(x, y);
      return;
    }
    if (!finger.holding) {
      if (this.points.length) {
        this.actions.draw([]);
        this.points = [];
      }
      this.say(finger.waiting ? '张开拇指和食指' : '捏合拇指和食指，摘一颗星');
      this.actions.touch(x, y, finger.spread);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches &&
          (!this.lastDust || Math.hypot(x - this.lastDust.x, y - this.lastDust.y) > 8)) {
        this.lastDust = { x, y };
        const dot = this.dust.shift()!;
        this.dust.push(dot);
        dot.style.color = this.cursor.style.color;
        dot.style.left = x + 'px';
        dot.style.top = y + 'px';
        dot.getAnimations().forEach(animation => animation.cancel());
        dot.animate([{ opacity: .7 }, { opacity: 0, transform: 'translateY(6px)' }], { duration: 350 });
      }
      return;
    }
    this.say('保持捏合画出星迹，松手送出星光');
    const position = screenPoint(x, y);
    const previous = this.points[this.points.length - 1];
    const distance = previous ? Math.hypot(
      (position.x - previous.position.x) * innerWidth / 2,
      (position.y - previous.position.y) * innerHeight / 2
    ) : 0;
    if (previous && distance < 3) return;
    const speed = Math.min(1, distance / Math.max(16, now - this.lastPoint));
    this.lastPoint = now;
    appendPoint(this.points, { position, speed });
    this.actions.draw(this.points);
  }

  dispose(): void {
    this.stop();
    this.listeners.abort();
    this.button.remove();
    this.cursor.remove();
    for (const dot of this.dust) dot.remove();
    this.status.remove();
    this.heartCleanup?.();
  }
}
