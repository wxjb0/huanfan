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

  constructor(config: ParticleConfig, blending: THREE.Blending = THREE.NormalBlending) {
    this.config = config;
    this._blending = blending;
    this.initData();
    this.initGeometry();
    this.initMaterial();
    this.initMesh();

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
      targetPositions: new Float32Array(count * 3),
    };
  }

  private initGeometry(): void {
    this.geometry = new THREE.BufferGeometry();

    // 设置顶点属性
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.data.positions, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(this.data.colors, 4));
    this.geometry.setAttribute('size', new THREE.BufferAttribute(this.data.sizes, 1));
  }

  private initMaterial(): void {
    // 创建粒子纹理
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

  private createParticleTexture(): THREE.Texture {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;

    const ctx = canvas.getContext('2d')!;

    // 更紧的渐变 - 更锐利的粒子边缘
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 28);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    gradient.addColorStop(0.4, 'rgba(255, 255, 255, 0.9)');
    gradient.addColorStop(0.7, 'rgba(255, 255, 255, 0.4)');
    gradient.addColorStop(0.9, 'rgba(255, 255, 255, 0.1)');
    gradient.addColorStop(1.0, 'rgba(255, 255, 255, 0)');

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 64, 64);

    // 添加噪点 - 沙粒质感
    const imageData = ctx.getImageData(0, 0, 64, 64);
    for (let i = 0; i < imageData.data.length; i += 4) {
      const noise = (Math.random() - 0.5) * 15;
      imageData.data[i] = Math.min(255, Math.max(0, imageData.data[i] + noise));
      imageData.data[i + 1] = Math.min(255, Math.max(0, imageData.data[i + 1] + noise));
      imageData.data[i + 2] = Math.min(255, Math.max(0, imageData.data[i + 2] + noise));
    }
    ctx.putImageData(imageData, 0, 0);

    const texture = new THREE.CanvasTexture(canvas);
    return texture;
  }

  private getVertexShader(): string {
    return `
      attribute float size;
      attribute vec4 color;

      uniform float uTime;
      uniform float uPixelRatio;

      varying vec4 vColor;

      void main() {
        vColor = color;

        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size * uPixelRatio * (100.0 / -mvPosition.z);
        gl_Position = projectionMatrix * mvPosition;
      }
    `;
  }

  private getFragmentShader(): string {
    return `
      uniform sampler2D uTexture;

      varying vec4 vColor;

      void main() {
        vec4 texColor = texture2D(uTexture, gl_PointCoord);
        float brightness = 1.0;
        gl_FragColor = vec4(vColor.rgb * brightness, texColor.a * vColor.a);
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

    // 根据发射器类型生成位置 (直接写入数组，避免分配 Vector3)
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

    // 设置颜色 - 使用当前颜色方案（颜色缓冲区步长为4: RGBA）
    if (this.currentColors.length > 0) {
      const color = this.currentColors[Math.floor(Math.random() * this.currentColors.length)];
      this.data.colors[i4] = color.r;
      this.data.colors[i4 + 1] = color.g;
      this.data.colors[i4 + 2] = color.b;
    } else {
      // Fallback: 金色
      this.data.colors[i4] = 1.0;
      this.data.colors[i4 + 1] = 0.65;
      this.data.colors[i4 + 2] = 0.0;
    }
    this.data.colors[i4 + 3] = 1.0;

    // 设置大小
    this.data.sizes[index] = 0.4 + Math.random() * 0.8; // range [0.4, 1.2]

    // 设置生命周期
    this.data.lifetimes[index] = 5 + Math.random() * 10;
    this.data.ages[index] = initial ? Math.random() * this.data.lifetimes[index] : 0;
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
    const radiusOffset = (Math.random() - 0.5) * ringWidth;

    const x = (ringRadius + radiusOffset) * Math.cos(angle);
    const y = (Math.random() - 0.5) * ringWidth * 0.3;
    const z = (ringRadius + radiusOffset) * Math.sin(angle);

    // 应用环角度旋转
    this.data.positions[offset] = x;
    this.data.positions[offset + 1] = y * Math.cos(ringAngle) - z * Math.sin(ringAngle);
    this.data.positions[offset + 2] = y * Math.sin(ringAngle) + z * Math.cos(ringAngle);
  }

  private generatePointPositionTo(offset: number): void {
    this.data.positions[offset] = (Math.random() - 0.5) * 10;
    this.data.positions[offset + 1] = (Math.random() - 0.5) * 10;
    this.data.positions[offset + 2] = (Math.random() - 0.5) * 10;
  }

  // 计算交互力 - 写入 out 参数，避免分配
  private calculateInteractionForce(
    particleIndex: number,
    interactionPos: THREE.Vector3,
    forceMagnitude: number,
    forceType: 'attract' | 'repel' | 'flow',
    out: THREE.Vector3
  ): void {
    const i3 = particleIndex * 3;

    // 直接计算距离，避免分配 Vector3
    const dx = this.data.positions[i3] - interactionPos.x;
    const dy = this.data.positions[i3 + 1] - interactionPos.y;
    const dz = this.data.positions[i3 + 2] - interactionPos.z;
    const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const radius = this.config.interactionRadius;

    if (distance > radius || distance < 0.01) {
      out.set(0, 0, 0);
      return;
    }

    const force = (1 - distance / radius) * forceMagnitude;
    const invDist = 1 / distance;

    if (forceType === 'attract') {
      out.set(-dx * invDist * force, -dy * invDist * force, -dz * invDist * force);
    } else if (forceType === 'repel') {
      out.set(dx * invDist * force, dy * invDist * force, dz * invDist * force);
    } else {
      // flow - 垂直于连线方向
      out.set(-dz * invDist * force, 0, dx * invDist * force);
    }
  }

  // 计算返回力 - 写入 out 参数，避免分配
  private calculateReturnForce(particleIndex: number, out: THREE.Vector3): void {
    const i3 = particleIndex * 3;
    out.set(
      this.data.targetPositions[i3] - this.data.positions[i3],
      this.data.targetPositions[i3 + 1] - this.data.positions[i3 + 1],
      this.data.targetPositions[i3 + 2] - this.data.positions[i3 + 2]
    );
  }

  update(deltaTime: number, interaction: InteractionData): void {
    const count = this.config.count;
    const interactionPos = interaction.position;
    const gravity = this.config.gravity;
    const friction = this.config.friction;
    const returnSpeed = this.config.returnSpeed;

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;

      // 计算交互力 (写入 _scratchVec3A)
      if (interactionPos) {
        this.calculateInteractionForce(
          i, interactionPos, interaction.force, interaction.type,
          this._scratchVec3A
        );
      } else {
        this._scratchVec3A.set(0, 0, 0);
      }

      // 更新加速度
      this.data.accelerations[i3] = this._scratchVec3A.x;
      this.data.accelerations[i3 + 1] = this._scratchVec3A.y + gravity;
      this.data.accelerations[i3 + 2] = this._scratchVec3A.z;

      // 更新速度 (应用摩擦力)
      this.data.velocities[i3] =
        (this.data.velocities[i3] + this.data.accelerations[i3] * deltaTime) * friction;
      this.data.velocities[i3 + 1] =
        (this.data.velocities[i3 + 1] + this.data.accelerations[i3 + 1] * deltaTime) * friction;
      this.data.velocities[i3 + 2] =
        (this.data.velocities[i3 + 2] + this.data.accelerations[i3 + 2] * deltaTime) * friction;

      // 计算返回力 (写入 _scratchVec3B)
      this.calculateReturnForce(i, this._scratchVec3B);
      this.data.velocities[i3] += this._scratchVec3B.x * returnSpeed;
      this.data.velocities[i3 + 1] += this._scratchVec3B.y * returnSpeed;
      this.data.velocities[i3 + 2] += this._scratchVec3B.z * returnSpeed;

      // 更新位置
      this.data.positions[i3] += this.data.velocities[i3] * deltaTime;
      this.data.positions[i3 + 1] += this.data.velocities[i3 + 1] * deltaTime;
      this.data.positions[i3 + 2] += this.data.velocities[i3 + 2] * deltaTime;

      // 更新年龄
      this.data.ages[i] += deltaTime;

      // 重置生命周期结束的粒子
      if (this.data.ages[i] >= this.data.lifetimes[i]) {
        this.resetParticle(i);
      }
    }

    // 更新 GPU 缓冲区
    this.updateGPUBuffers();
  }

  private updateGPUBuffers(): void {
    const positionAttr = this.geometry.getAttribute('position') as THREE.BufferAttribute;
    positionAttr.array = this.data.positions;
    positionAttr.needsUpdate = true;

    const colorAttr = this.geometry.getAttribute('color') as THREE.BufferAttribute;
    colorAttr.array = this.data.colors;
    colorAttr.needsUpdate = true;

    const sizeAttr = this.geometry.getAttribute('size') as THREE.BufferAttribute;
    sizeAttr.array = this.data.sizes;
    sizeAttr.needsUpdate = true;
  }

  setColors(sphereColors: THREE.Color[]): void {
    // 保存当前颜色方案，用于粒子重生
    this.currentColors = sphereColors;

    for (let i = 0; i < this.config.count; i++) {
      const i4 = i * 4;
      const color = sphereColors[Math.floor(Math.random() * sphereColors.length)];

      this.data.colors[i4] = color.r;
      this.data.colors[i4 + 1] = color.g;
      this.data.colors[i4 + 2] = color.b;
      this.data.colors[i4 + 3] = 1.0;
    }

    // 立即通知 GPU 颜色已更新
    const colorAttr = this.geometry.getAttribute('color') as THREE.BufferAttribute;
    colorAttr.needsUpdate = true;
  }

  setVisible(visible: boolean): void {
    this.mesh.visible = visible;
  }

  // 使用共享的 _posResult 避免分配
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
