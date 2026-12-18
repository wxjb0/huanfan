import * as THREE from 'three';
import { ParticleConfig, ParticleData, InteractionData } from '../types';

export class ParticleSystem {
  private config: ParticleConfig;
  private data!: ParticleData;
  private geometry!: THREE.BufferGeometry;
  private material!: THREE.ShaderMaterial;
  public mesh!: THREE.Points;

  // 粒子纹理
  private texture: THREE.Texture | null = null;

  // 当前颜色方案 - 用于粒子重生时着色
  private currentColors: THREE.Color[] = [];

  // 预分配的临时变量 - 避免每帧 GC 压力
  private _scratchVec3A = new THREE.Vector3();
  private _scratchVec3B = new THREE.Vector3();
  private _tempColor = new THREE.Color();
  private _posResult = new THREE.Vector3();
  private _blending: THREE.Blending;

  // 性能优化：缓存频繁访问的属性引用
  private _positionAttr!: THREE.BufferAttribute;
  private _colorAttr!: THREE.BufferAttribute;
  private _sizeAttr!: THREE.BufferAttribute;
  private _ageRatioAttr!: THREE.BufferAttribute;

  constructor(config: ParticleConfig, blending: THREE.Blending = THREE.NormalBlending) {
    this.config = config;
    this._blending = blending;
    this.initData();
    this.initGeometry();
    this.initMaterial();
    this.initMesh();

    // 缓存属性引用，避免每帧 getAttribute 调用
    this._positionAttr = this.geometry.getAttribute('position') as THREE.BufferAttribute;
    this._colorAttr = this.geometry.getAttribute('color') as THREE.BufferAttribute;
    this._sizeAttr = this.geometry.getAttribute('size') as THREE.BufferAttribute;
    this._ageRatioAttr = this.geometry.getAttribute('ageRatio') as THREE.BufferAttribute;

    // 初始化默认颜色方案
    if (this.config.emitterType === 'ring') {
      this.currentColors = [new THREE.Color(0xaaccff), new THREE.Color(0xffffff)];
    } else {
      this.currentColors = [new THREE.Color(0xffa500), new THREE.Color(0xff6600), new THREE.Color(0xffcc00)];
    }

    this.generateParticles();
  }

  private initData(): void {
    const count = this.config.count;
    this.data = {
      positions: new Float32Array(count * 3),
      velocities: new Float32Array(count * 3),
      accelerations: new Float32Array(count * 3),
      colors: new Float32Array(count * 4),
      sizes: new Float32Array(count),
      lifetimes: new Float32Array(count),
      ages: new Float32Array(count),
      ageRatios: new Float32Array(count),
      targetPositions: new Float32Array(count * 3),
    };
  }

