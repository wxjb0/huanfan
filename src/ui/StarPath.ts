import { CatmullRomCurve3, MathUtils, Vector2, Vector3 } from 'three';

export interface StarTrailPoint {
  position: Vector2;
  speed: number;
}

// 高频设备只压缩较早的点，保留起点、最近的转弯和指尖。
export function appendPoint(path: StarTrailPoint[], point: StarTrailPoint): void {
  if (path.length >= 256) {
    // 优先合并短而平直的段，避免反复隔点抽样把早期画的圈压成直线。
    let remove = 1, min = Infinity;
    for (let i = 1; i < path.length - 64; i++) {
      const a = path[i - 1].position, b = path[i].position, c = path[i + 1].position;
      const area = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
      const cost = area + .12 * (a.distanceToSquared(b) + b.distanceToSquared(c));
      if (cost < min) { min = cost; remove = i; }
    }
    path.splice(remove, 1);
  }
  path.push(point);
}

// 在像素空间拟合向心 Catmull-Rom 曲线，再按弧长均匀采样，终章和预览共用。
export function smoothPath(path: StarTrailPoint[], width: number, height: number): Vector2[] {
  if (path.length < 2) return path.map(p => p.position.clone());
  const points = path.map(({ position }) => new Vector3(position.x * width / 2, position.y * height / 2, 0));
  const knots = points.map((p, i) => {
    if (i === 0 || i === points.length - 1) return p;
    const offset = points[i - 1].clone().lerp(points[i + 1], 0.5).sub(p);
    return p.clone().add(offset.multiplyScalar(0.38).clampLength(0, 14));
  });
  const curve = new CatmullRomCurve3(knots, false, 'centripetal');
  curve.arcLengthDivisions = 6 * knots.length;
  const length = curve.getLength();
  if (length < 0.01) return [path[0].position.clone()];
  const steps = MathUtils.clamp(Math.ceil(length / 4), 2, 640);
  const result = curve.getSpacedPoints(steps).map(p => new Vector2(
    MathUtils.clamp(p.x * 2 / width, -1, 1), MathUtils.clamp(p.y * 2 / height, -1, 1)
  ));
  result[0].copy(path[0].position);
  result[steps].copy(path[path.length - 1].position);
  return result;
}

// 离指尖越远消散得越早，祝福出现前整条光丝消失。
export function tailOpacity(distance: number, length: number, elapsed: number): number {
  const ratio = Math.min(1, distance / length);
  return (1 - ratio) ** 1.4 * (1 - MathUtils.smoothstep(elapsed + ratio * 620, 160, 1200));
}
