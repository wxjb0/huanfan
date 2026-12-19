import * as THREE from 'three';
import { Engine } from './core/Engine';
import { ParticleSystem } from './particles/ParticleSystem';
import { InputManager } from './interaction/InputManager';
import { HandTracker, HandTrackingResult } from './interaction/HandTracker';
import { ThemeManager } from './utils/ThemeManager';
import { UIManager } from './ui/UIManager';
import { ParticleConfig, InteractionData, AppState } from './types';
import { giftConfig } from './config/GiftConfig';
import { starMoments } from './config/StarMoments';
import { CosmicAudio } from './audio/CosmicAudio';
import { showGiftIntro } from './ui/GiftIntro';
import { MeteorSystem } from './effects/MeteorSystem';
import { showGiftWish } from './ui/GiftWish';
import { bindStarGesture, GiftStarTrails } from './ui/GiftStarTrails';
import { FinaleNameSystem } from './effects/FinaleNameSystem';
import {
  hideFinaleCaption,
  hideGiftHint,
  showFinaleCaption,
  showGiftHint,
} from './ui/GiftHint';

const EXPLOSION_LIGHT_MAX_OPACITY = 0.42;
const EXPLOSION_LIGHT_MAX_SCALE = 16;
const EXPLOSION_LIGHT_DURATION = 0.9;

// 主应用类
class ParticleDreamscape {
  private engine: Engine;
  private particleSystem!: ParticleSystem;
  private innerRingSystem!: ParticleSystem;
  private outerRingSystem!: ParticleSystem;
  private centerCoreSystem!: ParticleSystem;
  private inputManager!: InputManager;
  private handTracker!: HandTracker;
  private themeManager: ThemeManager;
  private uiManager: UIManager;

  // 时间追踪
  private elapsedTime: number = 0;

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
  private explosionLight!: THREE.Sprite; // 爆发光效
  private explosionLightStartedAt: number | null = null;
  private canvas!: HTMLCanvasElement;
  private sphereGlowSprite!: THREE.Sprite;
  private meteorSystem!: MeteorSystem;
  private finaleNameSystem!: FinaleNameSystem;
  private interactiveMeteorReady: boolean = false;
  private interactiveMeteorCount: number = 0;
  private nextMeteorTimer: number | null = null;
  private openingMeteorTimer: number | null = null;
  private giftMessageTimer: number | null = null;
  private finaleTimer: number | null = null;
  private finaleQuietTimer: number | null = null;
  private finaleSequenceActive: boolean = false;
  private readonly starTrails = new GiftStarTrails();
  private readonly sound?: CosmicAudio;
  private readonly sphereTint = new THREE.Color();
  private readonly ringTint = new THREE.Color();
  private readonly targetSphereTint = new THREE.Color();
  private readonly targetRingTint = new THREE.Color();
  private tintStrength = 0;
  private tintActive = false;
  private readonly canvasGestures = new AbortController();
  private hintGestures?: AbortController;
  private readyStar?: HTMLButtonElement;
  private cameraAutoRotateEnabled: boolean = true;
  private currentCameraRotateSpeed: number = 0.5;
  private finaleRestoreRotateSpeed: number = 0.5;
  private cameraSpeedAnimationFrame: number | null = null;

