import * as THREE from 'three';
import { Engine } from './core/Engine';
import { ParticleSystem } from './particles/ParticleSystem';
import { InputManager } from './interaction/InputManager';
import { HandTracker, HandTrackingResult } from './interaction/HandTracker';
import { StyleManager } from './utils/StyleManager';
import { UIManager } from './ui/UIManager';
import { ParticleConfig, InteractionData, AppState } from './types';

// 主应用类
class ParticleDreamscape {
  private engine: Engine;
  private particleSystem!: ParticleSystem;
  private innerRingSystem!: ParticleSystem;
  private outerRingSystem!: ParticleSystem;
  private inputManager!: InputManager;
  private handTracker!: HandTracker;
  private styleManager: StyleManager;
  private uiManager: UIManager;

  // 背景粒子和光晕
  private backgroundParticles!: THREE.Points;
  private sphereGlow!: THREE.Sprite;
  private centerHighlight!: THREE.Sprite;

  // 手势追踪状态
  private handTrackingEnabled: boolean = false;
  private handCanvas!: HTMLCanvasElement;
  private targetCameraRadius: number = 35;
  private handDepthHistory: number[] = [];
  private prevHandPosition: { x: number; y: number } | null = null;
  private targetTheta: number = 0;
  private targetPhi: number = Math.PI / 4;

  // 状态
  private isPaused: boolean = false;
  private currentInteraction: InteractionData = {
    position: null,
    force: 0,
    type: 'attract',
  };

  constructor() {
    // 获取 canvas
    const canvas = document.getElementById('canvas') as HTMLCanvasElement;
    if (!canvas) {
      throw new Error('Canvas element not found');
    }

    // 初始化引擎
    this.engine = new Engine(canvas);

    // 初始化风格管理器
    this.styleManager = new StyleManager();

    // 初始化 UI 管理器
    this.uiManager = new UIManager(this.styleManager);

    // 初始化粒子系统
    this.initParticleSystem();

    // 初始化输入管理器
    this.inputManager = new InputManager(
      canvas,
      this.engine.camera.camera,
      this.particleSystem.mesh
    );

    // 初始化手势追踪器
    this.handTracker = new HandTracker();

    // 创建手势追踪预览 canvas
    this.handCanvas = document.createElement('canvas');
    this.handCanvas.width = 200;
    this.handCanvas.height = 150;
    this.handCanvas.style.cssText = `
      position: fixed;
      bottom: 80px;
      right: 20px;
      width: 200px;
      height: 150px;
      border-radius: 8px;
      border: 2px solid rgba(255, 255, 255, 0.3);
      z-index: 100;
      display: none;
      pointer-events: none;
    `;
    document.body.appendChild(this.handCanvas);

    // 设置手势追踪回调
    this.handTracker.setOnTracking((result) => this.onHandTracking(result));

    // 设置回调
    this.setupCallbacks();

    // 应用初始风格的 bloom 参数
    const initialStyle = this.styleManager.getCurrentStyle();
    this.engine.setBloomIntensity(initialStyle.bloom.intensity, initialStyle.bloom.threshold);

    // 开始渲染
    this.engine.start();

    // 隐藏加载动画
    this.hideLoading();
  }

