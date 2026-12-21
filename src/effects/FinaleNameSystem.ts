import * as THREE from 'three';
import type { FinaleConfig } from '../config/GiftConfig';

const CANVAS_WIDTH = 900;
const CANVAS_HEIGHT = 280;

interface FinaleCallbacks {
  onGathered?: () => void;
  onScattered?: () => void;
}

export class FinaleNameSystem {
  private readonly reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  private readonly geometry = new THREE.BufferGeometry();
  private readonly material: THREE.ShaderMaterial;
  private readonly points: THREE.Points;
  private readonly veilTexture: THREE.CanvasTexture;
  private readonly veil: THREE.Sprite;
  private readonly right = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly forward = new THREE.Vector3();
  private readonly center = new THREE.Vector3();
  private readonly color = new THREE.Color();
  private trails: THREE.Vector2[][] = [];

  private positions = new Float32Array(0);
  private starts = new Float32Array(0);
  private targets = new Float32Array(0);
  private scatterTargets = new Float32Array(0);
  private seeds = new Float32Array(0);
  private neighbors = new Uint32Array(0);
  private colors = new Float32Array(0);
  private config: FinaleConfig | null = null;
  private callbacks: FinaleCallbacks = {};
  private elapsed = 0;
  private state: 'idle' | 'gathering' | 'gathered' | 'scattering' = 'idle';
  private targetMinX = 0;
  private targetMaxX = 0;
  private targetMinY = 0;
  private targetMaxY = 0;
  private swirlDirection = 1;
  private layoutAspect = 1;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera
  ) {
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
        uOpacity: { value: 0 },
        uSettled: { value: 0 },
        uGlint: { value: 0 },
        uScale: { value: 1 },
      },
      vertexShader: `
        attribute float aSeed;
        attribute vec3 aColor;
        uniform float uTime;
        uniform float uPixelRatio;
        uniform float uOpacity;
        uniform float uSettled;
        uniform float uGlint;
        uniform float uScale;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vColor = aColor;
          float twinkle = 0.94 + 0.06 * sin(uTime * (1.5 + aSeed * 1.8) + aSeed * 31.0);
          vAlpha = twinkle * uOpacity;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          // 仅在字形已收拢时放大光点，避免回溯起点过曝。
          float sweep = smoothstep(.83, 1.0, cos(mvPosition.x * 1.7 + mvPosition.y * .48 - uTime * 1.85));
          float light = uGlint * (.55 + .45 * sweep);
          vColor = mix(vColor, vec3(1.0, .76, .37), .46 * light);
          float pointSize = (1.7 + aSeed * .65) * uPixelRatio
            * (mix(1.0, uScale, uSettled) + light * .32);
          gl_PointSize = pointSize * (38.0 / -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float glow = pow(max(0.0, 1.0 - d * 2.0), 1.55);
          float core = exp(-d * d * 34.0);
          gl_FragColor = vec4(vColor, (glow * 0.72 + core * 0.48) * vAlpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.points.visible = false;
    this.points.renderOrder = 20;
    this.veilTexture = this.createVeilTexture();
    this.veil = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.veilTexture,
      color: 0x000000,
      transparent: true,
      opacity: 0,
      depthTest: false,
      depthWrite: false,
      blending: THREE.NormalBlending,
    }));
    this.veil.visible = false;
    this.veil.renderOrder = 19;
    this.scene.add(this.veil);
    this.scene.add(this.points);
  }

  gather(
    name: string,
    config: FinaleConfig,
    trails: readonly THREE.Vector2[][],
    callbacks: FinaleCallbacks = {}
  ): boolean {
    if (this.state !== 'idle' || !trails.length || trails.some(path => !path.length)) return false;
    const samples = this.sampleText(name, config);
    if (samples.length === 0) return false;

    this.config = config;
    this.callbacks = callbacks;
    this.layoutAspect = this.camera.aspect;
    const halfHeight = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * 22;
    this.trails = trails.map(path => path.slice().reverse().map(p =>
      new THREE.Vector2(p.x * halfHeight * this.camera.aspect, p.y * halfHeight)
    ));
    this.swirlDirection = this.trails[this.trails.length - 1][0].x >= 0 ? -1 : 1;
    this.captureCameraBasis();
    this.createParticleData(samples, config.sampleStep);
    this.elapsed = 0;
    this.state = 'gathering';
    this.points.visible = true;
    this.veil.visible = true;
    this.material.uniforms.uOpacity.value = 0;
    this.material.uniforms.uGlint.value = 0;
    this.material.uniforms.uSettled.value = 0;
    return true;
  }

  scatter(onScattered?: () => void): boolean {
    if (this.state !== 'gathered' || !this.config) return false;
    this.callbacks.onScattered = onScattered ?? this.callbacks.onScattered;
    this.captureCameraBasis();
    this.createScatterTargets();
    this.elapsed = 0;
    this.state = 'scattering';
    return true;
  }

  update(deltaTime: number): void {
    if (this.state === 'idle' || !this.config) return;
    if (this.layoutAspect !== this.camera.aspect) this.fitViewport();

    this.elapsed += deltaTime;
    const uniforms = this.material.uniforms;
    if (!this.reducedMotion.matches) uniforms.uTime.value += deltaTime;
    uniforms.uPixelRatio.value = Math.min(devicePixelRatio, 2);
    // 在大屏幕补偿采样点的间隔，小屏幕保留笔画间的空隙。
    uniforms.uScale.value = THREE.MathUtils.clamp(Math.min(innerWidth / 810, innerHeight / 520), .86, 1.85);
    if (this.state === 'gathering') {
      const progress = Math.min(this.elapsed / this.config.gatherDuration, 1);
      this.updateGather(progress);
      uniforms.uSettled.value = THREE.MathUtils.smoothstep(progress, .84, 1);
      // 回溯时大量粒子共用同一条路径，先压低叠加亮度，散开后再恢复。
      uniforms.uOpacity.value = THREE.MathUtils.smoothstep(progress, 0, .18)
        * (.13 + .87 * THREE.MathUtils.smoothstep(progress, .4, .76));
      (this.veil.material as THREE.SpriteMaterial).opacity = this.config.veilOpacity
        * THREE.MathUtils.smoothstep(progress, 0, 0.62);
      if (progress >= 1) {
        this.state = 'gathered';
        this.elapsed = 0;
        this.callbacks.onGathered?.();
      }
    } else if (this.state === 'gathered') {
      const pulse = this.elapsed < 1.8 ? Math.sin(this.elapsed * Math.PI / 1.8) : 0;
      uniforms.uGlint.value = this.reducedMotion.matches ? 0 : .28 + .72 * pulse;
      this.updateGathered();
      (this.veil.material as THREE.SpriteMaterial).opacity = this.config.veilOpacity;
    } else if (this.state === 'scattering') {
      const progress = Math.min(this.elapsed / this.config.scatterDuration, 1);
      uniforms.uSettled.value = 1 - progress;
      uniforms.uGlint.value = 0;
      this.updateScatter(progress);
      this.material.uniforms.uOpacity.value = 1 - THREE.MathUtils.smoothstep(progress, 0.38, 1);
      (this.veil.material as THREE.SpriteMaterial).opacity = this.config.veilOpacity
        * (1 - THREE.MathUtils.smoothstep(progress, 0.12, 1));
      if (progress >= 1) {
        this.points.visible = false;
        this.veil.visible = false;
        this.state = 'idle';
        this.config = null;
        const complete = this.callbacks.onScattered;
        this.callbacks = {};
        complete?.();
      }
    }
  }

  isGathered(): boolean {
    return this.state === 'gathered';
  }

  isActive(): boolean {
    return this.state !== 'idle';
  }

  hitTest(screenX: number, screenY: number): boolean {
    if (this.state !== 'gathered') return false;
    this.captureCameraBasis();
    const corners = [
      this.projectLocalPoint(this.targetMinX, this.targetMinY),
      this.projectLocalPoint(this.targetMaxX, this.targetMinY),
      this.projectLocalPoint(this.targetMinX, this.targetMaxY),
      this.projectLocalPoint(this.targetMaxX, this.targetMaxY),
    ];
    const xs = corners.map(point => point.x);
    const ys = corners.map(point => point.y);
    const padding = Math.max(18, Math.min(window.innerWidth, window.innerHeight) * 0.035);
    return screenX >= Math.min(...xs) - padding
      && screenX <= Math.max(...xs) + padding
      && screenY >= Math.min(...ys) - padding
      && screenY <= Math.max(...ys) + padding;
  }

  private sampleText(name: string, config: FinaleConfig): Array<{ x: number; y: number }> {
    const canvas = document.createElement('canvas');
    canvas.width = CANVAS_WIDTH;
    canvas.height = CANVAS_HEIGHT;
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    context.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    context.fillStyle = '#ffffff';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = '600 154px "Songti SC", "STSong", "Microsoft YaHei", serif';
    context.fillText(name, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 4, CANVAS_WIDTH - 40);

    const pixels = context.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT).data;
    const samples: Array<{ x: number; y: number }> = [];
    for (let y = 0; y < CANVAS_HEIGHT; y += config.sampleStep) {
      for (let x = 0; x < CANVAS_WIDTH; x += config.sampleStep) {
        if (pixels[(y * CANVAS_WIDTH + x) * 4 + 3] > 90) samples.push({ x, y });
      }
    }

    if (samples.length <= config.maxParticles) return samples;
    const selected: Array<{ x: number; y: number }> = [];
    const stride = samples.length / config.maxParticles;
    for (let i = 0; i < config.maxParticles; i++) selected.push(samples[Math.floor(i * stride)]);
    return selected;
  }

  private captureCameraBasis(): void {
    this.camera.getWorldDirection(this.forward);
    this.right.set(1, 0, 0).applyQuaternion(this.camera.quaternion).normalize();
    this.up.set(0, 1, 0).applyQuaternion(this.camera.quaternion).normalize();
    this.center.copy(this.camera.position).addScaledVector(this.forward, 22);
    this.veil.position.copy(this.center).addScaledVector(this.forward, 0.35);
    const viewportHeight = 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * 22;
    const viewportWidth = viewportHeight * this.camera.aspect;
    this.veil.scale.set(
      viewportWidth * 1.22,
      viewportHeight * 0.62,
      1
    );
  }

  private nameScale(width: number, height: number): number {
    const viewportHeight = 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * 22;
    const widthRatio = this.camera.aspect < 0.8 ? 0.76 : 0.62;
    return Math.min(
      viewportHeight * this.camera.aspect * widthRatio / Math.max(.001, width),
      viewportHeight * .28 / Math.max(.001, height)
    );
  }

  // 横竖屏切换时保留当前动画进度。轨迹随屏幕伸缩，名字保持原字形比例。
  private fitViewport(): void {
    const widthRatio = this.camera.aspect / this.layoutAspect;
    this.layoutAspect = this.camera.aspect;
    const scale = this.nameScale(this.targetMaxX - this.targetMinX, this.targetMaxY - this.targetMinY);
    for (const path of this.trails) {
      for (const point of path) point.x *= widthRatio;
    }
    for (let i = 0; i < this.targets.length; i += 3) {
      this.starts[i] *= widthRatio;
      this.targets[i] *= scale;
      this.targets[i + 1] *= scale;
    }
    this.targetMinX *= scale;
    this.targetMaxX *= scale;
    this.targetMinY *= scale;
    this.targetMaxY *= scale;
  }

  private createParticleData(samples: Array<{ x: number; y: number }>, step: number): void {
    const count = samples.length;
    this.positions = new Float32Array(count * 3);
    this.starts = new Float32Array(count * 3);
    this.targets = new Float32Array(count * 3);
    this.scatterTargets = new Float32Array(count * 3);
    this.seeds = new Float32Array(count);
    this.colors = new Float32Array(count * 3);
    this.neighbors = new Uint32Array(count);
    const sampleIndex = new Map(samples.map(({ x, y }, i) => [y * CANVAS_WIDTH + x, i]));

    const sampleMinX = Math.min(...samples.map(sample => sample.x));
    const sampleMaxX = Math.max(...samples.map(sample => sample.x));
    const sampleMinY = Math.min(...samples.map(sample => sample.y));
    const sampleMaxY = Math.max(...samples.map(sample => sample.y));
    const scale = this.nameScale(sampleMaxX - sampleMinX, sampleMaxY - sampleMinY);
    this.targetMinX = Number.POSITIVE_INFINITY;
    this.targetMaxX = Number.NEGATIVE_INFINITY;
    this.targetMinY = Number.POSITIVE_INFINITY;
    this.targetMaxY = Number.NEGATIVE_INFINITY;

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const sample = samples[i];
      // 沿字形内部相邻采样点移动，避免光点横跨两笔之间的留白。
      const key = sample.y * CANVAS_WIDTH + sample.x;
      this.neighbors[i] = sampleIndex.get(key + step) ?? sampleIndex.get(key + step * CANVAS_WIDTH) ?? i;
      // 亚像素错位打散规则点阵，偏移始终小于一个采样间隔。
      const jitter = step * .44;
      const tx = (sample.x - CANVAS_WIDTH / 2 + (Math.random() - .5) * jitter) * scale;
      const ty = (CANVAS_HEIGHT / 2 - sample.y + (Math.random() - .5) * jitter) * scale;
      this.targets[i3] = tx;
      this.targets[i3 + 1] = ty;
      this.targets[i3 + 2] = 0;
      this.targetMinX = Math.min(this.targetMinX, tx);
      this.targetMaxX = Math.max(this.targetMaxX, tx);
      this.targetMinY = Math.min(this.targetMinY, ty);
      this.targetMaxY = Math.max(this.targetMaxY, ty);

      const seed = Math.random();
      const path = this.trails[i % this.trails.length];
      const origin = path[path.length - 1];
      const sx = origin.x;
      const sy = origin.y;
      this.starts[i3] = sx;
      this.starts[i3 + 1] = sy;
      this.starts[i3 + 2] = 0;
      this.writeWorldPosition(this.positions, i3, path[0].x, path[0].y, 0);
      this.seeds[i] = seed;
      this.color.set(Math.random() > 0.28 ? 0xffe0a7 : 0xb9d4ff).offsetHSL(0, 0, (Math.random() - 0.5) * 0.12);
      this.colors[i3] = this.color.r;
      this.colors[i3 + 1] = this.color.g;
      this.colors[i3 + 2] = this.color.b;
    }

    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('aSeed', new THREE.BufferAttribute(this.seeds, 1));
    this.geometry.setAttribute('aColor', new THREE.BufferAttribute(this.colors, 3));
    this.geometry.setDrawRange(0, count);
    this.geometry.computeBoundingSphere();
  }

  private createScatterTargets(): void {
    const count = this.seeds.length;
    const distance = 22;
    const viewportHeight = 2 * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * distance;
    const viewportWidth = viewportHeight * this.camera.aspect;
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const seed = this.seeds[i];
      const targetAngle = Math.atan2(this.targets[i3 + 1], this.targets[i3] || 0.001);
      const angle = targetAngle + this.swirlDirection * (0.92 + seed * 1.42);
      const radiusX = viewportWidth * (0.48 + seed * 0.42);
      const radiusY = viewportHeight * (0.4 + seed * 0.38);
      this.scatterTargets[i3] = Math.cos(angle) * radiusX;
      this.scatterTargets[i3 + 1] = Math.sin(angle) * radiusY;
      this.scatterTargets[i3 + 2] = (seed - 0.5) * 12;
    }
  }

  private updateGather(progress: number): void {
    this.captureCameraBasis();
    const count = this.seeds.length;
    const targetWidth = Math.max(0.001, this.targetMaxX - this.targetMinX);
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const horizontalOrder = (this.targets[i3] - this.targetMinX) / targetWidth;
      const delay = horizontalOrder * 0.31 + this.seeds[i] * 0.07;
      const local = THREE.MathUtils.clamp((progress - delay) / (1 - delay), 0, 1);
      const path = this.trails[i % this.trails.length];
      const traceDuration = path.length > 1 ? 0.30 : 0;
      if (local < traceDuration) {
        const position = local / traceDuration * (path.length - 1);
        const index = Math.min(path.length - 2, Math.floor(position));
        const a = path[index], b = path[index + 1];
        const angle = this.seeds[i] * 94;
        const spread = Math.sin(local / traceDuration * Math.PI) * .14 * this.seeds[i];
        this.writeWorldPosition(this.positions, i3,
          THREE.MathUtils.lerp(a.x, b.x, position - index) + Math.cos(angle) * spread,
          THREE.MathUtils.lerp(a.y, b.y, position - index) + Math.sin(angle) * spread, 0);
        continue;
      }
      const flight = (local - traceDuration) / (1 - traceDuration);
      const eased = 1 - Math.pow(1 - flight, 3);
      const dx = this.targets[i3] - this.starts[i3];
      const dy = this.targets[i3 + 1] - this.starts[i3 + 1];
      const length = Math.max(0.001, Math.hypot(dx, dy));
      const curve = Math.sin(flight * Math.PI)
        * this.swirlDirection
        * Math.min(3.4, 0.52 + length * (0.12 + this.seeds[i] * 0.05));
      const x = THREE.MathUtils.lerp(this.starts[i3], this.targets[i3], eased)
        - (dy / length) * curve;
      const y = THREE.MathUtils.lerp(this.starts[i3 + 1], this.targets[i3 + 1], eased)
        + (dx / length) * curve;
      const z = THREE.MathUtils.lerp(this.starts[i3 + 2], this.targets[i3 + 2], eased);
      this.writeWorldPosition(this.positions, i3, x, y, z);
    }
    this.markPositionsDirty();
  }

  private updateGathered(): void {
    this.captureCameraBasis();
    const count = this.seeds.length;
    const drift = this.material.uniforms.uTime.value as number;
    const motion = this.reducedMotion.matches ? 0 : Math.min(1, this.elapsed);
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const seed = this.seeds[i];
      const breath = Math.sin(drift * .75 + seed * 18) * .014;
      // 少量光尘缓慢从笔画逸出，主体留在原位。
      const phase = (this.elapsed * .24 + seed * 73) % 1;
      const dust = seed < .028 ? Math.sin(Math.PI * phase) * motion : 0;
      const flow = seed > .85 ? (.5 - .5 * Math.cos(drift * 1.6 + seed * 72)) * motion : 0;
      const next = this.neighbors[i] * 3;
      this.writeWorldPosition(
        this.positions, i3,
        THREE.MathUtils.lerp(this.targets[i3], this.targets[next], flow) + Math.sin(phase * 5 + seed * 140) * dust * .33,
        THREE.MathUtils.lerp(this.targets[i3 + 1], this.targets[next + 1], flow) + breath + dust * .66,
        this.targets[i3 + 2]
      );
    }
    this.markPositionsDirty();
  }

  private updateScatter(progress: number): void {
    this.captureCameraBasis();
    const count = this.seeds.length;
    const eased = progress * progress * (3 - 2 * progress);
    const inverse = 1 - eased;
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const startX = this.targets[i3];
      const startY = this.targets[i3 + 1];
      const endX = this.scatterTargets[i3];
      const endY = this.scatterTargets[i3 + 1];
      const dx = endX - startX;
      const dy = endY - startY;
      const length = Math.max(0.001, Math.hypot(dx, dy));
      const bend = length * (0.28 + this.seeds[i] * 0.14) * this.swirlDirection;
      const controlX = (startX + endX) * 0.5 - (dy / length) * bend;
      const controlY = (startY + endY) * 0.5 + (dx / length) * bend;
      const x = inverse * inverse * startX + 2 * inverse * eased * controlX + eased * eased * endX;
      const y = inverse * inverse * startY + 2 * inverse * eased * controlY + eased * eased * endY;
      this.writeWorldPosition(
        this.positions,
        i3,
        x,
        y,
        THREE.MathUtils.lerp(this.targets[i3 + 2], this.scatterTargets[i3 + 2], eased)
      );
    }
    this.markPositionsDirty();
  }

  private writeWorldPosition(target: Float32Array, offset: number, x: number, y: number, z: number): void {
    target[offset] = this.center.x + this.right.x * x + this.up.x * y + this.forward.x * z;
    target[offset + 1] = this.center.y + this.right.y * x + this.up.y * y + this.forward.y * z;
    target[offset + 2] = this.center.z + this.right.z * x + this.up.z * y + this.forward.z * z;
  }

  private projectLocalPoint(x: number, y: number): { x: number; y: number } {
    const point = new THREE.Vector3(
      this.center.x + this.right.x * x + this.up.x * y,
      this.center.y + this.right.y * x + this.up.y * y,
      this.center.z + this.right.z * x + this.up.z * y
    ).project(this.camera);
    return {
      x: (point.x * 0.5 + 0.5) * window.innerWidth,
      y: (-point.y * 0.5 + 0.5) * window.innerHeight,
    };
  }

  private markPositionsDirty(): void {
    (this.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
  }

  private createVeilTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const context = canvas.getContext('2d')!;
    context.scale(2, 1);
    const gradient = context.createRadialGradient(128, 128, 0, 128, 128, 128);
    gradient.addColorStop(0, 'rgba(0, 0, 0, 1)');
    gradient.addColorStop(0.58, 'rgba(0, 0, 0, 0.99)');
    gradient.addColorStop(0.78, 'rgba(0, 0, 0, 0.70)');
    gradient.addColorStop(1, 'rgba(0, 0, 0, 0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, canvas.width, canvas.height);
    return new THREE.CanvasTexture(canvas);
  }

  dispose(): void {
    this.scene.remove(this.veil);
    this.scene.remove(this.points);
    this.veilTexture.dispose();
    (this.veil.material as THREE.SpriteMaterial).dispose();
    this.geometry.dispose();
    this.material.dispose();
  }
}