  constructor() {
    // 获取 canvas
    this.canvas = document.getElementById('canvas') as HTMLCanvasElement;
    if (!this.canvas) {
      throw new Error('Canvas element not found');
    }

    // 初始化引擎
    this.engine = new Engine(this.canvas);

    // 初始化主题管理器
    this.themeManager = new ThemeManager();

    // 初始化 UI 管理器
    const controlsParam = giftConfig.giftMode.controlsQueryParam;
    const showControls = !giftConfig.giftMode.enabled
      || new URLSearchParams(window.location.search).get(controlsParam) === '1';
    this.uiManager = new UIManager(this.themeManager, showControls);
    if (!showControls) this.sound = new CosmicAudio();

    // 初始化粒子系统
    this.initParticleSystem();
    this.meteorSystem = new MeteorSystem(this.engine.scene.scene, this.engine.camera.camera);
    this.finaleNameSystem = new FinaleNameSystem(
      this.engine.scene.scene,
      this.engine.camera.camera
    );

    // 初始化输入管理器
    this.inputManager = new InputManager(
      this.canvas,
      this.engine.camera.camera,
      this.particleSystem.mesh,
      showControls ? undefined : () => this.catchReadyMeteor()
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

    // 应用初始主题的 bloom 参数
    const initialTheme = this.themeManager.getCurrentTheme();
    this.engine.setBloomIntensity(initialTheme.bloom.intensity, initialTheme.bloom.threshold);

    // 开始渲染
    this.engine.start();

    // 隐藏加载动画
    this.hideLoading();
  }

  private initParticleSystem(): void {
    // 恒星球体 - 橙红色渐变，更有星球感
    const sphereConfig: ParticleConfig = {
      count: 18000,
      emitterType: 'sphere',
      sphereRadius: 7,
      ringRadius: 11,
      ringWidth: 3,
      ringAngle: Math.PI / 5,
      gravity: 0,
      friction: 0.97,
      returnForce: 10,
      returnSpeed: 0.03,
      interactionRadius: 40,
      interactionForce: 120,
    };

    this.particleSystem = new ParticleSystem(sphereConfig);
    // NormalBlending - 饱满明亮的金色粒子球
    this.particleSystem.setColors([
      new THREE.Color(0xffcc66),
      new THREE.Color(0xffaa44),
      new THREE.Color(0xff9933),
      new THREE.Color(0xffdd88),
    ]);
    this.engine.scene.add(this.particleSystem.mesh);

    // 中心亮核 - 250个粒子组成有机亮点
    const coreConfig: ParticleConfig = {
      count: 250,
      emitterType: 'sphere',
      sphereRadius: 1.5,
      ringRadius: 11,
      ringWidth: 3,
      ringAngle: Math.PI / 5,
      gravity: 0,
      friction: 0.97,
      returnForce: 10,
      returnSpeed: 0.04,
      interactionRadius: 40,
      interactionForce: 120,
    };
    this.centerCoreSystem = new ParticleSystem(coreConfig);
    this.centerCoreSystem.setColors([
      new THREE.Color(0xffffff),
      new THREE.Color(0xffeedd),
      new THREE.Color(0xffddbb),
    ]);
    this.engine.scene.add(this.centerCoreSystem.mesh);

    // 内环 - 亮白色，紧密围绕球体
    const innerRingConfig: ParticleConfig = {
      count: 12000,
      emitterType: 'ring',
      sphereRadius: 7,
      ringRadius: 11,
      ringWidth: 4,
      ringAngle: Math.PI / 5,
      gravity: 0,
      friction: 0.97,
      returnForce: 10,
      returnSpeed: 0.03,
      interactionRadius: 40,
      interactionForce: 120,
    };

    this.innerRingSystem = new ParticleSystem(innerRingConfig, THREE.AdditiveBlending);
    this.innerRingSystem.setColors([
      new THREE.Color(0xddeeff),
      new THREE.Color(0xccddff),
      new THREE.Color(0xbbccff),
    ]);
    this.engine.scene.add(this.innerRingSystem.mesh);

    // 外环 - 银灰色尘埃盘
    const outerRingConfig: ParticleConfig = {
      count: 25000,
      emitterType: 'ring',
      sphereRadius: 7,
      ringRadius: 22,
      ringWidth: 16,
      ringAngle: Math.PI / 5,
      gravity: 0,
      friction: 0.97,
      returnForce: 10,
      returnSpeed: 0.03,
      interactionRadius: 40,
      interactionForce: 120,
    };

    this.outerRingSystem = new ParticleSystem(outerRingConfig, THREE.NormalBlending);
    this.outerRingSystem.setColors([
      new THREE.Color(0xaaaaaa),
      new THREE.Color(0x999999),
      new THREE.Color(0x888888),
    ]);
    this.engine.scene.add(this.outerRingSystem.mesh);

    // 创建球体光晕
    this.createSphereGlow();

    // 创建超新星爆发光效（初始隐藏）
    this.createExplosionLight();

    // 创建背景粒子
    this.createBackgroundParticles();
  }

  private createSphereGlow(): void {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.clearRect(0, 0, 512, 512);

    // 以白色纹理承载亮度，方便随祝福切换光晕颜色。
    const gradient = ctx.createRadialGradient(256, 256, 0, 256, 256, 256);
    gradient.addColorStop(0, 'white');
    gradient.addColorStop(0.2, 'rgba(255, 255, 255, 0.8)');
    gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.3)');
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 512, 512);

