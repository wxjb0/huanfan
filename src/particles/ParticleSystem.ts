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
    this.geometry.setAttribute('age', new THREE.BufferAttribute(this.data.ages, 1));
    this.geometry.setAttribute('lifetime', new THREE.BufferAttribute(this.data.lifetimes, 1));
  }

  // 时间追踪
  private elapsedTime: number = 0;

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
        uGiftTint: { value: new THREE.Color() },
        uGiftMix: { value: 0 },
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

    // 有存在感的渐变 - 中心实，边缘柔
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 28);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
    gradient.addColorStop(0.25, 'rgba(255, 255, 255, 0.5)');
    gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.15)');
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
      // --- Simplex 3D Noise (Ashima Arts) ---
      vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
      vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
      vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
      vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
      float snoise(vec3 v) {
        const vec2 C = vec2(1.0/6.0, 1.0/3.0);
        const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
        vec3 i = floor(v + dot(v, C.yyy));
        vec3 x0 = v - i + dot(i, C.xxx);
        vec3 g = step(x0.yzx, x0.xyz);
        vec3 l = 1.0 - g;
        vec3 i1 = min(g.xyz, l.zxy);
        vec3 i2 = max(g.xyz, l.zxy);
        vec3 x1 = x0 - i1 + C.xxx;
        vec3 x2 = x0 - i2 + C.yyy;
        vec3 x3 = x0 - D.yyy;
        i = mod289(i);
        vec4 p = permute(permute(permute(
          i.z + vec4(0.0, i1.z, i2.z, 1.0))
          + i.y + vec4(0.0, i1.y, i2.y, 1.0))
          + i.x + vec4(0.0, i1.x, i2.x, 1.0));
        float n_ = 0.142857142857;
        vec3 ns = n_ * D.wyz - D.xzx;
        vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
        vec4 x_ = floor(j * ns.z);
        vec4 y_ = floor(j - 7.0 * x_);
        vec4 x = x_ * ns.x + ns.yyyy;
        vec4 y = y_ * ns.x + ns.yyyy;
        vec4 h = 1.0 - abs(x) - abs(y);
        vec4 b0 = vec4(x.xy, y.xy);
        vec4 b1 = vec4(x.zw, y.zw);
        vec4 s0 = floor(b0) * 2.0 + 1.0;
        vec4 s1 = floor(b1) * 2.0 + 1.0;
        vec4 sh = -step(h, vec4(0.0));
        vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
        vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
        vec3 p0 = vec3(a0.xy, h.x);
        vec3 p1 = vec3(a0.zw, h.y);
        vec3 p2 = vec3(a1.xy, h.z);
        vec3 p3 = vec3(a1.zw, h.w);
        vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
        p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
        vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
        m = m * m;
        return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
      }

      attribute float size;
      attribute vec4 color;
      attribute float age;
      attribute float lifetime;

      uniform float uTime;
      uniform float uPixelRatio;

      varying vec4 vColor;
      varying float vLifeAlpha;
      varying float vWorldY;

      // 哈希函数 - 每粒子唯一值
      float hash(float n) { return fract(sin(n) * 43758.5453); }

      void main() {
        vColor = color;
        vWorldY = position.y;

        // === 生命周期淡入淡出 ===
        float lifeRatio = age / lifetime;
        float fadeIn = smoothstep(0.0, 0.15, lifeRatio);
        float fadeOut = 1.0 - smoothstep(0.65, 1.0, lifeRatio);
        vLifeAlpha = fadeIn * fadeOut;

        // === 每粒子独立的脉动节奏 ===
        float id = float(gl_VertexID);
        float freq1 = 0.4 + hash(id * 1.1) * 1.2;
        float phase1 = hash(id * 2.3) * 6.28;
        float freq2 = 0.2 + hash(id * 3.7) * 0.6;
        float phase2 = hash(id * 5.1) * 6.28;
        float motion = sin(uTime * freq1 + phase1) * 0.6
                     + sin(uTime * freq2 + phase2) * 0.4;
        float sizePulse = 0.88 + motion * 0.12;

        // === 微弱 curl noise 位移 - 有机漂浮（3次snoise代替6次）===
        float noiseStrength = 0.8;
        float t = uTime * 0.12;
        vec3 np = position * 0.08;
        float n1 = snoise(vec3(np.x + 0.01, np.y, np.z + t));
        float n2 = snoise(vec3(np.x, np.y + 0.01, np.z + t));
        float n3 = snoise(vec3(np.x, np.y, np.z + 0.01 + t));
        vec3 curlDisp = vec3(n2 - n3, n3 - n1, n1 - n2) * noiseStrength;

        vec3 finalPos = position + curlDisp;
        vec4 mvPosition = modelViewMatrix * vec4(finalPos, 1.0);
        gl_PointSize = size * uPixelRatio * (100.0 / -mvPosition.z) * sizePulse * (0.5 + 0.5 * vLifeAlpha);
        gl_Position = projectionMatrix * mvPosition;
      }
    `;
  }

  private getFragmentShader(): string {
    return `
      uniform sampler2D uTexture;
      uniform vec3 uGiftTint;
      uniform float uGiftMix;

      varying vec4 vColor;
      varying float vLifeAlpha;
      varying float vWorldY;

      void main() {
        vec4 texColor = texture2D(uTexture, gl_PointCoord);

        // 高度颜色渐变：底部偏红暗，顶部偏金亮
        float yNorm = clamp(vWorldY / 7.0, -1.0, 1.0); // 归一化到 [-1, 1]
        vec3 bottomColor = vec3(0.8, 0.35, 0.1);  // 暖红
        vec3 topColor = vec3(1.0, 0.9, 0.6);       // 亮金
        vec3 heightTint = mix(bottomColor, topColor, yNorm * 0.5 + 0.5);

        vec3 finalColor = vColor.rgb * mix(vec3(1.0), heightTint, 0.35);
        // 保留每颗粒子的明暗和高度层次，不随粒子重生切回旧色。
        float light = max(max(vColor.r, vColor.g), vColor.b) * (0.79 + 0.14 * yNorm);
        finalColor = mix(finalColor, uGiftTint * light, uGiftMix);

        gl_FragColor = vec4(finalColor, texColor.a * vColor.a * vLifeAlpha);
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

    // 设置颜色 - 根据发射器类型
    if (this.config.emitterType === 'ring') {
      // 环形粒子: 淡蓝白色
      const isBlue = Math.random() > 0.4;
      this._tempColor.set(isBlue ? 0x99aacc : 0xddeeff);
    } else {
      // 球体粒子: 饱满的金色渐变
      const hue = 0.08 + Math.random() * 0.05;
      const saturation = 0.85 + Math.random() * 0.15;
      const lightness = 0.35 + Math.random() * 0.2;
      this._tempColor.setHSL(hue, saturation, lightness);
    }

    // 颜色比位置多一个透明度分量，不能复用位置索引。
    const i4 = index * 4;
    this.data.colors[i4] = this._tempColor.r;
    this.data.colors[i4 + 1] = this._tempColor.g;
    this.data.colors[i4 + 2] = this._tempColor.b;
    this.data.colors[i4 + 3] = this.config.emitterType === 'ring' ? .52 : .45;

    // 设置大小 - 球体粒子要够大才能形成实体感
    this.data.sizes[index] = 0.6 + Math.random() * 0.8; // range [0.6, 1.4]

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

    const dx = this.data.positions[i3] - interactionPos.x;
    const dy = this.data.positions[i3 + 1] - interactionPos.y;
    const dz = this.data.positions[i3 + 2] - interactionPos.z;
    const distSq = dx * dx + dy * dy + dz * dz;
    const radiusSq = this.config.interactionRadius * this.config.interactionRadius;

    if (distSq > radiusSq || distSq < 0.0001) {
      out.set(0, 0, 0);
      return;
    }

    // 用距离平方做衰减，避免 sqrt
    const dist = Math.sqrt(distSq);
    const force = (1 - dist / this.config.interactionRadius) * forceMagnitude;
    const invDist = 1 / dist;

    if (forceType === 'attract') {
      out.set(-dx * invDist * force, -dy * invDist * force, -dz * invDist * force);
    } else if (forceType === 'repel') {
      out.set(dx * invDist * force, dy * invDist * force, dz * invDist * force);
    } else {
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
    // 更新时间 uniform
    this.elapsedTime += deltaTime;
    this.material.uniforms.uTime.value = this.elapsedTime;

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

      // === 超新星爆发力 ===
      if (interaction.explosionTime !== undefined && interaction.explosionPos) {
        const elapsed = this.elapsedTime - interaction.explosionTime;
        if (elapsed > 0 && elapsed < 2.5) {
          const ex = interaction.explosionPos.x;
          const ey = interaction.explosionPos.y;
          const ez = interaction.explosionPos.z;
          const dx = this.data.positions[i3] - ex;
          const dy = this.data.positions[i3 + 1] - ey;
          const dz = this.data.positions[i3 + 2] - ez;
          const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

          // 冲击波：波前以速度扩展，波前附近的粒子受力最大
          const waveSpeed = 25.0;
          const waveRadius = elapsed * waveSpeed;
          const waveWidth = 8.0;
          const waveDist = Math.abs(dist - waveRadius);
          const waveInfluence = Math.max(0, 1.0 - waveDist / waveWidth);

          // 衰减：爆发力随时间指数衰减
          const decay = Math.exp(-elapsed * 2.0);
          const force = waveInfluence * decay * (interaction.explosionForce || 200);

          if (dist > 0.01) {
            const invDist = 1.0 / dist;
            this.data.velocities[i3] += dx * invDist * force * deltaTime;
            this.data.velocities[i3 + 1] += dy * invDist * force * deltaTime;
            this.data.velocities[i3 + 2] += dz * invDist * force * deltaTime;
          }
        }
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

    const ageAttr = this.geometry.getAttribute('age') as THREE.BufferAttribute;
    ageAttr.array = this.data.ages;
    ageAttr.needsUpdate = true;

    const lifetimeAttr = this.geometry.getAttribute('lifetime') as THREE.BufferAttribute;
    lifetimeAttr.array = this.data.lifetimes;
    lifetimeAttr.needsUpdate = true;
  }

  setGiftTint(tint: THREE.Color, strength: number): void {
    this.material.uniforms.uGiftTint.value.copy(tint);
    this.material.uniforms.uGiftMix.value = strength;
  }

  setColors(sphereColors: THREE.Color[]): void {
    for (let i = 0; i < this.config.count; i++) {
      const i4 = i * 4;
      const color = sphereColors[Math.floor(Math.random() * sphereColors.length)];

      this.data.colors[i4] = color.r;
      this.data.colors[i4 + 1] = color.g;
      this.data.colors[i4 + 2] = color.b;
    }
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