  private initParticleSystem(): void {
    // 恒星球体 - 金色渐变，更有星球感
    const sphereConfig: ParticleConfig = {
      count: 18000,
      emitterType: 'sphere',
      sphereRadius: 7,
      ringRadius: 11,
      ringWidth: 3,
      ringAngle: Math.PI / 5,
      gravity: 0,
      friction: 0.97,
      returnSpeed: 0.03,
      interactionRadius: 40,
      interactionForce: 120,
    };

    this.particleSystem = new ParticleSystem(sphereConfig);
    // 金色渐变恒星颜色（视频中的暖色调）
    this.particleSystem.setColors([
      new THREE.Color(0xffd700),  // 金色
      new THREE.Color(0xffa500),  // 橙色
      new THREE.Color(0xff8c00),  // 深橙色
      new THREE.Color(0xffb347),  // 浅橙色
    ]);
    this.engine.scene.add(this.particleSystem.mesh);

    // 内环 - 亮白色带蓝调（视频中的冷色调）
    const innerRingConfig: ParticleConfig = {
      count: 12000,
      emitterType: 'ring',
      sphereRadius: 7,
      ringRadius: 11,
      ringWidth: 4,
      ringAngle: Math.PI / 5,
      gravity: 0,
      friction: 0.97,
      returnSpeed: 0.03,
      interactionRadius: 40,
      interactionForce: 120,
    };

    this.innerRingSystem = new ParticleSystem(innerRingConfig, THREE.NormalBlending);
    this.innerRingSystem.setColors([
      new THREE.Color(0xffffff),  // 白色
      new THREE.Color(0xe8f4fd),  // 浅蓝
      new THREE.Color(0xd4e6f1),  // 淡蓝
    ]);
    this.engine.scene.add(this.innerRingSystem.mesh);

    // 外环 - 银灰色尘埃盘（视频中的粒子带）
    const outerRingConfig: ParticleConfig = {
      count: 25000,
      emitterType: 'ring',
      sphereRadius: 7,
      ringRadius: 22,
      ringWidth: 16,
      ringAngle: Math.PI / 5,
      gravity: 0,
      friction: 0.97,
      returnSpeed: 0.03,
      interactionRadius: 40,
      interactionForce: 120,
    };

    this.outerRingSystem = new ParticleSystem(outerRingConfig, THREE.NormalBlending);
    this.outerRingSystem.setColors([
      new THREE.Color(0xc0c0c0),  // 银色
      new THREE.Color(0xa9a9a9),  // 深灰
      new THREE.Color(0xdcdcdc),  // 浅灰
    ]);
    this.engine.scene.add(this.outerRingSystem.mesh);

    // 创建球体光晕
    this.createSphereGlow();

    // 创建中心亮点
    this.createCenterHighlight();

    // 创建背景粒子
    this.createBackgroundParticles();
  }

  private createSphereGlow(): void {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.clearRect(0, 0, 512, 512);

    // 恒星辉光 - 金色渐变（视频中的暖色调）
    const gradient = ctx.createRadialGradient(256, 256, 0, 256, 256, 256);
    gradient.addColorStop(0, 'rgba(255, 215, 0, 1)');    // 金色
    gradient.addColorStop(0.2, 'rgba(255, 165, 0, 0.8)'); // 橙色
    gradient.addColorStop(0.5, 'rgba(255, 140, 0, 0.3)'); // 深橙
    gradient.addColorStop(0.8, 'rgba(255, 120, 0, 0.1)'); // 深橙
    gradient.addColorStop(1, 'rgba(255, 100, 0, 0)');     // 透明

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 512, 512);

    const texture = new THREE.CanvasTexture(canvas);
    const material = new THREE.SpriteMaterial({
      map: texture,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    });

