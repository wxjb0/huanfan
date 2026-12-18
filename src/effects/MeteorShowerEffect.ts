import * as THREE from 'three';
import { MeteorIntensity } from '../config/GiftConfig';

export interface MeteorSpawnOptions {
  intensity: MeteorIntensity;
  target?: { x: number; y: number };
  onIlluminate?: () => void;
}

interface MeteorSpark {
  sprite: THREE.Sprite;
  offset: number;
  phase: number;
  size: number;
}

interface ActiveMeteor {
  root: THREE.Group;
  trail: THREE.Mesh;
  trailGeometry: THREE.BufferGeometry;
  trailMaterial: THREE.ShaderMaterial;
  head: THREE.Sprite;
  halo: THREE.Sprite;
  sparks: MeteorSpark[];
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  direction: THREE.Vector3;
  history: THREE.Vector3[];
  headSize: number;
  haloSize: number;
  trailLength: number;
  trailWidth: number;
  curve: number;
  seed: number;
  age: number;
  duration: number;
  illuminated: boolean;
  onIlluminate?: () => void;
}

interface NameFormation {
  points: THREE.Points;
  starts: Float32Array;
  targets: Float32Array;
  elapsed: number;
  duration: number;
}

const TRAIL_SEGMENTS = 22;
const SPARK_COUNT = 7;

const TRAIL_VERTEX_SHADER = `
  attribute float aProgress;
  attribute float aSide;
  varying float vProgress;
  varying float vSide;

  void main() {
    vProgress = aProgress;
    vSide = aSide;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const TRAIL_FRAGMENT_SHADER = `
  uniform vec3 uHeadColor;
  uniform vec3 uTailColor;
  uniform float uOpacity;
  uniform float uTime;
  uniform float uSeed;
  varying float vProgress;
  varying float vSide;

  void main() {
    float across = max(0.0, 1.0 - abs(vSide));
    float veil = pow(across, 1.65);
    float core = pow(across, 5.2);
    float taper = pow(max(0.0, 1.0 - vProgress), 1.58);
    float shimmer = 0.92 + sin(uTime * 18.0 + uSeed + vProgress * 11.0) * 0.08;
    vec3 color = mix(uHeadColor, uTailColor, smoothstep(0.04, 1.0, vProgress));
    float alpha = (veil * 0.34 + core * 0.66) * taper * shimmer * uOpacity;
    gl_FragColor = vec4(color * (1.0 + core * 0.72), alpha);
  }
