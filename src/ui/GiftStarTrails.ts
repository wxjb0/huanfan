import { MathUtils, Vector2 } from 'three';
import { starMoments } from '../config/StarMoments';

interface StarTrailPoint {
  position: Vector2;
  speed: number;
}

function screenPoint(x: number, y: number): Vector2 {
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
  const move = (event: PointerEvent) => {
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
    if (points.length >= 256) points = points.filter((_, index) => index % 2 === 0);
    points.push({ position: next, speed: MathUtils.lerp(previous.speed, speed, 0.7) });
    onDraw(points);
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
  private readonly trails: StarTrailPoint[][] = [];
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  private preview: StarTrailPoint[] = [];
  private lastDrawAt = 0;
  private frame = 0;

  get paths(): Vector2[][] {
    return this.trails.map(trail => trail.map(point => point.position));
  }

  constructor() {
    this.canvas.className = 'gift-star-trails';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:8400;transition:opacity 1s ease';
    document.body.append(this.canvas);
    this.resize();
    window.addEventListener('resize', this.resize);
  }

  private resize = (): void => {
    const ratio = Math.min(devicePixelRatio, 2);
    this.canvas.width = Math.round(innerWidth * ratio);
    this.canvas.height = Math.round(innerHeight * ratio);
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.paint();
  };

  draw = (points: StarTrailPoint[]): void => {
    this.preview = points;
    this.lastDrawAt = performance.now();
    this.paint();
    if (!points.length || this.reducedMotion.matches) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    } else if (!this.frame) {
      this.frame = requestAnimationFrame(this.animateTip);
    }
  };

  private animateTip = (now: number): void => {
    this.frame = 0;
    if (!this.preview.length || this.reducedMotion.matches) return;
    const elapsed = now - this.lastDrawAt;
    const convergence = MathUtils.smoothstep(elapsed, 100, 460);
    if (convergence > 0) this.paint(convergence);
    if (convergence < 1) this.frame = requestAnimationFrame(this.animateTip);
  };

  collect(x: number, y: number): void {
    const end = screenPoint(x, y);
    const path = this.preview.slice();
    const last = path[path.length - 1];
    if (!last || !end.equals(last.position)) path.push({ position: end, speed: last?.speed ?? 0 });
    this.trails.push(path);
    this.draw([]);
  }

  undoLast(): void {
    this.canvas.style.filter = '';
    this.trails.pop();
    this.paint();
  }

  private paint(convergence = 0): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const [index, path] of [...this.trails, this.preview].entries()) {
      if (!path.length) continue;
      const { trail } = starMoments[index % starMoments.length];
      const active = path === this.preview;
      const pixels = path.map(({ position, speed }) => ({
        position: new Vector2((1 + position.x) * innerWidth / 2, (1 - position.y) * innerHeight / 2),
        speed,
      }));
      this.paintTail(pixels, active, trail);
      const { x, y } = pixels[pixels.length - 1].position;
      if (active && !this.reducedMotion.matches) this.paintTip(x, y, convergence, trail);
      const halo = ctx.createRadialGradient(x, y, 1, x, y, 13);
      halo.addColorStop(0, '#fff5d8');
      halo.addColorStop(.24, trail + 'dc');
      halo.addColorStop(1, trail + '00');
      ctx.fillStyle = halo;
      ctx.fillRect(x - 13, y - 13, 26, 26);
    }
  }

  private paintTail(path: StarTrailPoint[], active: boolean, trail: string): void {
    const ctx = this.ctx;
    let length = 0;
    for (let i = 1; i < path.length; i++) length += path[i].position.distanceTo(path[i - 1].position);
    const spacing = Math.max(7, length / 200);
    let nextDust = spacing / 2;
    let dustIndex = 0;
    ctx.strokeStyle = trail + (active ? 'bf' : '80');
    ctx.fillStyle = trail + (active ? '86' : '55');
    ctx.lineCap = 'round';
    for (let i = 1; i < path.length; i++) {
      const start = path[i - 1].position;
      const { position: end, speed } = path[i];
      const distance = start.distanceTo(end);
      if (distance === 0) continue;
      ctx.beginPath();
      ctx.moveTo(start.x, start.y);
      ctx.lineTo(end.x, end.y);
      ctx.lineWidth = MathUtils.lerp(2.8, 1, speed);
      ctx.stroke();

      // 沿弧长布点，避免事件发送得越密集，星尘就越多。
      while (nextDust <= distance) {
        const phase = (++dustIndex) * 2.4;
        const spread = Math.sin(phase) * MathUtils.lerp(10, 3, speed);
        const t = nextDust / distance;
        const x = MathUtils.lerp(start.x, end.x, t) - (end.y - start.y) / distance * spread;
        const y = MathUtils.lerp(start.y, end.y, t) + (end.x - start.x) / distance * spread;
        ctx.beginPath();
        ctx.ellipse(x, y, MathUtils.lerp(1.25, 2.3, speed), MathUtils.lerp(1.25, 0.55, speed),
          Math.atan2(end.y - start.y, end.x - start.x), 0, Math.PI * 2);
        ctx.fill();
        nextDust += spacing * (1 + speed * 0.65);
      }
      nextDust -= distance;
    }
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
    this.canvas.style.filter = 'brightness(1.6) drop-shadow(0 0 4px #ffd99b)';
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
