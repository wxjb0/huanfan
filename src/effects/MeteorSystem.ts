import * as THREE from 'three';
import type { MeteorVisualConfig } from '../config/GiftConfig';

const TRAIL_PARTICLE_COUNT = 180;
const SPARK_COUNT = 32;
const TRAIL_LINGER = 1.35;

export interface MeteorPlayOptions {
  interactive?: boolean;
  pointerX?: number;
  pointerY?: number;
  onComplete?: () => void;
}

export class MeteorSystem {
  private readonly root = new THREE.Group();
  private readonly occluder: THREE.Mesh;
  private readonly head: THREE.Sprite;
  private readonly halo: THREE.Sprite;
  private readonly trail: THREE.Points;
  private readonly sparks: THREE.Points;
  private readonly glowTexture: THREE.CanvasTexture;

  private readonly trailPositions = new Float32Array(TRAIL_PARTICLE_COUNT * 3);
  private readonly trailVelocities = new Float32Array(TRAIL_PARTICLE_COUNT * 3);
  private readonly trailAges = new Float32Array(TRAIL_PARTICLE_COUNT);
  private readonly trailLifetimes = new Float32Array(TRAIL_PARTICLE_COUNT);
  private readonly trailAlphas = new Float32Array(TRAIL_PARTICLE_COUNT);
  private readonly trailBaseAlphas = new Float32Array(TRAIL_PARTICLE_COUNT);
  private readonly trailSizes = new Float32Array(TRAIL_PARTICLE_COUNT);
  private readonly trailSeeds = new Float32Array(TRAIL_PARTICLE_COUNT);
  private readonly trailWarmth = new Float32Array(TRAIL_PARTICLE_COUNT);

  private readonly sparkPositions = new Float32Array(SPARK_COUNT * 3);
  private readonly sparkVelocities = new Float32Array(SPARK_COUNT * 3);
  private readonly sparkAges = new Float32Array(SPARK_COUNT);
  private readonly sparkLifetimes = new Float32Array(SPARK_COUNT);
  private readonly sparkAlphas = new Float32Array(SPARK_COUNT);
  private readonly sparkSizes = new Float32Array(SPARK_COUNT);
  private readonly sparkSeeds = new Float32Array(SPARK_COUNT);

  private readonly right = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  private readonly forward = new THREE.Vector3();
  private readonly currentPosition = new THREE.Vector3();
  private readonly previousPosition = new THREE.Vector3();
  private readonly motionDirection = new THREE.Vector3();
  private readonly spread = new THREE.Vector3();

