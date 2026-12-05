import { Vector2 } from 'three';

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
  onDraw?: (points: Vector2[]) => void
): void {
  let pointer: number | null = null;
  let points: Vector2[] = [];
  let startX = 0, startY = 0;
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
    if (next.distanceToSquared(points[points.length - 1]) < 0.00005) return;
    if (points.length >= 256) points = points.filter((_, index) => index % 2 === 0);
    points.push(next);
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
    dragged = false;
    points = [screenPoint(startX, startY)];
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
  readonly paths: Vector2[][] = [];
  private readonly canvas = document.createElement('canvas');
  private readonly ctx = this.canvas.getContext('2d')!;
  private preview: Vector2[] = [];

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

  draw = (points: Vector2[]): void => {
    this.preview = points;
    this.paint();
  };

  collect(x: number, y: number): void {
    const end = screenPoint(x, y);
    const path = this.preview.slice();
    if (!path.length || !end.equals(path[path.length - 1])) path.push(end);
    this.paths.push(path);
    this.preview = [];
    this.paint();
  }

  undoLast(): void {
    this.canvas.style.filter = '';
    this.paths.pop();
    this.paint();
  }

  private paint(): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const path of [...this.paths, this.preview]) {
      if (!path.length) continue;
      const active = path === this.preview;
      ctx.beginPath();
      for (const p of path) ctx.lineTo((1 + p.x) * innerWidth / 2, (1 - p.y) * innerHeight / 2);
      ctx.strokeStyle = active ? '#ffe8bd' : 'rgba(255,214,154,.52)';
      ctx.lineWidth = active ? 2 : 1.4;
      ctx.lineJoin = 'round';
      ctx.stroke();
      const end = path[path.length - 1];
      const x = (1 + end.x) * innerWidth / 2, y = (1 - end.y) * innerHeight / 2;
      const halo = ctx.createRadialGradient(x, y, 1, x, y, 13);
      halo.addColorStop(0, '#fff5d8');
      halo.addColorStop(.24, 'rgba(255,216,151,.86)');
      halo.addColorStop(1, 'rgba(255,199,114,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(x - 13, y - 13, 26, 26);
    }
  }

  brighten(): void {
    this.canvas.style.filter = 'brightness(1.6) drop-shadow(0 0 4px #ffd99b)';
  }

  gather(): void {
    this.canvas.style.opacity = '0';
  }

  dispose(): void {
    window.removeEventListener('resize', this.resize);
    this.canvas.remove();
  }
}
