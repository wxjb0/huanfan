import { MathUtils, Vector2 } from 'three';
import { starMoments } from '../config/StarMoments';
import { appendPoint, smoothPath, tailOpacity, type StarTrailPoint } from './StarPath';
export type { StarTrailPoint } from './StarPath';

export function screenPoint(x: number, y: number): Vector2 {
  return new Vector2(
    Math.max(-1, Math.min(1, x / innerWidth * 2 - 1)),
    Math.max(-1, Math.min(1, 1 - y / innerHeight * 2))
  );
}

// 记录一次从按下到松开的完整手势，多指、失焦和系统取消均不算接星。
export function bindStarGesture(
  target: HTMLElement,
  signal: AbortSignal,
  onRelease: (x: number, y: number) => void,
  onDraw?: (points: StarTrailPoint[]) => void
): void {
  let pointer: number | null = null;
  let points: StarTrailPoint[] = [];
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastY = 0;
  let lastAt = 0;
  let dragged = false;
  const cancel = () => {
    if (pointer === null) return;
    pointer = null;
    points = [];
    onDraw?.(points);
  };
  const sample = (event: PointerEvent) => {
    if (event.pointerId !== pointer) return;
    dragged ||= Math.hypot(event.clientX - startX, event.clientY - startY) >= 7;
    if (!dragged || !onDraw) return;
    const next = screenPoint(event.clientX, event.clientY);
    const previous = points[points.length - 1];
    const distance = Math.hypot(event.clientX - lastX, event.clientY - lastY);
    if (distance < 2.5 || next.equals(previous.position)) return;

    // 用屏幕像素和事件时间估算速度，让不同帧率下的手感接近。
    const interval = MathUtils.clamp(event.timeStamp - lastAt, 8, 64);
    const speed = MathUtils.clamp((distance / interval - 0.15) / 1.2, 0, 1);
    lastX = event.clientX;
    lastY = event.clientY;
    lastAt = event.timeStamp;
    appendPoint(points, { position: next, speed: MathUtils.lerp(previous.speed, speed, 0.7) });
  };
  const move = (event: PointerEvent) => {
    if (event.pointerId !== pointer) return;
    const previous = points[points.length - 1];
    for (const sampleEvent of event.getCoalescedEvents?.() ?? []) sample(sampleEvent);
    sample(event);
    if (previous !== points[points.length - 1]) onDraw?.(points);
  };
  window.addEventListener('pointerdown', event => {
    if (pointer !== null && event.pointerId !== pointer) cancel();
  }, { capture: true, signal });
  target.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    pointer = event.pointerId;
    startX = event.clientX;
    startY = event.clientY;
    lastX = startX;
    lastY = startY;
    lastAt = event.timeStamp;
    dragged = false;
    points = [{ position: screenPoint(startX, startY), speed: 0 }];
    target.setPointerCapture(pointer);
    onDraw?.(points);
  }, { signal });
  target.addEventListener('pointermove', move, { signal });
  target.addEventListener('pointerup', event => {
    if (event.pointerId !== pointer) return;
    move(event);
    pointer = null;
    if (!dragged || onDraw) onRelease(event.clientX, event.clientY);
    points = [];
    onDraw?.(points);
  }, { signal });
  target.addEventListener('lostpointercapture', cancel, { signal });
  window.addEventListener('blur', cancel, { signal });
  target.addEventListener('pointercancel', cancel, { signal });
  signal.addEventListener('abort', cancel, { once: true });
}

export class GiftStarTrails {
  private readonly canvas = document.createElement('canvas');
  private readonly ctx = this.canvas.getContext('2d')!;
  private readonly trails: Vector2[][] = [];
  private tail: Vector2[] = [];
  private dirty = false;
  private releasedAt = 0;
  private speed = 0;
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  private preview: StarTrailPoint[] = [];
  private lastDrawAt = 0;
  private frame = 0;

  get paths(): Vector2[][] {
    return this.trails.slice();
  }

  constructor() {
    this.canvas.className = 'gift-star-trails';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:8400;transition:opacity 1s ease,filter .8s ease';
    document.body.append(this.canvas);
    this.resize();
    window.addEventListener('resize', this.resize);
  }

  private resize = (): void => {
    const ratio = Math.min(devicePixelRatio, 2);
    this.canvas.width = Math.round(innerWidth * ratio);
    this.canvas.height = Math.round(innerHeight * ratio);
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.schedule();
  };

  private schedule(): void {
    if (!this.frame) this.frame = requestAnimationFrame(this.paint);
  }

  draw = (points: StarTrailPoint[]): void => {
    if (!points.length && !this.preview.length) return;
    this.preview = points;
    this.dirty = true;
    this.lastDrawAt = performance.now();
    this.schedule();
  };