  private config: MeteorVisualConfig | null = null;
  private onComplete: (() => void) | null = null;
  private interactive = false;
  private pathOriginX = 0;
  private pathOriginY = 0;
  private pathDirection = 1;
  private elapsed = 0;
  private trailCursor = 0;
  private sparkCursor = 0;
  private trailSpawnAccumulator = 0;
  private sparkSpawnAccumulator = 0;
  private active = false;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera
  ) {
    this.glowTexture = this.createGlowTexture();
    this.trail = this.createTrail();
    this.sparks = this.createSparks();

    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.glowTexture,
      color: 0x83b7ff,
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
    }));
    this.halo.scale.setScalar(1.25);

    this.head = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.glowTexture,
      color: 0xffefd1,
      transparent: true,
      opacity: 0.54,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
    }));
    this.head.scale.setScalar(0.34);

    this.occluder = new THREE.Mesh(
      new THREE.SphereGeometry(6.55, 48, 32),
      new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, transparent: true })
    );

    // 先画银河，再写遮挡深度。只挡住星球背面的流星，避免短暂遮黑星核。
    this.root.renderOrder = 1;
    this.occluder.renderOrder = -1;
    this.root.add(this.occluder, this.trail, this.sparks, this.halo, this.head);
    this.root.visible = false;
    this.scene.add(this.root);
  }

  play(config: MeteorVisualConfig, options: MeteorPlayOptions = {}): boolean {
    if (this.active) return false;

    this.config = config;
    this.onComplete = options.onComplete ?? null;
    this.interactive = options.interactive ?? false;
    this.pathOriginX = THREE.MathUtils.clamp(options.pointerX ?? 0, -0.7, 0.7) * 8;
    this.pathOriginY = THREE.MathUtils.clamp(options.pointerY ?? 0, -0.58, 0.58) * 5;
    this.pathDirection = (options.pointerX ?? 0) > 0 ? -1 : 1;
    this.elapsed = 0;
    this.trailCursor = 0;
    this.sparkCursor = 0;
    this.trailSpawnAccumulator = 0;
    this.sparkSpawnAccumulator = 0;
    this.active = true;
    this.resetParticles();

    this.camera.getWorldDirection(this.forward);
    this.right.set(1, 0, 0).applyQuaternion(this.camera.quaternion).normalize();
    this.up.set(0, 1, 0).applyQuaternion(this.camera.quaternion).normalize();
    this.setPosition(0, this.currentPosition);
    this.previousPosition.copy(this.currentPosition);
    this.head.position.copy(this.currentPosition);
    this.halo.position.copy(this.currentPosition);
    this.root.visible = true;
    return true;
  }

  update(deltaTime: number): void {
    if (!this.active || !this.config) return;

    this.elapsed += deltaTime;
    const progress = Math.min(this.elapsed / this.config.duration, 1);
    this.setPosition(progress, this.currentPosition);
    this.updateMotionDirection();

    const headFade = 1 - THREE.MathUtils.smoothstep(progress, 0.8, 1);
    this.head.position.copy(this.currentPosition);
    this.halo.position.copy(this.currentPosition);
    const headOpacity = this.interactive ? 0.44 : 0.54;
    const haloOpacity = this.interactive ? 0.09 : 0.12;
    const headScale = this.interactive ? 0.27 : 0.34;
    const haloScale = this.interactive ? 0.92 : 1.25;
    (this.head.material as THREE.SpriteMaterial).opacity = headOpacity * headFade;
    (this.halo.material as THREE.SpriteMaterial).opacity = haloOpacity * headFade;
    const pulse = 1 + Math.sin(this.elapsed * 21) * 0.035;
    this.head.scale.setScalar(headScale * pulse);
    this.halo.scale.setScalar(haloScale * pulse);

    this.updateTrail(deltaTime, progress);
    this.updateSparks(deltaTime, progress);
    this.previousPosition.copy(this.currentPosition);

    if (this.elapsed >= this.config.duration + TRAIL_LINGER) {
      this.active = false;
      this.root.visible = false;
      const complete = this.onComplete;
      this.onComplete = null;
      complete?.();
    }
  }

  private setPosition(progress: number, target: THREE.Vector3): void {
    const startX = this.interactive
      ? this.pathOriginX - this.pathDirection * 17
      : -21;
    const endX = this.interactive
      ? this.pathOriginX + this.pathDirection * 17
      : 20;
    const startY = this.interactive ? this.pathOriginY + 8 : 12;
    const endY = this.interactive ? this.pathOriginY - 5 : -2;
    const arc = this.interactive ? 0.72 : 1.2;
    const x = THREE.MathUtils.lerp(startX, endX, progress);
    const y = THREE.MathUtils.lerp(startY, endY, progress) + Math.sin(progress * Math.PI) * arc;
    const startDepth = this.interactive ? 3.4 : 4.8;
    const endDepth = this.interactive ? -1.4 : -2.2;
    const depth = THREE.MathUtils.lerp(
      startDepth,
      endDepth,
      THREE.MathUtils.smoothstep(progress, 0.38, 0.7)
    );
    target.copy(this.right).multiplyScalar(x)
      .addScaledVector(this.up, y)
      .addScaledVector(this.forward, depth);
  }

  private updateMotionDirection(): void {
    this.motionDirection.copy(this.currentPosition).sub(this.previousPosition);
    if (this.motionDirection.lengthSq() < 0.0001) this.motionDirection.copy(this.right);
    this.motionDirection.normalize();
  }

  private createTrail(): THREE.Points {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.trailPositions, 3));
    geometry.setAttribute('aAlpha', new THREE.BufferAttribute(this.trailAlphas, 1));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(this.trailSizes, 1));
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(this.trailSeeds, 1));
    geometry.setAttribute('aWarmth', new THREE.BufferAttribute(this.trailWarmth, 1));

    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      },
      vertexShader: `
        attribute float aAlpha;
        attribute float aSize;
        attribute float aSeed;
        attribute float aWarmth;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vAlpha;
        varying float vWarmth;
        varying float vSparkle;
        void main() {
          vAlpha = aAlpha;
          vWarmth = aWarmth;
          vSparkle = 0.88 + 0.12 * sin(uTime * (5.0 + aSeed * 4.0) + aSeed * 23.0);
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uPixelRatio * (145.0 / -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying float vAlpha;
        varying float vWarmth;
        varying float vSparkle;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float glow = pow(max(0.0, 1.0 - d * 2.0), 1.8);
          float core = exp(-d * d * 30.0);
          vec3 cool = vec3(0.56, 0.73, 1.0);
          vec3 warm = vec3(1.0, 0.78, 0.45);
          vec3 color = mix(cool, warm, vWarmth) * (0.82 + core * 0.38);
          gl_FragColor = vec4(color, (glow * 0.72 + core * 0.28) * vAlpha * vSparkle);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
    });

    const trail = new THREE.Points(geometry, material);
    trail.frustumCulled = false;
    return trail;
  }

  private updateTrail(deltaTime: number, progress: number): void {
    if (this.config && progress > 0.02 && progress < 0.96) {
      this.trailSpawnAccumulator += deltaTime * this.config.trailDensity;
      while (this.trailSpawnAccumulator >= 1) {
        this.spawnTrailParticle();
        this.trailSpawnAccumulator -= 1;
      }
    }

    for (let i = 0; i < TRAIL_PARTICLE_COUNT; i++) {
      if (this.trailLifetimes[i] <= 0) continue;
      this.trailAges[i] += deltaTime;
      const life = this.trailAges[i] / this.trailLifetimes[i];
      if (life >= 1) {
        this.trailLifetimes[i] = 0;
        this.trailAlphas[i] = 0;
        continue;
      }

      const i3 = i * 3;
      this.trailPositions[i3] += this.trailVelocities[i3] * deltaTime;
      this.trailPositions[i3 + 1] += this.trailVelocities[i3 + 1] * deltaTime;
      this.trailPositions[i3 + 2] += this.trailVelocities[i3 + 2] * deltaTime;
      const irregularFade = 0.86 + Math.sin(this.trailSeeds[i] * 41 + life * 9) * 0.14;
      this.trailAlphas[i] = this.trailBaseAlphas[i] * Math.pow(1 - life, 2.05) * irregularFade;
    }

    const geometry = this.trail.geometry;
    (geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (geometry.getAttribute('aAlpha') as THREE.BufferAttribute).needsUpdate = true;
    ((this.trail.material as THREE.ShaderMaterial).uniforms.uTime.value as number) = this.elapsed;
  }

  private spawnTrailParticle(): void {
    if (!this.config) return;
    const index = this.trailCursor++ % TRAIL_PARTICLE_COUNT;
    const i3 = index * 3;
    const sideSpread = (Math.random() - 0.5) * 0.2;
    const verticalSpread = (Math.random() - 0.5) * 0.18;
    const depthSpread = (Math.random() - 0.5) * 0.1;

    this.trailPositions[i3] = this.currentPosition.x
      + this.right.x * sideSpread + this.up.x * verticalSpread + this.forward.x * depthSpread;
    this.trailPositions[i3 + 1] = this.currentPosition.y
      + this.right.y * sideSpread + this.up.y * verticalSpread + this.forward.y * depthSpread;
    this.trailPositions[i3 + 2] = this.currentPosition.z
      + this.right.z * sideSpread + this.up.z * verticalSpread + this.forward.z * depthSpread;

    this.spread.copy(this.right).multiplyScalar((Math.random() - 0.5) * 0.28)
      .addScaledVector(this.up, (Math.random() - 0.5) * 0.32)
      .addScaledVector(this.forward, (Math.random() - 0.5) * 0.12)
      .addScaledVector(this.motionDirection, -(0.08 + Math.random() * 0.22));
    this.trailVelocities[i3] = this.spread.x;
    this.trailVelocities[i3 + 1] = this.spread.y;
    this.trailVelocities[i3 + 2] = this.spread.z;

    const bright = Math.random() > 0.72;
    this.trailAges[index] = 0;
    this.trailLifetimes[index] = this.config.trailLifetime * (0.7 + Math.random() * 0.65);
    this.trailBaseAlphas[index] = bright ? 0.74 + Math.random() * 0.2 : 0.22 + Math.random() * 0.38;
    this.trailAlphas[index] = this.trailBaseAlphas[index];
    this.trailSizes[index] = bright ? 0.55 + Math.random() * 0.55 : 0.2 + Math.random() * 0.42;
    this.trailSeeds[index] = Math.random();
    this.trailWarmth[index] = Math.random() > 0.42 ? 0.62 + Math.random() * 0.38 : Math.random() * 0.35;
  }

  private createSparks(): THREE.Points {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.sparkPositions, 3));
    geometry.setAttribute('aAlpha', new THREE.BufferAttribute(this.sparkAlphas, 1));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(this.sparkSizes, 1));
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(this.sparkSeeds, 1));
    const material = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: `
        attribute float aAlpha;
        attribute float aSize;
        attribute float aSeed;
        uniform float uTime;
        varying float vAlpha;
        varying float vSeed;
        void main() {
          vAlpha = aAlpha;
          vSeed = aSeed;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          float pulse = 0.8 + 0.2 * sin(uTime * (8.0 + aSeed * 5.0) + aSeed * 17.0);
          gl_PointSize = aSize * pulse * (100.0 / -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying float vAlpha;
        varying float vSeed;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float sparkle = 0.72 + 0.28 * sin(vSeed * 19.0);
          gl_FragColor = vec4(1.0, 0.72, 0.4, (1.0 - d * 2.0) * vAlpha * sparkle);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
    });
    const sparks = new THREE.Points(geometry, material);
    sparks.frustumCulled = false;
    return sparks;
  }

  private updateSparks(deltaTime: number, progress: number): void {
    if (progress > 0.08 && progress < 0.84) {
      this.sparkSpawnAccumulator += deltaTime * 15;
      while (this.sparkSpawnAccumulator >= 1) {
        this.spawnSpark();
        this.sparkSpawnAccumulator -= 1;
      }
    }

    for (let i = 0; i < SPARK_COUNT; i++) {
      if (this.sparkLifetimes[i] <= 0) continue;
      this.sparkAges[i] += deltaTime;
      const life = this.sparkAges[i] / this.sparkLifetimes[i];
      if (life >= 1) {
        this.sparkLifetimes[i] = 0;
        this.sparkAlphas[i] = 0;
        continue;
      }
      const i3 = i * 3;
      this.sparkPositions[i3] += this.sparkVelocities[i3] * deltaTime;
      this.sparkPositions[i3 + 1] += this.sparkVelocities[i3 + 1] * deltaTime;
      this.sparkPositions[i3 + 2] += this.sparkVelocities[i3 + 2] * deltaTime;
      this.sparkAlphas[i] = Math.pow(1 - life, 1.8) * 0.56;
    }

    (this.sparks.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    (this.sparks.geometry.getAttribute('aAlpha') as THREE.BufferAttribute).needsUpdate = true;
    (this.sparks.geometry.getAttribute('aSize') as THREE.BufferAttribute).needsUpdate = true;
    ((this.sparks.material as THREE.ShaderMaterial).uniforms.uTime.value as number) = this.elapsed;
  }

  private spawnSpark(): void {
    const index = this.sparkCursor++ % SPARK_COUNT;
    const i3 = index * 3;
    this.sparkPositions[i3] = this.currentPosition.x;
    this.sparkPositions[i3 + 1] = this.currentPosition.y;
    this.sparkPositions[i3 + 2] = this.currentPosition.z;

    const speed = 0.7 + Math.random() * 1.1;
    this.spread.copy(this.right).multiplyScalar((Math.random() - 0.5) * 0.72)
      .addScaledVector(this.up, (Math.random() - 0.5) * 0.72)
      .addScaledVector(this.forward, (Math.random() - 0.5) * 0.3);
    this.sparkVelocities[i3] = -this.motionDirection.x * speed + this.spread.x;
    this.sparkVelocities[i3 + 1] = -this.motionDirection.y * speed + this.spread.y;
    this.sparkVelocities[i3 + 2] = -this.motionDirection.z * speed + this.spread.z;
    this.sparkAges[index] = 0;
    this.sparkLifetimes[index] = 0.35 + Math.random() * 0.5;
    this.sparkAlphas[index] = 0.56;
    this.sparkSizes[index] = 1.1 + Math.random() * 1.8;
    this.sparkSeeds[index] = Math.random();
  }

  private resetParticles(): void {
    this.trailPositions.fill(0);
    this.trailVelocities.fill(0);
    this.trailAges.fill(0);
    this.trailLifetimes.fill(0);
    this.trailAlphas.fill(0);
    this.trailBaseAlphas.fill(0);
    this.trailSizes.fill(0);
    this.trailSeeds.fill(0);
    this.trailWarmth.fill(0);
    this.sparkPositions.fill(0);
    this.sparkVelocities.fill(0);
    this.sparkAges.fill(0);
    this.sparkLifetimes.fill(0);
    this.sparkAlphas.fill(0);
    this.sparkSizes.fill(0);
    this.sparkSeeds.fill(0);
  }

  private createGlowTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const context = canvas.getContext('2d')!;
    const gradient = context.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(255,255,255,1)');
    gradient.addColorStop(0.08, 'rgba(255,247,225,0.9)');
    gradient.addColorStop(0.28, 'rgba(190,218,255,0.3)');
    gradient.addColorStop(1, 'rgba(120,170,255,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(canvas);
  }

  dispose(): void {
    this.scene.remove(this.root);
    this.root.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Points || object instanceof THREE.Sprite) {
        object.geometry?.dispose();
        (object.material as THREE.Material).dispose();
      }
    });
    this.glowTexture.dispose();
  }
}