    this.sphereGlow = new THREE.Sprite(material);
    this.sphereGlow.scale.set(28, 28, 1);
    this.sphereGlow.renderOrder = -1;
    this.engine.scene.add(this.sphereGlow);
  }

  private createCenterHighlight(): void {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 256);

    // 恒星核心 - 超亮白色中心（视频中的中心亮点）
    const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 80);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    gradient.addColorStop(0.2, 'rgba(255, 255, 240, 0.9)');
    gradient.addColorStop(0.5, 'rgba(255, 220, 180, 0.5)');
    gradient.addColorStop(0.8, 'rgba(255, 180, 100, 0.2)');
    gradient.addColorStop(1, 'rgba(255, 150, 50, 0)');

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);

    const texture = new THREE.CanvasTexture(canvas);
    const material = new THREE.SpriteMaterial({
      map: texture,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    });

    this.centerHighlight = new THREE.Sprite(material);
    this.centerHighlight.scale.set(8, 8, 1);
    this.centerHighlight.renderOrder = 1;
    this.engine.scene.add(this.centerHighlight);
  }

  private createBackgroundParticles(): void {
    const count = 12000;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 4);
    const sizes = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const i4 = i * 4;

      // 随机分布在较大范围内
      positions[i3] = (Math.random() - 0.5) * 500;
      positions[i3 + 1] = (Math.random() - 0.5) * 500;
      positions[i3 + 2] = (Math.random() - 0.5) * 500;

      // 多彩星尘 - 白色、淡蓝、淡黄（视频中的星尘效果）
      const colorType = Math.random();
      if (colorType < 0.5) {
        // 白色星尘
        colors[i4] = 0.9 + Math.random() * 0.1;
        colors[i4 + 1] = 0.9 + Math.random() * 0.1;
        colors[i4 + 2] = 0.9 + Math.random() * 0.1;
      } else if (colorType < 0.8) {
        // 淡蓝色星尘
        colors[i4] = 0.7 + Math.random() * 0.2;
        colors[i4 + 1] = 0.8 + Math.random() * 0.2;
        colors[i4 + 2] = 0.95 + Math.random() * 0.05;
      } else {
        // 淡黄色星尘
        colors[i4] = 0.95 + Math.random() * 0.05;
        colors[i4 + 1] = 0.85 + Math.random() * 0.1;
        colors[i4 + 2] = 0.6 + Math.random() * 0.2;
      }
      colors[i4 + 3] = 0.3 + Math.random() * 0.5;

      // 实现近大远小效果
      const distance = Math.sqrt(
        positions[i3] * positions[i3] +
        positions[i3 + 1] * positions[i3 + 1] +
        positions[i3 + 2] * positions[i3 + 2]
      );
      const sizeFactor = 1.0 - (distance / 250);
      sizes[i] = (0.2 + Math.random() * 0.6) * (0.3 + sizeFactor * 0.7);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 4));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

    const material = new THREE.ShaderMaterial({
      vertexShader: `
        attribute float size;
        attribute vec4 color;
        varying vec4 vColor;
        void main() {
          vColor = color;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * (200.0 / -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying vec4 vColor;
        void main() {
          float dist = length(gl_PointCoord - vec2(0.5));
          // 柔和的辉光：中心实心，向外平滑渐隐
          float glow = 1.0 - smoothstep(0.0, 0.5, dist);
          float alpha = glow * vColor.a;
          gl_FragColor = vec4(vColor.rgb * glow, alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const backgroundParticles = new THREE.Points(geometry, material);
    this.backgroundParticles = backgroundParticles;
    this.engine.scene.add(backgroundParticles);
  }

  private setupCallbacks(): void {
    // 设置更新回调
    this.engine.setUpdateCallback((deltaTime) => {
      // 手势追踪时平滑过渡相机参数
      if (this.handTrackingEnabled) {
        // 平滑过渡半径 (更快响应)
        const currentRadius = this.engine.camera.getRadius();
        const newRadius = currentRadius + (this.targetCameraRadius - currentRadius) * 0.1;
        this.engine.camera.setRadius(newRadius);

        // 平滑过渡旋转 (更快响应)
        const currentTheta = this.engine.camera.getTheta();
        const currentPhi = this.engine.camera.getPhi();
        this.engine.camera.setTheta(currentTheta + (this.targetTheta - currentTheta) * 0.15);
        this.engine.camera.setPhi(currentPhi + (this.targetPhi - currentPhi) * 0.15);
      }

      if (!this.isPaused) {
        this.particleSystem.update(deltaTime, this.currentInteraction);
        this.innerRingSystem.update(deltaTime, this.currentInteraction);
        this.outerRingSystem.update(deltaTime, this.currentInteraction);

        // 呼吸脉动 — 同步辉光 Sprite 缩放
        this.sphereGlow.scale.set(25, 25, 1);
        this.centerHighlight.scale.set(8, 8, 1);
      }
    });

    // 设置交互回调
    this.inputManager.setOnInteraction((data) => {
      this.currentInteraction = data;
    });

    // 设置旋转回调
    this.inputManager.setOnRotate((deltaX, deltaY) => {
      this.engine.camera.rotate(deltaX * 0.005, deltaY * 0.005);
    });

    // 设置缩放回调
    this.inputManager.setOnZoom((delta) => {
      this.engine.camera.zoom(delta);
    });

    // 设置风格变更回调
    this.styleManager.setOnStyleChange((style) => {
      this.particleSystem.setColors(style.colors.particles.sphere);
      this.innerRingSystem.setColors(style.colors.particles.ring);
      this.outerRingSystem.setColors(style.colors.particles.ring);
      this.engine.scene.setBackground(style.colors.background);
      this.engine.setBloomIntensity(style.bloom.intensity, style.bloom.threshold);

      // 更新背景粒子颜色
      this.updateBackgroundParticlesColors(style.colors.particles.background);

      // 更新光晕颜色
      this.updateGlowColors(style.colors.primary, style.colors.accent);
    });

    // 设置 UI 状态变更回调
    this.uiManager.setOnStateChange((state) => {
      this.handleStateChange(state);
    });

    // 监听自定义事件
    window.addEventListener('togglePause', () => {
      this.isPaused = !this.isPaused;
    });

    window.addEventListener('resetCamera', () => {
      this.engine.camera.reset();
    });

    window.addEventListener('centerCamera', () => {
      this.engine.camera.animateTo(30, 0, Math.PI / 4, 800);
    });

    window.addEventListener('toggleFullscreen', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen();
      } else {
        document.exitFullscreen();
      }
    });

    window.addEventListener('switchStyle', ((e: CustomEvent) => {
      const styleNames = this.styleManager.getStyleNames();
      const index = e.detail;
      if (index >= 0 && index < styleNames.length) {
        this.styleManager.setStyle(styleNames[index]);
      }
    }) as EventListener);

    // FPS 更新
    setInterval(() => {
      this.uiManager.updateFPS(this.engine.getFPS());
    }, 500);

    // 手势追踪切换事件
    window.addEventListener('toggleHandTracking', () => {
      this.toggleHandTracking();
    });

    // 鼠标交互切换事件
    window.addEventListener('toggleMouseInteraction', ((e: CustomEvent) => {
      this.inputManager.setMouseInteractionEnabled(e.detail);
    }) as EventListener);
  }

  private async toggleHandTracking(): Promise<void> {
    if (this.handTrackingEnabled) {
      // 停止手势追踪
      this.handTracker.stop();
      this.handTrackingEnabled = false;
      this.handCanvas.style.display = 'none';
      this.uiManager.showToast({ type: 'info', message: '手势追踪已关闭' });
    } else {
      // 启动手势追踪
      this.uiManager.showToast({ type: 'info', message: '正在启动摄像头...' });
      const success = await this.handTracker.start(this.handCanvas);
      if (success) {
        this.handTrackingEnabled = true;
        this.handCanvas.style.display = 'block';
        this.uiManager.showToast({ type: 'success', message: '手势追踪已开启 - 用手靠近粒子球交互' });
      } else {
        this.uiManager.showToast({ type: 'error', message: '无法访问摄像头，请检查权限' });
      }
    }
  }

  private onHandTracking(results: HandTrackingResult[]): void {
    if (results.length === 0) {
      this.currentInteraction = { position: null, force: 0, type: 'attract' };
      this.prevHandPosition = null;
      return;
    }

    // 只处理第一只手 (单手模式)
    const primaryHand = results[0];
    if (primaryHand && primaryHand.indexFingerTip) {
      this.processPrimaryHand(primaryHand);
    }
  }

  private processPrimaryHand(hand: HandTrackingResult): void {
    const fingerTip = hand.indexFingerTip!;

    // 使用 z 坐标控制相机缩放
    const depth = fingerTip.z;

    // 平滑处理深度值
    this.handDepthHistory.push(depth);
    if (this.handDepthHistory.length > 5) {
      this.handDepthHistory.shift();
    }
    const smoothDepth = this.handDepthHistory.reduce((a, b) => a + b, 0) / this.handDepthHistory.length;

    // 映射深度到相机半径
    this.targetCameraRadius = 35 - smoothDepth * 120;
    this.targetCameraRadius = Math.max(10, Math.min(80, this.targetCameraRadius));

    // 镜像 x 坐标
    const normalizedX = 1 - fingerTip.x;
    const normalizedY = fingerTip.y;

    // 根据手部移动旋转场景
    if (this.prevHandPosition) {
      const deltaX = normalizedX - this.prevHandPosition.x;
      const deltaY = normalizedY - this.prevHandPosition.y;
      this.targetTheta -= deltaX * 5;
      this.targetPhi += deltaY * 3;
    }

    this.prevHandPosition = { x: normalizedX, y: normalizedY };

    // 映射到 3D 空间
    const worldX = (normalizedX - 0.5) * 60;
    const worldY = -(normalizedY - 0.5) * 40;

    // 根据手势状态决定交互类型
    const interactionType = hand.isGrabbing ? 'repel' : 'attract';
    const force = hand.isGrabbing ? 80 : 50;

    this.currentInteraction = {
      position: new THREE.Vector3(worldX, worldY, 0),
      force: force,
      type: interactionType,
    };
  }

  private handleStateChange(state: Partial<AppState>): void {
    if (state.interactionMode !== undefined) {
      this.inputManager.setInteractionMode(state.interactionMode);
    }

    if (state.interactionForce !== undefined) {
      this.inputManager.setInteractionForce(state.interactionForce);
    }

    if (state.autoRotate !== undefined) {
      this.engine.camera.setAutoRotate(state.autoRotate);
    }

    if (state.autoRotateSpeed !== undefined) {
      this.engine.camera.setAutoRotate(true, state.autoRotateSpeed);
    }

    if (state.emitterType !== undefined) {
      if (state.emitterType === 'sphere') {
        this.particleSystem.setVisible(true);
      } else {
        this.particleSystem.setVisible(false);
      }
    }

    if (state.particleCount !== undefined) {
      this.uiManager.showToast({ type: 'info', message: `粒子数: ${state.particleCount.toLocaleString()} (重启生效)` });
    }
  }

  private updateBackgroundParticlesColors(colors: THREE.Color[]): void {
    if (!this.backgroundParticles) return;

    const geometry = this.backgroundParticles.geometry;
    const colorAttr = geometry.getAttribute('color') as THREE.BufferAttribute;
    const count = colorAttr.count;

    for (let i = 0; i < count; i++) {
      const i4 = i * 4;
      const color = colors[Math.floor(Math.random() * colors.length)];
      colorAttr.array[i4] = color.r;
      colorAttr.array[i4 + 1] = color.g;
      colorAttr.array[i4 + 2] = color.b;
    }

    colorAttr.needsUpdate = true;
  }

  private updateGlowColors(primary: THREE.Color, accent: THREE.Color): void {
    // 更新球体光晕颜色
    if (this.sphereGlow?.material) {
      const material = this.sphereGlow.material as THREE.SpriteMaterial;
      if (material.map) {
        // 重新创建光晕纹理
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 512;
        const ctx = canvas.getContext('2d')!;
        ctx.clearRect(0, 0, 512, 512);

        const r = Math.floor(primary.r * 255);
        const g = Math.floor(primary.g * 255);
        const b = Math.floor(primary.b * 255);

        const gradient = ctx.createRadialGradient(256, 256, 0, 256, 256, 256);
        gradient.addColorStop(0, `rgba(${r}, ${g}, ${b}, 1)`);
        gradient.addColorStop(0.2, `rgba(${r}, ${g}, ${b}, 0.8)`);
        gradient.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, 0.3)`);
        gradient.addColorStop(0.8, `rgba(${r}, ${g}, ${b}, 0.1)`);
        gradient.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 512, 512);

        material.map.dispose();
        material.map = new THREE.CanvasTexture(canvas);
        material.needsUpdate = true;
      }
    }

    // 更新中心高光颜色
    if (this.centerHighlight?.material) {
      const material = this.centerHighlight.material as THREE.SpriteMaterial;
      if (material.map) {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d')!;
        ctx.clearRect(0, 0, 256, 256);

        const ar = Math.floor(accent.r * 255);
        const ag = Math.floor(accent.g * 255);
        const ab = Math.floor(accent.b * 255);

        const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 80);
        gradient.addColorStop(0, `rgba(255, 255, 255, 1)`);
        gradient.addColorStop(0.2, `rgba(255, 255, 255, 0.9)`);
        gradient.addColorStop(0.5, `rgba(${ar}, ${ag}, ${ab}, 0.5)`);
        gradient.addColorStop(0.8, `rgba(${ar}, ${ag}, ${ab}, 0.2)`);
        gradient.addColorStop(1, `rgba(${ar}, ${ag}, ${ab}, 0)`);

        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 256, 256);

        material.map.dispose();
        material.map = new THREE.CanvasTexture(canvas);
        material.needsUpdate = true;
      }
    }
  }

  private hideLoading(): void {
    const loading = document.getElementById('loading');
    const loadingBar = document.getElementById('loadingBar');
    const loadingStatus = document.getElementById('loadingStatus');

    if (loadingBar) {
      loadingBar.style.width = '100%';
    }

    if (loadingStatus) {
      loadingStatus.textContent = '加载完成';
    }

    setTimeout(() => {
      if (loading) {
        loading.classList.add('hidden');
      }
    }, 500);
  }

  dispose(): void {
    // 核心系统
    this.engine.dispose();
    this.inputManager.dispose();
    this.uiManager.dispose();

    // 粒子系统
    this.particleSystem.dispose();
    this.innerRingSystem.dispose();
    this.outerRingSystem.dispose();

    // 背景粒子
    if (this.backgroundParticles) {
      this.backgroundParticles.geometry.dispose();
      (this.backgroundParticles.material as THREE.ShaderMaterial).dispose();
    }

    // 光晕和高光 Sprite
    [this.sphereGlow, this.centerHighlight].forEach(sprite => {
      if (sprite) {
        const mat = sprite.material as THREE.SpriteMaterial;
        if (mat.map) mat.map.dispose();
        mat.dispose();
      }
    });

    // 手势追踪 canvas
    if (this.handCanvas) {
      this.handCanvas.remove();
    }

    // 停止手势追踪
    if (this.handTracker) {
      this.handTracker.dispose();
    }
  }
}

// 启动应用
window.addEventListener('DOMContentLoaded', () => {
  // 模拟加载进度
  const loadingBar = document.getElementById('loadingBar');
  const loadingStatus = document.getElementById('loadingStatus');

  let progress = 0;
  const loadInterval = setInterval(() => {
    progress += Math.random() * 30;
    if (progress > 100) progress = 100;

    if (loadingBar) {
      loadingBar.style.width = `${progress}%`;
    }

    if (loadingStatus) {
      if (progress < 30) {
        loadingStatus.textContent = '初始化 WebGL...';
      } else if (progress < 60) {
        loadingStatus.textContent = '加载粒子纹理...';
      } else if (progress < 90) {
        loadingStatus.textContent = '创建粒子系统...';
      } else {
        loadingStatus.textContent = '准备就绪';
      }
    }

    if (progress >= 100) {
      clearInterval(loadInterval);
      // 启动应用
      new ParticleDreamscape();
    }
  }, 100);
});