  collect(x: number, y: number): void {
    const end = screenPoint(x, y);
    const path = this.preview.slice();
    const last = path[path.length - 1];
    if (!last || !end.equals(last.position)) appendPoint(path, { position: end, speed: last?.speed ?? 0 });
    this.speed = last?.speed ?? 0;
    this.tail = smoothPath(path, innerWidth, innerHeight);
    this.trails.push(this.tail);
    this.preview = [];
    this.dirty = false;
    this.releasedAt = performance.now();
    this.schedule();
  }

  undoLast(): void {
    this.canvas.style.filter = '';
    this.trails.pop();
    this.tail = [];
    this.schedule();
  }

  private paint = (now: number): void => {
    this.frame = 0;
    if (this.dirty) {
      this.tail = smoothPath(this.preview, innerWidth, innerHeight);
      this.speed = this.preview[this.preview.length - 1]?.speed ?? 0;
      this.dirty = false;
    }
    const active = this.preview.length > 0;
    const elapsed = active ? 0 : Math.max(0, now - this.releasedAt);
    const reduced = this.reducedMotion.matches;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    const paths = active ? [...this.trails, this.tail] : this.trails;
    const still = MathUtils.smoothstep(now - this.lastDrawAt, 90, 450);
    for (const [index, path] of paths.entries()) {
      const { trail } = starMoments[index % starMoments.length];
      const current = path === this.tail;
      if (current && (active || (!reduced && elapsed < 1200))) {
        this.paintTail(path, trail, elapsed, reduced ? 0 : now);
      }
      const tip = path[path.length - 1];
      const x = (1 + tip.x) * innerWidth / 2, y = (1 - tip.y) * innerHeight / 2;
      if (current && active && !reduced) this.paintTip(x, y, still, trail);
      const radius = current && active ? 16 : 11;
      const halo = ctx.createRadialGradient(x, y, 1, x, y, radius);
      halo.addColorStop(0, '#fff8e7');
      halo.addColorStop(.24, trail + 'dc');
      halo.addColorStop(1, trail + '00');
      ctx.fillStyle = halo;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }
    if (!reduced && (active ? still < 1 : this.tail.length > 1 && elapsed < 1200)) this.schedule();
  };

  private paintTail(path: Vector2[], trail: string, elapsed: number, now: number): void {
    const ctx = this.ctx;
    const length = Math.min(480, Math.max(220, innerWidth * .42));
    const width = MathUtils.lerp(2.1, 1.05, this.speed);
    const drift = elapsed / 1200;
    ctx.lineCap = 'round';
    ctx.strokeStyle = trail;
    ctx.fillStyle = trail;
    let distance = 0;
    // 只画末端一小段，长时间绕圈也不反复描亮同一区域。
    for (let i = path.length - 1; i > 0 && distance < length; i--) {
      const a = path[i], b = path[i - 1];
      const x = (1 + a.x) * innerWidth / 2, y = (1 - a.y) * innerHeight / 2;
      const dx = (b.x - a.x) * innerWidth / 2, dy = (a.y - b.y) * innerHeight / 2;
      const step = Math.hypot(dx, dy);
      if (step < .01) continue;
      const alpha = tailOpacity(distance, length, elapsed);
      if (!alpha) break;
      ctx.lineWidth = width * (.5 + alpha * .5);
      ctx.globalAlpha = .66 * alpha * (1 - drift);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dx, y + dy);
      ctx.stroke();

      const phase = i * 2.39996;
      const spread = (3 + 4 * Math.sin(phase * .37) + 12 * drift) * Math.sin(phase + now * .001);
      const offset = spread * width / step;
      ctx.globalAlpha = alpha * (.68 + .3 * Math.sin(phase + now * .003));
      ctx.beginPath();
      ctx.arc(x - dy * offset, y + dx * offset - drift * 12, .65 + .65 * Math.cos(phase * .5) ** 2, 0, Math.PI * 2);
      ctx.fill();
      distance += step;
    }
    ctx.globalAlpha = 1;
  }

  private paintTip(x: number, y: number, convergence: number, trail: string): void {
    const ctx = this.ctx;
    ctx.fillStyle = trail + '90';
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const angle = i * 2.4;
      const distance = MathUtils.lerp(13 + i % 3 * 3, 3 + i % 3, convergence);
      const px = x + Math.cos(angle) * distance;
      const py = y + Math.sin(angle) * distance;
      ctx.moveTo(px + 0.9, py);
      ctx.arc(px, py, 0.9, 0, Math.PI * 2);
    }
    ctx.fill();
  }

  brighten(): void {
    this.canvas.style.filter = 'brightness(1.25) drop-shadow(0 0 4px #ffd99b)';
  }

  gather(): void {
    this.canvas.style.opacity = '0';
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    window.removeEventListener('resize', this.resize);
    this.canvas.remove();
  }
}