    const texture = new THREE.CanvasTexture(canvas);
    const material = new THREE.SpriteMaterial({
      map: texture,
      color: 0xff9632,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    });

    const sprite = new THREE.Sprite(material);
    sprite.scale.set(18, 18, 1);
    sprite.renderOrder = -1;
    this.engine.scene.add(sprite);
    this.sphereGlowSprite = sprite;
  }

  private createExplosionLight(): void {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 512, 512);

    // 超新星爆发光效 - 白色中心，向外渐变为蓝色
    const gradient = ctx.createRadialGradient(256, 256, 0, 256, 256, 256);
    gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    gradient.addColorStop(0.1, 'rgba(200, 220, 255, 0.9)');
    gradient.addColorStop(0.3, 'rgba(100, 150, 255, 0.5)');
    gradient.addColorStop(0.6, 'rgba(50, 80, 200, 0.2)');
    gradient.addColorStop(1, 'rgba(20, 30, 100, 0)');

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 512, 512);

    const texture = new THREE.CanvasTexture(canvas);
    const material = new THREE.SpriteMaterial({
      map: texture,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });

    this.explosionLight = new THREE.Sprite(material);
    this.explosionLight.scale.set(0, 0, 0);
    this.explosionLight.renderOrder = 2;
    this.engine.scene.add(this.explosionLight);
  }

  private triggerExplosion(screenX: number, screenY: number): void {
    // 将屏幕坐标转换为 3D 世界坐标（在 z=0 平面上）
    const mouse = new THREE.Vector2(
      (screenX / window.innerWidth) * 2 - 1,
      -(screenY / window.innerHeight) * 2 + 1
    );

    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(mouse, this.engine.camera.camera);

    // 与 z=0 平面求交
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const intersection = new THREE.Vector3();
    raycaster.ray.intersectPlane(plane, intersection);

    if (!intersection) return;

    // 触发爆发
    const now = this.elapsedTime;
    this.currentInteraction = {
      ...this.currentInteraction,
      explosionTime: now,
      explosionPos: intersection.clone(),
      explosionForce: 250,
    };

    // 爆发光效动画
    this.explosionLight.position.copy(intersection);
    this.explosionLight.material.opacity = EXPLOSION_LIGHT_MAX_OPACITY;
    this.explosionLight.scale.setScalar(1);

    this.explosionLightStartedAt = now;
  }

  private updateExplosionLight(): void {
    if (this.explosionLightStartedAt === null) return;

    const progress = Math.min(
      (this.elapsedTime - this.explosionLightStartedAt) / EXPLOSION_LIGHT_DURATION,
      1
    );
    this.explosionLight.material.opacity = EXPLOSION_LIGHT_MAX_OPACITY * (1 - progress) ** 2;
    this.explosionLight.scale.setScalar(THREE.MathUtils.lerp(1, EXPLOSION_LIGHT_MAX_SCALE, progress));
    if (progress === 1) {
      this.explosionLightStartedAt = null;
      this.explosionLight.scale.setScalar(0);
    }
  }

  private createBackgroundParticles(): void {
    const count = 12000;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 4);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count); // 每个粒子的运动相位

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const i4 = i * 4;

      // 随机分布在较大范围内
      positions[i3] = (Math.random() - 0.5) * 500;
      positions[i3 + 1] = (Math.random() - 0.5) * 500;
      positions[i3 + 2] = (Math.random() - 0.5) * 500;

      // 运动相位 - 每个粒子不同的运动节奏
      phases[i] = Math.random() * Math.PI * 2;

      // 星尘 - 暗淡低调，不抢球体风头
      const colorType = Math.random();
      if (colorType < 0.6) {
        // 暗白星尘
        colors[i4] = 0.3 + Math.random() * 0.15;
        colors[i4 + 1] = 0.3 + Math.random() * 0.15;
        colors[i4 + 2] = 0.3 + Math.random() * 0.15;
      } else if (colorType < 0.8) {
        // 暗蓝星尘
        colors[i4] = 0.2 + Math.random() * 0.1;
        colors[i4 + 1] = 0.25 + Math.random() * 0.1;
        colors[i4 + 2] = 0.4 + Math.random() * 0.1;
      } else {
        // 暗黄星尘
        colors[i4] = 0.4 + Math.random() * 0.1;
        colors[i4 + 1] = 0.3 + Math.random() * 0.1;
        colors[i4 + 2] = 0.15 + Math.random() * 0.1;
      }
      colors[i4 + 3] = 0.15 + Math.random() * 0.25;

      sizes[i] = 0.15 + Math.random() * 0.5;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 4));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('phase', new THREE.BufferAttribute(phases, 1));

    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: `
        attribute float size;
        attribute float phase;
        attribute vec4 color;
        uniform float uTime;
        varying vec4 vColor;
        varying float vTwinkle;

        void main() {
          vColor = color;

          // 闪烁效果 - 星尘在夜空中闪烁
          float twinkle = sin(uTime * 1.2 + phase * 10.0) * 0.5 + 0.5;
          twinkle = pow(twinkle, 4.0); // 更尖锐、更稀疏的闪烁
          vTwinkle = twinkle;

          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          float sizeMult = 1.0 + twinkle * 0.6;
          gl_PointSize = size * sizeMult * (200.0 / -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying vec4 vColor;
        varying float vTwinkle;

        void main() {
          float dist = length(gl_PointCoord - vec2(0.5));
          if (dist > 0.5) discard;
          float alpha = 1.0 - dist * 2.0;

          // 闪烁时更亮
          float brightness = 1.0 + vTwinkle * 1.2;

          gl_FragColor = vec4(vColor.rgb * brightness, vColor.a * alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // 保存引用以便更新 uTime
    this.backgroundMaterial = material;
    const backgroundParticles = new THREE.Points(geometry, material);
    this.engine.scene.add(backgroundParticles);
  }

  private backgroundMaterial!: THREE.ShaderMaterial;

  private changeSky(index: number): void {
    const moment = starMoments[index % starMoments.length];
    this.targetSphereTint.setHex(moment.sphere);
    this.targetRingTint.setHex(moment.ring);
    if (!this.tintActive) {
      this.sphereTint.copy(this.targetSphereTint);
      this.ringTint.copy(this.targetRingTint);
    }
    this.tintActive = true;
  }

  private updateSky(delta: number): void {
    if (!this.tintActive) return;
    const step = 1 - Math.exp(-2.2 * delta);
    this.tintStrength = THREE.MathUtils.lerp(this.tintStrength, .94, step);
    this.sphereTint.lerp(this.targetSphereTint, step);
    this.ringTint.lerp(this.targetRingTint, step);
    this.particleSystem.setGiftTint(this.sphereTint, this.tintStrength);
    this.innerRingSystem.setGiftTint(this.ringTint, this.tintStrength);
    this.outerRingSystem.setGiftTint(this.ringTint, this.tintStrength);
    this.sphereGlowSprite.material.color.lerp(this.sphereTint, step);
  }

  private setupCallbacks(): void {
    // 设置更新回调
    this.engine.setUpdateCallback((deltaTime) => {
      // 累计时间
      this.elapsedTime += deltaTime;
      this.updateExplosionLight();
      this.updateSky(deltaTime);
      this.meteorSystem.update(deltaTime);
      this.finaleNameSystem.update(deltaTime);

      // 手势追踪时平滑过渡相机参数
      if (this.handTrackingEnabled) {
        // 平滑过渡半径
        const currentRadius = this.engine.camera.getRadius();
        const newRadius = currentRadius + (this.targetCameraRadius - currentRadius) * 0.08;
        this.engine.camera.setRadius(newRadius);

        // 平滑过渡旋转
        const currentTheta = this.engine.camera.getTheta();
        const currentPhi = this.engine.camera.getPhi();
        this.engine.camera.setTheta(currentTheta + (this.targetTheta - currentTheta) * 0.1);
        this.engine.camera.setPhi(currentPhi + (this.targetPhi - currentPhi) * 0.1);
      }

      if (!this.isPaused) {
        this.particleSystem.update(deltaTime, this.currentInteraction);
        this.innerRingSystem.update(deltaTime, this.currentInteraction);
        this.outerRingSystem.update(deltaTime, this.currentInteraction);
        this.centerCoreSystem.update(deltaTime, this.currentInteraction);

        // 更新背景粒子时间
        if (this.backgroundMaterial) {
          this.backgroundMaterial.uniforms.uTime.value = this.elapsedTime;
        }

        // 球体辉光 Sprite 呼吸
        const t = this.elapsedTime;
        const glowPulse = Math.sin(t * 0.8) * 0.15 + 1.0;
        this.sphereGlowSprite.scale.set(18 * glowPulse, 18 * glowPulse, 1);
        this.sphereGlowSprite.material.opacity = 0.3 + Math.sin(t * 0.6) * 0.08;
      }
    });

    // 设置交互回调
    this.inputManager.setOnInteraction((data) => {
      this.currentInteraction = data;
    });

    // 设置旋转回调
    this.inputManager.setOnRotate((deltaX, deltaY) => {
      if (this.shouldBlockFinaleInteraction()) return;
      this.engine.camera.rotate(deltaX * 0.005, deltaY * 0.005);
    });

    // 设置缩放回调
    this.inputManager.setOnZoom((delta) => {
      if (this.shouldBlockFinaleInteraction()) return;
      this.engine.camera.zoom(delta);
    });

    // 设置主题变更回调
    this.themeManager.setOnThemeChange((theme) => {
      this.tintActive = false;
      this.tintStrength = 0;
      this.particleSystem.setGiftTint(this.sphereTint, 0);
      this.innerRingSystem.setGiftTint(this.ringTint, 0);
      this.outerRingSystem.setGiftTint(this.ringTint, 0);
      this.sphereGlowSprite.material.color.copy(theme.colors.primary);
      this.particleSystem.setColors(theme.colors.particles.sphere);
      this.innerRingSystem.setColors(theme.colors.particles.ring);
      this.outerRingSystem.setColors(theme.colors.particles.ring);
      this.engine.scene.setBackground(theme.colors.background);
      this.engine.setBloomIntensity(theme.bloom.intensity, theme.bloom.threshold);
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

    window.addEventListener('switchTheme', ((e: CustomEvent) => {
      const themeNames = this.themeManager.getThemeNames();
      const index = e.detail;
      if (index >= 0 && index < themeNames.length) {
        this.themeManager.transitionTo(themeNames[index]);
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

    // 空白处轻点接星，拖动仍由相机处理。
    this.canvas.style.touchAction = 'none';
    bindStarGesture(this.canvas, this.canvasGestures.signal, (x, y) => {
      if (this.shouldBlockFinaleInteraction()) return;
      this.triggerExplosion(x, y);
      this.tryTriggerGiftMeteor(x, y);
    });
  }

  private tryTriggerGiftMeteor(screenX: number, screenY: number): void {
    const config = giftConfig.interactiveMeteor;
    if (!this.interactiveMeteorReady || !config.enabled) return;
    if (this.interactiveMeteorCount >= config.maxTriggers || config.messages.length === 0) return;

    const pointerX = (screenX / window.innerWidth) * 2 - 1;
    const pointerY = -(screenY / window.innerHeight) * 2 + 1;
    const started = this.meteorSystem.play(config, {
      interactive: true,
      pointerX,
      pointerY,
    });
    if (!started) return;

    this.interactiveMeteorReady = false;
    this.changeSky(this.interactiveMeteorCount);
    this.sound?.catchStar(this.interactiveMeteorCount);
    this.starTrails.collect(screenX, screenY);
    this.hintGestures?.abort();
    this.readyStar = undefined;
    hideGiftHint();
    const message = config.messages[this.interactiveMeteorCount % config.messages.length];
    this.interactiveMeteorCount += 1;
    const shouldStartFinale = giftConfig.finale.enabled
      && this.interactiveMeteorCount >= giftConfig.finale.triggerAfter;
    if (shouldStartFinale) {
      this.finaleSequenceActive = true;
      this.canvas.style.cursor = '';
    }
    const destinationX = screenX > window.innerWidth / 2
      ? window.innerWidth * 0.28
      : window.innerWidth * 0.72;
    const destinationY = THREE.MathUtils.clamp(
      screenY - window.innerHeight * 0.08,
      window.innerHeight * 0.24,
      window.innerHeight * 0.72
    );
    this.giftMessageTimer = window.setTimeout(() => {
      showGiftWish(message, destinationX, destinationY, config.messageDuration);
      this.giftMessageTimer = null;
    }, config.messageDelay);
    if (shouldStartFinale) {
      this.finaleTimer = window.setTimeout(() => {
        this.finaleTimer = null;
        this.beginFinaleQuietMoment();
      }, config.messageDelay + config.messageDuration);
    } else if (this.interactiveMeteorCount < config.maxTriggers) {
      this.nextMeteorTimer = window.setTimeout(() => {
        this.nextMeteorTimer = null;
        this.enableGiftInteraction();
      }, Math.max(config.cooldown, config.messageDelay + config.messageDuration));
    }
  }

  private beginFinaleQuietMoment(): void {
    this.starTrails.brighten();
    const config = giftConfig.finale;
    this.finaleRestoreRotateSpeed = this.currentCameraRotateSpeed;
    this.animateCameraRotateSpeed(
      config.quietRotateSpeed,
      Math.min(1200, config.delayAfterWish)
    );
    this.finaleQuietTimer = window.setTimeout(() => {
      this.finaleQuietTimer = null;
      this.startFinale();
    }, config.delayAfterWish);
  }

  private startFinale(): void {
    const config = giftConfig.finale;
    hideGiftHint();
    const started = this.finaleNameSystem.gather(
      giftConfig.recipient,
      config,
      this.starTrails.paths,
      {
        onGathered: () => {
          this.sound?.finale();
          const signOff = giftConfig.date
            ? `—— ${giftConfig.sender} · ${giftConfig.date}`
            : `—— ${giftConfig.sender}`;
          showFinaleCaption(config.title, signOff, giftConfig.recipient, config.letter);
        },
      }
    );
    if (started) {
      this.changeSky(0);
      this.starTrails.gather();
      return;
    }

    this.finaleSequenceActive = false;
    this.interactiveMeteorCount -= 1;
    this.starTrails.undoLast();
    this.animateCameraRotateSpeed(this.finaleRestoreRotateSpeed, 900);
    this.enableGiftInteraction();
  }

  private shouldBlockFinaleInteraction(): boolean {
    return this.finaleSequenceActive || this.finaleNameSystem.isActive();
  }

  private enableGiftInteraction(): void {
    if (!giftConfig.interactiveMeteor.enabled || !giftConfig.interactiveMeteor.messages.length) return;
    this.finaleSequenceActive = false;
    this.interactiveMeteorReady = true;
    this.readyStar = showGiftHint(giftConfig.finale.interactionHint, this.interactiveMeteorCount, () => this.catchReadyMeteor());
    this.hintGestures = new AbortController();
    bindStarGesture(this.readyStar, this.hintGestures.signal,
      (x, y) => this.tryTriggerGiftMeteor(x, y), points => {
        this.starTrails.draw(points);
        if (points.length > 1) this.sound?.trail(this.interactiveMeteorCount, points[points.length - 1].speed);
      });
  }

  private catchReadyMeteor(): void {
    if (!this.readyStar) return;
    const box = this.readyStar.getBoundingClientRect();
    this.tryTriggerGiftMeteor(box.left + box.width / 2, box.top + box.height / 2);
  }

  private animateCameraRotateSpeed(targetSpeed: number, duration: number): void {
    if (this.cameraSpeedAnimationFrame !== null) {
      window.cancelAnimationFrame(this.cameraSpeedAnimationFrame);
    }
    const startSpeed = this.currentCameraRotateSpeed;
    const startTime = performance.now();
    const animate = (now: number) => {
      const progress = Math.min((now - startTime) / Math.max(duration, 1), 1);
      const eased = progress * progress * (3 - 2 * progress);
      this.currentCameraRotateSpeed = THREE.MathUtils.lerp(startSpeed, targetSpeed, eased);
      this.engine.camera.setAutoRotate(
        this.cameraAutoRotateEnabled,
        this.currentCameraRotateSpeed
      );
      if (progress < 1) {
        this.cameraSpeedAnimationFrame = window.requestAnimationFrame(animate);
      } else {
        this.cameraSpeedAnimationFrame = null;
      }
    };
    this.cameraSpeedAnimationFrame = window.requestAnimationFrame(animate);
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

  private onHandTracking(result: HandTrackingResult): void {
    if (!result.detected || !result.indexFingerTip) {
      // 没有检测到手，停止交互
      this.currentInteraction = {
        position: null,
        force: 0,
        type: 'attract',
      };
      this.prevHandPosition = null;
      return;
    }

    const fingerTip = result.indexFingerTip;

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

    // 镜像 x 坐标 (摄像头是镜像的)
    const normalizedX = 1 - fingerTip.x;
    const normalizedY = fingerTip.y;

    // 根据手部移动旋转场景 (增大系数)
    if (this.prevHandPosition) {
      const deltaX = normalizedX - this.prevHandPosition.x;
      const deltaY = normalizedY - this.prevHandPosition.y;

      // 手向右移 → 场景顺时针旋转
      // 手向下移 → 相机俯仰调整
      this.targetTheta -= deltaX * 5;
      this.targetPhi += deltaY * 3;
    }

    // 保存当前位置
    this.prevHandPosition = { x: normalizedX, y: normalizedY };

    // 映射到 3D 空间
    const worldX = (normalizedX - 0.5) * 60;
    const worldY = -(normalizedY - 0.5) * 40;
    const worldZ = 0;

    // 根据手势状态决定交互类型
    const interactionType = result.isGrabbing ? 'repel' : 'attract';
    const force = result.isGrabbing ? 80 : 50;

    this.currentInteraction = {
      position: new THREE.Vector3(worldX, worldY, worldZ),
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
      this.cameraAutoRotateEnabled = state.autoRotate;
      this.engine.camera.setAutoRotate(state.autoRotate);
    }

    if (state.autoRotateSpeed !== undefined) {
      if (this.cameraSpeedAnimationFrame !== null) {
        window.cancelAnimationFrame(this.cameraSpeedAnimationFrame);
        this.cameraSpeedAnimationFrame = null;
      }
      this.cameraAutoRotateEnabled = true;
      this.currentCameraRotateSpeed = state.autoRotateSpeed;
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
      showGiftIntro(giftConfig, () => {
        if (!giftConfig.meteor.enabled) {
          this.enableGiftInteraction();
          return;
        }
        this.openingMeteorTimer = window.setTimeout(() => {
          this.openingMeteorTimer = null;
          const started = this.meteorSystem.play(giftConfig.meteor, {
            onComplete: () => {
              this.enableGiftInteraction();
            },
          });
          if (!started) this.enableGiftInteraction();
        }, giftConfig.meteor.delay);
      });
    }, 500);
  }

  dispose(): void {
    this.canvasGestures.abort();
    this.hintGestures?.abort();
    this.starTrails.dispose();
    this.sound?.dispose();
    if (this.nextMeteorTimer !== null) window.clearTimeout(this.nextMeteorTimer);
    if (this.openingMeteorTimer !== null) window.clearTimeout(this.openingMeteorTimer);
    if (this.giftMessageTimer !== null) window.clearTimeout(this.giftMessageTimer);
    if (this.finaleTimer !== null) window.clearTimeout(this.finaleTimer);
    if (this.finaleQuietTimer !== null) window.clearTimeout(this.finaleQuietTimer);
    if (this.cameraSpeedAnimationFrame !== null) {
      window.cancelAnimationFrame(this.cameraSpeedAnimationFrame);
    }
    hideGiftHint();
    hideFinaleCaption();
    this.engine.dispose();
    this.particleSystem.dispose();
    this.innerRingSystem.dispose();
    this.outerRingSystem.dispose();
    this.centerCoreSystem.dispose();
    this.meteorSystem.dispose();
    this.finaleNameSystem.dispose();
    this.inputManager.dispose();
    this.uiManager.dispose();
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
