import type { NormalizedLandmark as Point } from '@mediapipe/hands';

export interface HandFrame {
  hands: Point[][];
  aspect: number;
}

function distance(a: Point, b: Point, aspect: number): number {
  return Math.hypot((a.x - b.x) * aspect, a.y - b.y);
}

function palmSize(hand: Point[], aspect: number): number {
  return Math.max(distance(hand[5], hand[17], aspect), distance(hand[0], hand[9], aspect));
}

export function pinchRatio(hand: Point[], aspect: number): number {
  return distance(hand[4], hand[8], aspect) / Math.max(0.001, palmSize(hand, aspect));
}

// 必须先见到张开的手，再连续捏合和松开。丢手或切换星星后重新解锁。
export class Pinch {
  private state: 'waiting' | 'open' | 'holding' = 'waiting';
  private since: number | null = null;
  private previous = -Infinity;
  private tip?: { x: number; y: number };

  reset(): void {
    this.tip = undefined;
    this.since = null;
    this.state = 'waiting';
  }

  update(frame: HandFrame, now: number) {
    const { hands, aspect } = frame;
    const hand = hands[0];
    if (hands.length !== 1 || palmSize(hand, aspect) < 0.055) {
      this.reset();
      return null;
    }
    const x = Math.max(0.02, Math.min(0.98, 1 - hand[8].x));
    const y = Math.max(0.02, Math.min(0.98, hand[8].y));
    if (now - this.previous > 450 || (this.tip && Math.hypot(x - this.tip.x, y - this.tip.y) > 0.38)) {
      this.reset();
    }
    this.previous = now;
    if (!this.tip) this.tip = { x, y };
    if (Math.hypot(x - this.tip.x, y - this.tip.y) > 0.005) {
      this.tip.x += (x - this.tip.x) * 0.5;
      this.tip.y += (y - this.tip.y) * 0.5;
    }
    const ratio = pinchRatio(hand, aspect);
    const transition = this.state === 'open' ? ratio < 0.30 : ratio > 0.54;
    let released = false;
    if (!transition) this.since = null;
    else {
      this.since ??= now;
      if (now - this.since >= 85) {
        released = this.state === 'holding';
        this.state = this.state === 'open' ? 'holding' : 'open';
        this.since = null;
      }
    }
    const spread = ratio > 0.75 && [8, 12, 16, 20].every(i =>
      distance(hand[i], hand[0], aspect) > 1.16 * distance(hand[i - 2], hand[0], aspect));
    return { ...this.tip, holding: this.state === 'holding', released, spread, waiting: this.state === 'waiting' };
  }
}

export class HeartPose {
  private since: number | null = null;
  private last = -Infinity;

  reset(): void { this.since = null; }

  update({ hands, aspect }: HandFrame, now: number): boolean {
    if (now - this.last > 450) this.reset();
    this.last = now;
    if (hands.length !== 2) {
      this.reset();
      return false;
    }
    const [a, b] = hands;
    const scale = (palmSize(a, aspect) + palmSize(b, aspect)) / 2;
    // 食指在上，拇指在下，两侧指节向外撑开，避免合掌误触。
    const matches = scale > 0.06 &&
      distance(a[8], b[8], aspect) < 0.55 * scale &&
      distance(a[4], b[4], aspect) < 0.55 * scale &&
      [a, b].every(h => h[4].y - h[8].y > 0.32 * scale) &&
      Math.abs(a[6].x - b[6].x) * aspect > 0.85 * scale &&
      Math.abs(a[0].x - b[0].x) * aspect > 1.15 * scale;
    if (!matches) this.reset();
    else this.since ??= now;
    return this.since !== null && now - this.since >= 550;
  }
}