  private initGeometry(): void {
    this.geometry = new THREE.BufferGeometry();

    // 设置顶点属性
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.data.positions, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.data.colors, 4));
    this.geometry.setAttribute('size', new THREE.BufferAttribute(this.data.sizes, 1));
    this.geometry.setAttribute('ageRatio', new THREE.BufferAttribute(this.data.ageRatios, 1));
  }

  private initMaterial(): void {
    this.texture = this.createParticleTexture();

    this.material = new THREE.ShaderMaterial({
      vertexShader: this.getVertexShader(),
      fragmentShader: this.getFragmentShader(),
      uniforms: {
        uTexture: { value: this.texture },
        uTime: { value: 0 },
        uPixelRatio: { value: window.devicePixelRatio },
      },
      transparent: true,
      blending: this._blending,
      depthWrite: false,
    });
  }

  private initMesh(): void {
    this.mesh = new THREE.Points(this.geometry, this.material);
  }

  /**
   * 粒子纹理 — 柔和的光晕，中心实心向外渐隐
   */
  private createParticleTexture(): THREE.Texture {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;

    const center = size / 2;
    const gradient = ctx.createRadialGradient(center, center, 0, center, center, center);
    // 更柔和的渐变：中心实心，平滑过渡到透明
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    gradient.addColorStop(0.2, 'rgba(255, 255, 255, 0.95)');
    gradient.addColorStop(0.4, 'rgba(255, 255, 255, 0.7)');
    gradient.addColorStop(0.6, 'rgba(255, 255, 255, 0.35)');
    gradient.addColorStop(0.8, 'rgba(255, 255, 255, 0.1)');
    gradient.addColorStop(1.0, 'rgba(255, 255, 255, 0)');

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, size, size);

    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    return texture;
  }

  /**
   * 粒子顶点着色器 — 传递 ageRatio
   */
  private getVertexShader(): string {
    return `
      attribute float size;
      attribute vec4 color;
      attribute float ageRatio;

      uniform float uTime;
      uniform float uPixelRatio;

      varying vec4 vColor;
      varying float vAgeRatio;

      void main() {
        vColor = color;
        vAgeRatio = ageRatio;

        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float distanceFactor = 100.0 / -mvPosition.z;
        gl_PointSize = size * uPixelRatio * distanceFactor;
        gl_Position = projectionMatrix * mvPosition;
      }
    `;
  }

  /**
   * 粒子片段着色器 — 柔和辉光
   */
  private getFragmentShader(): string {
    return `
      uniform sampler2D uTexture;
      uniform float uTime;

      varying vec4 vColor;
      varying float vAgeRatio;

      void main() {
        vec4 texColor = texture2D(uTexture, gl_PointCoord);

        // 从纹理中心向外的额外柔和辉光
        float dist = length(gl_PointCoord - vec2(0.5));
        float innerGlow = 1.0 - smoothstep(0.0, 0.4, dist);

        // 生命淡入淡出
        float alphaFade = 1.0;
        if (vAgeRatio < 0.1) {
          alphaFade = vAgeRatio / 0.1;
        } else if (vAgeRatio > 0.85) {
          alphaFade = (1.0 - vAgeRatio) / 0.15;
        }

        // 最终颜色
        float finalAlpha = texColor.a * vColor.a * alphaFade;
        vec3 finalColor = vColor.rgb * (texColor.rgb + innerGlow * 0.3);
        gl_FragColor = vec4(finalColor, finalAlpha);
      }
    `;
  }

  private generateParticles(): void {
    for (let i = 0; i < this.config.count; i++) {
      this.resetParticle(i, true);
    }
    this.updateGPUBuffers();
  }

  private resetParticle(index: number, initial: boolean = false): void {
    const i3 = index * 3;
    const i4 = index * 4;

    // 根据发射器类型生成位置
    switch (this.config.emitterType) {
      case 'sphere':
        this.generateSpherePositionTo(i3);
        break;
      case 'ring':
        this.generateRingPositionTo(i3);
        break;
      case 'point':
        this.generatePointPositionTo(i3);
        break;
      default:
        this.generateSpherePositionTo(i3);
    }

    // 保存为目标位置
    this.data.targetPositions[i3] = this.data.positions[i3];
    this.data.targetPositions[i3 + 1] = this.data.positions[i3 + 1];
    this.data.targetPositions[i3 + 2] = this.data.positions[i3 + 2];

    // 初始时从中心开始
    if (initial) {
      this.data.positions[i3] = 0;
      this.data.positions[i3 + 1] = 0;
      this.data.positions[i3 + 2] = 0;
    }

    // 重置速度
    this.data.velocities[i3] = 0;
    this.data.velocities[i3 + 1] = 0;
    this.data.velocities[i3 + 2] = 0;

    // 设置颜色
    if (this.currentColors.length > 0) {
      const color = this.currentColors[Math.floor(Math.random() * this.currentColors.length)];
      this.data.colors[i4] = color.r;
      this.data.colors[i4 + 1] = color.g;
      this.data.colors[i4 + 2] = color.b;
    } else {
      this.data.colors[i4] = 1.0;
      this.data.colors[i4 + 1] = 0.65;
      this.data.colors[i4 + 2] = 0.0;
    }
    this.data.colors[i4 + 3] = 1.0;

    // 根据到中心的距离调整大小
    const distanceFromCenter = Math.sqrt(
      this.data.positions[i3] * this.data.positions[i3] +
      this.data.positions[i3 + 1] * this.data.positions[i3 + 1] +
      this.data.positions[i3 + 2] * this.data.positions[i3 + 2]
    );
    const maxRadius = this.config.emitterType === 'ring' ? this.config.ringRadius : this.config.sphereRadius;
    const sizeFactor = 1.0 - (distanceFromCenter / (maxRadius * 2));
    // 增大粒子尺寸，使其更明显
    this.data.sizes[index] = (0.5 + Math.random() * 0.8) * (0.6 + sizeFactor * 0.4);

    // 设置生命周期
    this.data.lifetimes[index] = 5 + Math.random() * 10;
    this.data.ages[index] = initial ? Math.random() * this.data.lifetimes[index] : 0;
    this.data.ageRatios[index] = this.data.ages[index] / this.data.lifetimes[index];
  }

  private generateSpherePositionTo(offset: number): void {
    const radius = this.config.sphereRadius;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);

    this.data.positions[offset] = radius * Math.sin(phi) * Math.cos(theta);
    this.data.positions[offset + 1] = radius * Math.sin(phi) * Math.sin(theta);
    this.data.positions[offset + 2] = radius * Math.cos(phi);
  }

  private generateRingPositionTo(offset: number): void {
    const ringRadius = this.config.ringRadius;
    const ringWidth = this.config.ringWidth;
    const ringAngle = this.config.ringAngle;

    const angle = Math.random() * Math.PI * 2;
    const radiusOffset = (Math.random() * Math.random() - 0.5) * ringWidth;

    const x = (ringRadius + radiusOffset) * Math.cos(angle);
    const y = (Math.random() - 0.5) * ringWidth * 0.3;
    const z = (ringRadius + radiusOffset) * Math.sin(angle);

    this.data.positions[offset] = x;
    this.data.positions[offset + 1] = y * Math.cos(ringAngle) - z * Math.sin(ringAngle);
    this.data.positions[offset + 2] = y * Math.sin(ringAngle) + z * Math.cos(ringAngle);
  }

  private generatePointPositionTo(offset: number): void {
    this.data.positions[offset] = (Math.random() - 0.5) * 10;
    this.data.positions[offset + 1] = (Math.random() - 0.5) * 10;
    this.data.positions[offset + 2] = (Math.random() - 0.5) * 10;
  }

  /**
   * 性能优化：直接数组操作，内联计算，减少方法调用
   */
  update(deltaTime: number, interaction: InteractionData): void {
    const count = this.config.count;
    const interactionPos = interaction.position;
    const gravity = this.config.gravity;
    const friction = this.config.friction;
    const returnSpeed = this.config.returnSpeed;
    const intRadius = this.config.interactionRadius;
    const intForce = interaction.force;
    const intType = interaction.type;

    // 直接操作底层数组，避免 BufferAttribute 方法调用开销
    const pos = this.data.positions;
    const vel = this.data.velocities;
    const acc = this.data.accelerations;
    const tgt = this.data.targetPositions;
    const ages = this.data.ages;
    const lifetimes = this.data.lifetimes;
    const ageRatios = this.data.ageRatios;
    const sizes = this.data.sizes;

    // 交互力计算预设值
    const hasInteraction = interactionPos !== null;
    const ix = hasInteraction ? interactionPos!.x : 0;
    const iy = hasInteraction ? interactionPos!.y : 0;
    const iz = hasInteraction ? interactionPos!.z : 0;

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;

      // --- 交互力（内联，避免方法调用） ---
      if (hasInteraction) {
        const dx = pos[i3] - ix;
        const dy = pos[i3 + 1] - iy;
        const dz = pos[i3 + 2] - iz;
        const distSq = dx * dx + dy * dy + dz * dz;

        if (distSq < intRadius * intRadius && distSq > 0.0001) {
          const distance = Math.sqrt(distSq);
          const force = (1 - distance / intRadius) * intForce;
          const invDist = 1 / distance;

          if (intType === 'attract') {
            acc[i3] = -dx * invDist * force;
            acc[i3 + 1] = -dy * invDist * force;
            acc[i3 + 2] = -dz * invDist * force;
          } else if (intType === 'repel') {
            acc[i3] = dx * invDist * force;
            acc[i3 + 1] = dy * invDist * force;
            acc[i3 + 2] = dz * invDist * force;
          } else {
            acc[i3] = -dz * invDist * force;
            acc[i3 + 1] = 0;
            acc[i3 + 2] = dx * invDist * force;
          }
        } else {
          acc[i3] = 0;
          acc[i3 + 1] = gravity;
          acc[i3 + 2] = 0;
        }
      } else {
        acc[i3] = 0;
        acc[i3 + 1] = gravity;
        acc[i3 + 2] = 0;
      }

      // --- 速度更新（内联摩擦力 + 返回力） ---
      const retX = tgt[i3] - pos[i3];
      const retY = tgt[i3 + 1] - pos[i3 + 1];
      const retZ = tgt[i3 + 2] - pos[i3 + 2];

      vel[i3] = (vel[i3] + acc[i3] * deltaTime + retX * returnSpeed) * friction;
      vel[i3 + 1] = (vel[i3 + 1] + acc[i3 + 1] * deltaTime + retY * returnSpeed) * friction;
      vel[i3 + 2] = (vel[i3 + 2] + acc[i3 + 2] * deltaTime + retZ * returnSpeed) * friction;

      // --- 位置更新 ---
      pos[i3] += vel[i3] * deltaTime;
      pos[i3 + 1] += vel[i3 + 1] * deltaTime;
      pos[i3 + 2] += vel[i3 + 2] * deltaTime;

      // --- 年龄更新 ---
      ages[i] += deltaTime;
      const lifetime = lifetimes[i];
      if (ages[i] >= lifetime) {
        this.resetParticle(i);
      } else {
        ageRatios[i] = ages[i] / lifetime;
      }
    }

    // 更新 GPU 缓冲区
    this.updateGPUBuffers();
  }

  private updateGPUBuffers(): void {
    this._positionAttr.needsUpdate = true;
    this._colorAttr.needsUpdate = true;
    this._sizeAttr.needsUpdate = true;
    this._ageRatioAttr.needsUpdate = true;
  }

  setColors(sphereColors: THREE.Color[]): void {
    this.currentColors = sphereColors;

    for (let i = 0; i < this.config.count; i++) {
      const i4 = i * 4;
      const color = sphereColors[Math.floor(Math.random() * sphereColors.length)];

      this.data.colors[i4] = color.r;
      this.data.colors[i4 + 1] = color.g;
      this.data.colors[i4 + 2] = color.b;
      this.data.colors[i4 + 3] = 1.0;
    }

    this._colorAttr.needsUpdate = true;
  }

  setVisible(visible: boolean): void {
    this.mesh.visible = visible;
  }

  getPositionAt(index: number): THREE.Vector3 {
    const i3 = index * 3;
    return this._posResult.set(
      this.data.positions[i3],
      this.data.positions[i3 + 1],
      this.data.positions[i3 + 2]
    );
  }

  getTargetPositionAt(index: number): THREE.Vector3 {
    const i3 = index * 3;
    return this._posResult.set(
      this.data.targetPositions[i3],
      this.data.targetPositions[i3 + 1],
      this.data.targetPositions[i3 + 2]
    );
  }

  getCount(): number {
    return this.config.count;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
    if (this.texture) {
      this.texture.dispose();
    }
  }
}