`;

const INTENSITY_SETTINGS: Record<MeteorIntensity, {
  headColor: number;
  tailColor: number;
  trailLength: number;
  trailWidth: number;
  headSize: number;
  haloSize: number;
  speed: number;
  duration: number;
}> = {
  gentle: {
    headColor: 0xdce8ee,
    tailColor: 0x6f95b2,
    trailLength: 9,
    trailWidth: 0.24,
    headSize: 0.46,
    haloSize: 1.9,
    speed: 16,
    duration: 1.85,
  },
  bright: {
    headColor: 0xf5e6c1,
    tailColor: 0xb18e69,
    trailLength: 14,
    trailWidth: 0.36,
    headSize: 0.64,
    haloSize: 2.65,
    speed: 20,
    duration: 1.78,
  },
  radiant: {
    headColor: 0xfff8e8,
    tailColor: 0xd3ad74,
    trailLength: 19,
    trailWidth: 0.5,
    headSize: 0.88,
    haloSize: 3.65,
    speed: 24,
    duration: 1.72,
  },
};

export class MeteorShowerEffect {
  private scene: THREE.Scene;
  private group: THREE.Group;
  private activeMeteors: ActiveMeteor[] = [];
  private headTexture: THREE.CanvasTexture;
  private pointerTarget = new THREE.Vector2();
  private pointerCurrent = new THREE.Vector2();
  private nameFormation: NameFormation | null = null;
  private elapsed = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.renderOrder = 3;
    this.scene.add(this.group);
    this.headTexture = this.createHeadTexture();
  }

  spawn(options: MeteorSpawnOptions): void {
    const settings = INTENSITY_SETTINGS[options.intensity];
    const aspect = Math.max(0.65, window.innerWidth / window.innerHeight);
    const halfHeight = 18;
    const halfWidth = halfHeight * aspect;
    const duration = settings.duration * (0.92 + Math.random() * 0.14);
    const angle = Math.PI + THREE.MathUtils.randFloat(0.24, 0.53);
    const direction = new THREE.Vector3(Math.cos(angle), Math.sin(angle), 0).normalize();
    const velocity = direction.clone().multiplyScalar(settings.speed * (0.9 + Math.random() * 0.18));

    let startX: number;
    let startY: number;
    if (options.target) {
      const targetX = THREE.MathUtils.clamp(options.target.x, -0.9, 0.9) * halfWidth;
      const targetY = THREE.MathUtils.clamp(options.target.y, -0.8, 0.8) * halfHeight;
      startX = targetX - velocity.x * duration * 0.58;
      startY = targetY - velocity.y * duration * 0.58;
    } else {
      startX = THREE.MathUtils.randFloat(-halfWidth * 0.14, halfWidth * 1.08);
      startY = THREE.MathUtils.randFloat(halfHeight * 0.32, halfHeight * 1.08);
    }

    const position = new THREE.Vector3(startX, startY, THREE.MathUtils.randFloat(-5, 4));
    const root = new THREE.Group();
    const trailGeometry = this.createTrailGeometry();
    const trailMaterial = new THREE.ShaderMaterial({
      vertexShader: TRAIL_VERTEX_SHADER,
      fragmentShader: TRAIL_FRAGMENT_SHADER,
      uniforms: {
        uHeadColor: { value: new THREE.Color(settings.headColor) },
        uTailColor: { value: new THREE.Color(settings.tailColor) },
        uOpacity: { value: 0 },
        uTime: { value: 0 },
        uSeed: { value: Math.random() * Math.PI * 2 },
      },
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      depthTest: true,
    });
    const trail = new THREE.Mesh(trailGeometry, trailMaterial);
    trail.renderOrder = 3;

    const headMaterial = new THREE.SpriteMaterial({
      map: this.headTexture,
      color: settings.headColor,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
    });
    const head = new THREE.Sprite(headMaterial);
    head.scale.setScalar(settings.headSize);
    head.renderOrder = 5;

    const haloMaterial = new THREE.SpriteMaterial({
      map: this.headTexture,
      color: settings.tailColor,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    });
    const halo = new THREE.Sprite(haloMaterial);
    halo.scale.setScalar(settings.haloSize);
    halo.renderOrder = 4;

    const meteor: ActiveMeteor = {
      root,
      trail,
      trailGeometry,
      trailMaterial,
      head,
      halo,
      sparks: [],
      position,
      velocity,
      direction,
      history: [],
      headSize: settings.headSize,
      haloSize: settings.haloSize,
      trailLength: settings.trailLength,
      trailWidth: settings.trailWidth,
      curve: THREE.MathUtils.randFloat(-1.2, 1.2),
      seed: Math.random() * Math.PI * 2,
      age: 0,
      duration,
      illuminated: false,
      onIlluminate: options.onIlluminate,
    };

    for (let i = 0; i < TRAIL_SEGMENTS; i++) {
      meteor.history.push(
        position.clone().addScaledVector(direction, -(i / (TRAIL_SEGMENTS - 1)) * settings.trailLength)
      );
    }

    root.add(trail, halo, head);
    this.createSparks(meteor, settings.headColor);
    this.group.add(root);
    this.updateTrailGeometry(meteor);
    this.activeMeteors.push(meteor);
  }

  spawnCluster(intensity: MeteorIntensity, count: number): void {
    for (let i = 0; i < count; i++) {
      window.setTimeout(() => {
        this.spawn({ intensity: i === 0 ? intensity : 'gentle' });
      }, i * 180 + Math.random() * 120);
    }
  }

  setPointer(normalizedX: number, normalizedY: number): void {
    this.pointerTarget.set(normalizedX * 1.4, normalizedY * 0.85);
  }

  formName(name: string): void {
    this.clearName();

    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 180;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const fontSize = Math.min(112, Math.max(62, 420 / Math.max(name.length, 4)));
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = `600 ${fontSize}px "Noto Serif SC", "Microsoft YaHei", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, canvas.width / 2, canvas.height / 2);

    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const sampled: Array<{ x: number; y: number }> = [];
    const step = window.innerWidth < 720 ? 7 : 5;
    for (let y = 0; y < canvas.height; y += step) {
      for (let x = 0; x < canvas.width; x += step) {
        if (pixels[(y * canvas.width + x) * 4 + 3] > 96 && Math.random() > 0.08) {
          sampled.push({ x, y });
        }
      }
    }

    const starts = new Float32Array(sampled.length * 3);
    const targets = new Float32Array(sampled.length * 3);
    const positions = new Float32Array(sampled.length * 3);
    const textWidth = Math.min(24, window.innerWidth < 720 ? 16 : 22);
    const textHeight = textWidth * (canvas.height / canvas.width);

    sampled.forEach((point, index) => {
      const i3 = index * 3;
      starts[i3] = THREE.MathUtils.randFloatSpread(48);
      starts[i3 + 1] = THREE.MathUtils.randFloatSpread(30);
      starts[i3 + 2] = THREE.MathUtils.randFloat(-4, 5);
      targets[i3] = (point.x / canvas.width - 0.5) * textWidth;
      targets[i3 + 1] = (0.5 - point.y / canvas.height) * textHeight;
      targets[i3 + 2] = THREE.MathUtils.randFloat(-0.4, 0.4);
      positions[i3] = starts[i3];
      positions[i3 + 1] = starts[i3 + 1];
      positions[i3 + 2] = starts[i3 + 2];
    });

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      map: this.headTexture,
      color: 0xf2d6a2,
      size: window.innerWidth < 720 ? 0.36 : 0.28,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const points = new THREE.Points(geometry, material);
    points.renderOrder = 4;
    this.group.add(points);

    this.nameFormation = {
      points,
      starts,
      targets,
      elapsed: 0,
      duration: 4.8,
    };
  }

  update(deltaTime: number): void {
    this.elapsed += deltaTime;
    this.pointerCurrent.lerp(this.pointerTarget, 1 - Math.exp(-deltaTime * 1.7));
    this.group.position.x = this.pointerCurrent.x;
    this.group.position.y = this.pointerCurrent.y;

    for (let i = this.activeMeteors.length - 1; i >= 0; i--) {
      const meteor = this.activeMeteors[i];
      meteor.age += deltaTime;
      const progress = meteor.age / meteor.duration;
      meteor.position.addScaledVector(meteor.velocity, deltaTime);
      meteor.position.y += Math.sin(meteor.age * 3.1 + meteor.seed) * meteor.curve * deltaTime;

      meteor.history.unshift(meteor.position.clone());
      meteor.history.length = TRAIL_SEGMENTS;
      this.updateTrailGeometry(meteor);

      const fadeIn = THREE.MathUtils.smoothstep(progress, 0, 0.13);
      const fadeOut = 1 - THREE.MathUtils.smoothstep(progress, 0.72, 1);
      const opacity = Math.max(0, Math.min(fadeIn, fadeOut));
      meteor.trailMaterial.uniforms.uOpacity.value = opacity * 0.82;
      meteor.trailMaterial.uniforms.uTime.value = this.elapsed;

      const headMaterial = meteor.head.material as THREE.SpriteMaterial;
      const haloMaterial = meteor.halo.material as THREE.SpriteMaterial;
      const pulse = 1 + Math.sin(this.elapsed * 22 + meteor.seed) * 0.08;
      headMaterial.opacity = Math.min(1, opacity * 1.1);
      haloMaterial.opacity = opacity * (0.22 + Math.sin(this.elapsed * 8 + meteor.seed) * 0.04);
      meteor.head.scale.setScalar(meteor.headSize * pulse);
      meteor.halo.scale.setScalar(meteor.haloSize * (1.04 - opacity * 0.08));
      meteor.head.position.copy(meteor.position);
      meteor.halo.position.copy(meteor.position);
      this.updateSparks(meteor, opacity);

      if (!meteor.illuminated && progress >= 0.34) {
        meteor.illuminated = true;
        meteor.onIlluminate?.();
      }

      if (progress >= 1) {
        this.disposeMeteor(meteor);
        this.activeMeteors.splice(i, 1);
      }
    }

    this.updateNameFormation(deltaTime);
  }

  clear(): void {
    this.activeMeteors.forEach(meteor => this.disposeMeteor(meteor));
    this.activeMeteors = [];
    this.clearName();
  }

  dispose(): void {
    this.clear();
    this.scene.remove(this.group);
    this.headTexture.dispose();
  }

  private createTrailGeometry(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(TRAIL_SEGMENTS * 2 * 3);
    const progress = new Float32Array(TRAIL_SEGMENTS * 2);
    const side = new Float32Array(TRAIL_SEGMENTS * 2);
    const indices = new Uint16Array((TRAIL_SEGMENTS - 1) * 6);

    for (let i = 0; i < TRAIL_SEGMENTS; i++) {
      const normalized = i / (TRAIL_SEGMENTS - 1);
      const vertexIndex = i * 2;
      progress[vertexIndex] = normalized;
      progress[vertexIndex + 1] = normalized;
      side[vertexIndex] = 1;
      side[vertexIndex + 1] = -1;

      if (i < TRAIL_SEGMENTS - 1) {
        const index = i * 6;
        const nextVertex = vertexIndex + 2;
        indices[index] = vertexIndex;
        indices[index + 1] = vertexIndex + 1;
        indices[index + 2] = nextVertex;
        indices[index + 3] = vertexIndex + 1;
        indices[index + 4] = nextVertex + 1;
        indices[index + 5] = nextVertex;
      }
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aProgress', new THREE.BufferAttribute(progress, 1));
    geometry.setAttribute('aSide', new THREE.BufferAttribute(side, 1));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.setDrawRange(0, TRAIL_SEGMENTS * 2);
    return geometry;
  }

  private updateTrailGeometry(meteor: ActiveMeteor): void {
    const positionAttribute = meteor.trailGeometry.getAttribute('position') as THREE.BufferAttribute;
    const positions = positionAttribute.array as Float32Array;

    for (let i = 0; i < TRAIL_SEGMENTS; i++) {
      const point = meteor.history[i];
      const nextPoint = meteor.history[Math.min(i + 1, TRAIL_SEGMENTS - 1)];
      const motion = point.clone().sub(nextPoint);
      if (motion.lengthSq() < 0.0001) motion.copy(meteor.velocity);
      motion.normalize();

      const perpendicular = new THREE.Vector3(-motion.y, motion.x, 0).normalize();
      const taper = Math.pow(1 - i / (TRAIL_SEGMENTS - 1), 1.18);
      const width = Math.max(0.012, meteor.trailWidth * taper);
      const head = point.clone().addScaledVector(perpendicular, width);
      const tail = point.clone().addScaledVector(perpendicular, -width);
      const i6 = i * 6;

      positions[i6] = head.x;
      positions[i6 + 1] = head.y;
      positions[i6 + 2] = head.z;
      positions[i6 + 3] = tail.x;
      positions[i6 + 4] = tail.y;
      positions[i6 + 5] = tail.z;
    }

    positionAttribute.needsUpdate = true;
  }

  private createSparks(meteor: ActiveMeteor, color: number): void {
    const direction = meteor.direction.clone().multiplyScalar(-1);
    for (let i = 0; i < SPARK_COUNT; i++) {
      const material = new THREE.SpriteMaterial({
        map: this.headTexture,
        color,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
      });
      const sprite = new THREE.Sprite(material);
      sprite.renderOrder = 4;
      meteor.root.add(sprite);
      meteor.sparks.push({
        sprite,
        offset: 0.9 + Math.random() * meteor.trailLength * 0.84,
        phase: Math.random() * Math.PI * 2,
        size: 0.08 + Math.random() * 0.16,
      });
      sprite.position.copy(meteor.position).addScaledVector(direction, (i + 1) * 0.1);
    }
  }

  private updateSparks(meteor: ActiveMeteor, opacity: number): void {
    const tailDirection = meteor.direction.clone().multiplyScalar(-1);
    meteor.sparks.forEach((spark, index) => {
      const flutter = Math.sin(this.elapsed * 11 + spark.phase) * 0.12;
      spark.sprite.position.copy(meteor.position).addScaledVector(tailDirection, spark.offset);
      spark.sprite.position.x += flutter;
      spark.sprite.position.y += Math.cos(this.elapsed * 8 + spark.phase) * 0.09;
      const sparkOpacity = opacity * (0.22 + (index % 3) * 0.08);
      (spark.sprite.material as THREE.SpriteMaterial).opacity = sparkOpacity;
      spark.sprite.scale.setScalar(spark.size * (1 + Math.sin(this.elapsed * 14 + spark.phase) * 0.22));
    });
  }

  private updateNameFormation(deltaTime: number): void {
    if (!this.nameFormation) return;

    const formation = this.nameFormation;
    formation.elapsed += deltaTime;
    const progress = Math.min(formation.elapsed / formation.duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const positionAttribute = formation.points.geometry.getAttribute('position') as THREE.BufferAttribute;
    const positions = positionAttribute.array as Float32Array;

    for (let i = 0; i < positions.length; i += 3) {
      positions[i] = THREE.MathUtils.lerp(formation.starts[i], formation.targets[i], eased);
      positions[i + 1] = THREE.MathUtils.lerp(formation.starts[i + 1], formation.targets[i + 1], eased);
      positions[i + 2] = THREE.MathUtils.lerp(formation.starts[i + 2], formation.targets[i + 2], eased);
    }
    positionAttribute.needsUpdate = true;

    const material = formation.points.material as THREE.PointsMaterial;
    material.opacity = Math.min(0.92, progress * 1.4) * (0.94 + Math.sin(this.elapsed * 1.8) * 0.06);
  }

  private clearName(): void {
    if (!this.nameFormation) return;
    this.group.remove(this.nameFormation.points);
    this.nameFormation.points.geometry.dispose();
    (this.nameFormation.points.material as THREE.Material).dispose();
    this.nameFormation = null;
  }

  private disposeMeteor(meteor: ActiveMeteor): void {
    this.group.remove(meteor.root);
    meteor.trailGeometry.dispose();
    meteor.trailMaterial.dispose();
    (meteor.head.material as THREE.Material).dispose();
    (meteor.halo.material as THREE.Material).dispose();
    meteor.sparks.forEach(spark => (spark.sprite.material as THREE.Material).dispose());
  }

  private createHeadTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 160;
    canvas.height = 160;
    const ctx = canvas.getContext('2d')!;
    const gradient = ctx.createRadialGradient(80, 80, 0, 80, 80, 80);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    gradient.addColorStop(0.06, 'rgba(255, 251, 238, 1)');
    gradient.addColorStop(0.16, 'rgba(246, 224, 174, 0.84)');
    gradient.addColorStop(0.34, 'rgba(222, 194, 145, 0.42)');
    gradient.addColorStop(0.62, 'rgba(153, 188, 213, 0.14)');
    gradient.addColorStop(1, 'rgba(122, 160, 192, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }
}
