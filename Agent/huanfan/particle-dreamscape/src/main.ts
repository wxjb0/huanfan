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

  // 🔥 火焰拖尾系统 (左手)
  private fireTrailParticles!: THREE.Points;
  private fireTrailGeometry!: THREE.BufferGeometry;
  private fireTrailVelocities!: Float32Array;
  private fireTrailAge: number[] = [];
  private firePosition: THREE.Vector3 = new THREE.Vector3(-20, 0, 0);

  // ❄️ 冰霜拖尾系统 (右手)
  private iceTrailParticles!: THREE.Points;
  private iceTrailGeometry!: THREE.BufferGeometry;
  private iceTrailVelocities!: Float32Array;
  private iceTrailAge: number[] = [];
  private icePosition: THREE.Vector3 = new THREE.Vector3(20, 0, 0);

  // 💥 碰撞效果
  private collisionParticles!: THREE.Points;
  private collisionGeometry!: THREE.BufferGeometry;
  private collisionVelocities!: Float32Array;
  private isColliding: boolean = false;
  private collisionTime: number = 0;

  // 第二颗星球 (土星风格)
  private secondPlanetSystem!: ParticleSystem;
  private secondInnerRingSystem!: ParticleSystem;
  private secondOuterRingSystem!: ParticleSystem;
  private secondPlanetGlow!: THREE.Sprite;
  private secondCenterHighlight!: THREE.Sprite;
  private secondPlanetPosition: THREE.Vector3 = new THREE.Vector3(50, 0, 0);
  private secondPlanetGroup!: THREE.Group;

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

  // 双手追踪
  private leftHandResult: HandTrackingResult | null = null;
  private rightHandResult: HandTrackingResult | null = null;
  private previousHandCount: number = 0;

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
    // 橙红色恒星颜色
    this.particleSystem.setColors([
      new THREE.Color(0xffaa44),
      new THREE.Color(0xff8833),
      new THREE.Color(0xff6622),
      new THREE.Color(0xffcc66),
    ]);
    this.engine.scene.add(this.particleSystem.mesh);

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

    this.innerRingSystem = new ParticleSystem(innerRingConfig, THREE.NormalBlending);
    this.innerRingSystem.setColors([
      new THREE.Color(0xdddddd),
      new THREE.Color(0xcccccc),
      new THREE.Color(0xbbbbdd),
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

    // 创建中心亮点
    this.createCenterHighlight();

    // 创建背景粒子
    this.createBackgroundParticles();

    // 创建第二颗星球
    this.createSecondPlanet();

    // 创建火焰拖尾系统
    this.createFireTrailSystem();

    // 创建冰霜拖尾系统
    this.createIceTrailSystem();

    // 创建碰撞效果
    this.createCollisionSystem();
  }

  private createSphereGlow(): void {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.clearRect(0, 0, 512, 512);

    // 恒星辉光 - 橙红色
    const gradient = ctx.createRadialGradient(256, 256, 0, 256, 256, 256);
    gradient.addColorStop(0, 'rgba(255, 200, 100, 1)');
    gradient.addColorStop(0.2, 'rgba(255, 150, 50, 0.8)');
    gradient.addColorStop(0.5, 'rgba(255, 100, 20, 0.3)');
    gradient.addColorStop(0.8, 'rgba(200, 60, 10, 0.1)');
    gradient.addColorStop(1, 'rgba(150, 30, 0, 0)');

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 512, 512);

    const texture = new THREE.CanvasTexture(canvas);
    const material = new THREE.SpriteMaterial({
      map: texture,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    });

    this.sphereGlow = new THREE.Sprite(material);
    this.sphereGlow.scale.set(25, 25, 1);
    this.sphereGlow.renderOrder = -1;
    this.engine.scene.add(this.sphereGlow);
  }

  private createCenterHighlight(): void {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 256);

    // 恒星核心 - 超亮白色中心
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
    this.centerHighlight.scale.set(6, 6, 1);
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

      // 多彩星尘 - 白色、淡蓝、淡黄
      const colorType = Math.random();
      if (colorType < 0.6) {
        // 白色星尘
        colors[i4] = 0.8 + Math.random() * 0.2;
        colors[i4 + 1] = 0.8 + Math.random() * 0.2;
        colors[i4 + 2] = 0.8 + Math.random() * 0.2;
      } else if (colorType < 0.8) {
        // 淡蓝色星尘
        colors[i4] = 0.6 + Math.random() * 0.2;
        colors[i4 + 1] = 0.7 + Math.random() * 0.2;
        colors[i4 + 2] = 0.9 + Math.random() * 0.1;
      } else {
        // 淡黄色星尘
        colors[i4] = 0.9 + Math.random() * 0.1;
        colors[i4 + 1] = 0.8 + Math.random() * 0.1;
        colors[i4 + 2] = 0.5 + Math.random() * 0.2;
      }
      colors[i4 + 3] = 0.4 + Math.random() * 0.4;

      sizes[i] = 0.2 + Math.random() * 0.8;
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
          if (dist > 0.5) discard;
          float alpha = 1.0 - dist * 2.0;
          gl_FragColor = vec4(vColor.rgb, vColor.a * alpha);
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

  private createSecondPlanet(): void {
    // 创建第二颗星球组 (土星风格)
    this.secondPlanetGroup = new THREE.Group();
    this.secondPlanetGroup.position.copy(this.secondPlanetPosition);

    // 行星本体 - 土星风格淡金色
    const planetConfig: ParticleConfig = {
      count: 12000,
      emitterType: 'sphere',
      sphereRadius: 5,
      ringRadius: 7,
      ringWidth: 2,
      ringAngle: Math.PI / 4,
      gravity: 0,
      friction: 0.97,
      returnForce: 10,
      returnSpeed: 0.03,
      interactionRadius: 30,
      interactionForce: 80,
    };

    this.secondPlanetSystem = new ParticleSystem(planetConfig);
    this.secondPlanetSystem.setColors([
      new THREE.Color(0xe8c878),
      new THREE.Color(0xd4a855),
      new THREE.Color(0xc49a45),
      new THREE.Color(0xb8883a),
    ]);
    this.secondPlanetGroup.add(this.secondPlanetSystem.mesh);

    // 内环 - 冰白色带蓝调
    const innerRingConfig: ParticleConfig = {
      count: 5000,
      emitterType: 'ring',
      sphereRadius: 5,
      ringRadius: 7,
      ringWidth: 3,
      ringAngle: Math.PI / 4,
      gravity: 0,
      friction: 0.97,
      returnForce: 10,
      returnSpeed: 0.03,
      interactionRadius: 30,
      interactionForce: 80,
    };

    this.secondInnerRingSystem = new ParticleSystem(innerRingConfig, THREE.NormalBlending);
    this.secondInnerRingSystem.setColors([
      new THREE.Color(0xdddddd),
      new THREE.Color(0xccddff),
      new THREE.Color(0xbbccdd),
    ]);
    this.secondPlanetGroup.add(this.secondInnerRingSystem.mesh);

    // 外环 - 多层次冰灰色
    const outerRingConfig: ParticleConfig = {
      count: 15000,
      emitterType: 'ring',
      sphereRadius: 5,
      ringRadius: 14,
      ringWidth: 10,
      ringAngle: Math.PI / 4,
      gravity: 0,
      friction: 0.97,
      returnForce: 10,
      returnSpeed: 0.03,
      interactionRadius: 30,
      interactionForce: 80,
    };

    this.secondOuterRingSystem = new ParticleSystem(outerRingConfig, THREE.NormalBlending);
    this.secondOuterRingSystem.setColors([
      new THREE.Color(0xbbbbcc),
      new THREE.Color(0xaaaabb),
      new THREE.Color(0x999aaa),
    ]);
    this.secondPlanetGroup.add(this.secondOuterRingSystem.mesh);

    // 辉光
    const glowCanvas = document.createElement('canvas');
    glowCanvas.width = 256;
    glowCanvas.height = 256;
    const glowCtx = glowCanvas.getContext('2d')!;
    glowCtx.clearRect(0, 0, 256, 256);

    const gradient = glowCtx.createRadialGradient(128, 128, 0, 128, 128, 128);
    gradient.addColorStop(0, 'rgba(232, 200, 120, 0.9)');
    gradient.addColorStop(0.3, 'rgba(212, 168, 85, 0.5)');
    gradient.addColorStop(0.7, 'rgba(196, 154, 69, 0.2)');
    gradient.addColorStop(1, 'rgba(184, 136, 58, 0)');

    glowCtx.fillStyle = gradient;
    glowCtx.fillRect(0, 0, 256, 256);

    const glowTexture = new THREE.CanvasTexture(glowCanvas);
    const glowMaterial = new THREE.SpriteMaterial({
      map: glowTexture,
      blending: THREE.AdditiveBlending,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    });

    this.secondPlanetGlow = new THREE.Sprite(glowMaterial);
    this.secondPlanetGlow.scale.set(25, 25, 1);
    this.secondPlanetGlow.renderOrder = -1;
    this.secondPlanetGroup.add(this.secondPlanetGlow);

    // 中心亮点
    const highlightCanvas = document.createElement('canvas');
    highlightCanvas.width = 128;
    highlightCanvas.height = 128;
    const highlightCtx = highlightCanvas.getContext('2d')!;
    highlightCtx.clearRect(0, 0, 128, 128);

    const highlightGradient = highlightCtx.createRadialGradient(64, 64, 0, 64, 64, 40);
    highlightGradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
    highlightGradient.addColorStop(0.3, 'rgba(255, 220, 180, 0.8)');
    highlightGradient.addColorStop(0.7, 'rgba(255, 180, 100, 0.3)');
    highlightGradient.addColorStop(1, 'rgba(200, 150, 80, 0)');

    highlightCtx.fillStyle = highlightGradient;
    highlightCtx.fillRect(0, 0, 128, 128);

    const highlightTexture = new THREE.CanvasTexture(highlightCanvas);
    const highlightMaterial = new THREE.SpriteMaterial({
      map: highlightTexture,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    });

    this.secondCenterHighlight = new THREE.Sprite(highlightMaterial);
    this.secondCenterHighlight.scale.set(3, 3, 1);
    this.secondCenterHighlight.renderOrder = 1;
    this.secondPlanetGroup.add(this.secondCenterHighlight);

    // 初始隐藏
    this.secondPlanetGroup.visible = false;

    this.engine.scene.add(this.secondPlanetGroup);
  }

  private createCollisionSystem(): void {
    // 💥 碰撞效果粒子系统
    const count = 3000;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 4);
    const sizes = new Float32Array(count);
    this.collisionVelocities = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = 0;
      positions[i * 3 + 1] = 0;
      positions[i * 3 + 2] = 0;

      // 白色/蒸汽颜色
      colors[i * 4] = 1.0;
      colors[i * 4 + 1] = 1.0;
      colors[i * 4 + 2] = 1.0;
      colors[i * 4 + 3] = 0.0; // 初始透明

      sizes[i] = 1.5 + Math.random() * 2.0;
    }

    this.collisionGeometry = new THREE.BufferGeometry();
    this.collisionGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.collisionGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 4));
    this.collisionGeometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

    const collisionMaterial = new THREE.ShaderMaterial({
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
          if (dist > 0.5) discard;
          float alpha = (1.0 - dist * 2.0) * vColor.a;
          gl_FragColor = vec4(vColor.rgb, alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.collisionParticles = new THREE.Points(this.collisionGeometry, collisionMaterial);
    this.collisionParticles.visible = false;
    this.engine.scene.add(this.collisionParticles);
  }

  private createFireTrailSystem(): void {
    // 🔥 火焰拖尾粒子系统 (左手控制)
    const count = 2000;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 4);
    const sizes = new Float32Array(count);
    this.fireTrailVelocities = new Float32Array(count * 3);
    this.fireTrailAge = new Array(count).fill(0);

    const fireColors = [
      new THREE.Color(0xff4500), // 橙红
      new THREE.Color(0xff6600), // 橙色
      new THREE.Color(0xffcc00), // 金黄
      new THREE.Color(0xff9900), // 橙黄
    ];

    for (let i = 0; i < count; i++) {
      // 初始位置在左手附近
      positions[i * 3] = (Math.random() - 0.5) * 10;
      positions[i * 3 + 1] = Math.random() * 15 - 5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 10;

      // 随机火焰颜色
      const color = fireColors[Math.floor(Math.random() * 4)];
      colors[i * 4] = color.r;
      colors[i * 4 + 1] = color.g;
      colors[i * 4 + 2] = color.b;
      colors[i * 4 + 3] = 0.0; // 初始透明

      sizes[i] = 0.8 + Math.random() * 1.2;

      // 向上速度
      this.fireTrailVelocities[i * 3 + 1] = 2 + Math.random() * 4;
    }

    this.fireTrailGeometry = new THREE.BufferGeometry();
    this.fireTrailGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.fireTrailGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 4));
    this.fireTrailGeometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

    const fireMaterial = new THREE.ShaderMaterial({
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
          if (dist > 0.5) discard;
          float alpha = (1.0 - dist * 2.0) * vColor.a;
          gl_FragColor = vec4(vColor.rgb, alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.fireTrailParticles = new THREE.Points(this.fireTrailGeometry, fireMaterial);
    this.fireTrailParticles.visible = false;
    this.engine.scene.add(this.fireTrailParticles);
  }

  private createIceTrailSystem(): void {
    // ❄️ 冰霜拖尾粒子系统 (右手控制)
    const count = 2000;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 4);
    const sizes = new Float32Array(count);
    this.iceTrailVelocities = new Float32Array(count * 3);
    this.iceTrailAge = new Array(count).fill(0);

    const iceColors = [
      new THREE.Color(0x00ccff), // 青色
      new THREE.Color(0x0099ff), // 蓝色
      new THREE.Color(0x66ffff), // 浅青
      new THREE.Color(0xffffff), // 白色
    ];

    for (let i = 0; i < count; i++) {
      // 初始位置在右手附近
      positions[i * 3] = (Math.random() - 0.5) * 10;
      positions[i * 3 + 1] = Math.random() * 15 - 5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 10;

      // 随机冰霜颜色
      const color = iceColors[Math.floor(Math.random() * 4)];
      colors[i * 4] = color.r;
      colors[i * 4 + 1] = color.g;
      colors[i * 4 + 2] = color.b;
      colors[i * 4 + 3] = 0.0; // 初始透明

      sizes[i] = 0.5 + Math.random() * 0.8;

      // 向下速度 (冰霜下落)
      this.iceTrailVelocities[i * 3 + 1] = -(1.5 + Math.random() * 3);
    }

    this.iceTrailGeometry = new THREE.BufferGeometry();
    this.iceTrailGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.iceTrailGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 4));
    this.iceTrailGeometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

    const iceMaterial = new THREE.ShaderMaterial({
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
          if (dist > 0.5) discard;
          float alpha = (1.0 - dist * 2.0) * vColor.a;
          gl_FragColor = vec4(vColor.rgb, alpha);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.iceTrailParticles = new THREE.Points(this.iceTrailGeometry, iceMaterial);
    this.iceTrailParticles.visible = false;
    this.engine.scene.add(this.iceTrailParticles);
  }

  private updateFireTrailSystem(deltaTime: number): void {
    if (!this.fireTrailParticles.visible) return;

    const positions = this.fireTrailGeometry.getAttribute('position') as THREE.BufferAttribute;
    const colors = this.fireTrailGeometry.getAttribute('color') as THREE.BufferAttribute;

    for (let i = 0; i < positions.count; i++) {
      // 更新年龄
      this.fireTrailAge[i] += deltaTime;

      // 向上运动
      positions.setY(i, positions.getY(i) + this.fireTrailVelocities[i * 3 + 1] * deltaTime);

      // 水平抖动 (火焰摇曳)
      positions.setX(i, positions.getX(i) + (Math.random() - 0.5) * 0.2);
      positions.setZ(i, positions.getZ(i) + (Math.random() - 0.5) * 0.2);

      // 淡入淡出效果
      const lifeRatio = this.fireTrailAge[i] / 2.0; // 2秒生命周期
      const alpha = lifeRatio < 0.2 ? lifeRatio / 0.2 : Math.max(0, 1 - (lifeRatio - 0.2) / 0.8);
      colors.setW(i, alpha);

      // 重置超出范围或过期的粒子
      if (this.fireTrailAge[i] > 2.0 || positions.getY(i) > 20) {
        positions.setX(i, this.firePosition.x + (Math.random() - 0.5) * 10);
        positions.setY(i, this.firePosition.y + (Math.random() - 0.5) * 5);
        positions.setZ(i, this.firePosition.z + (Math.random() - 0.5) * 10);
        this.fireTrailAge[i] = 0;
      }
    }

    positions.needsUpdate = true;
    colors.needsUpdate = true;
  }

  private updateIceTrailSystem(deltaTime: number): void {
    if (!this.iceTrailParticles.visible) return;

    const positions = this.iceTrailGeometry.getAttribute('position') as THREE.BufferAttribute;
    const colors = this.iceTrailGeometry.getAttribute('color') as THREE.BufferAttribute;

    for (let i = 0; i < positions.count; i++) {
      // 更新年龄
      this.iceTrailAge[i] += deltaTime;

      // 向下运动 (冰霜下落)
      positions.setY(i, positions.getY(i) + this.iceTrailVelocities[i * 3 + 1] * deltaTime);

      // 轻微漂移
      positions.setX(i, positions.getX(i) + Math.sin(this.iceTrailAge[i] * 2) * 0.05);

      // 淡入淡出效果
      const lifeRatio = this.iceTrailAge[i] / 2.5; // 2.5秒生命周期
      const alpha = lifeRatio < 0.2 ? lifeRatio / 0.2 : Math.max(0, 1 - (lifeRatio - 0.2) / 0.8);
      colors.setW(i, alpha);

      // 重置超出范围或过期的粒子
      if (this.iceTrailAge[i] > 2.5 || positions.getY(i) < -20) {
        positions.setX(i, this.icePosition.x + (Math.random() - 0.5) * 10);
        positions.setY(i, this.icePosition.y + (Math.random() - 0.5) * 5);
        positions.setZ(i, this.icePosition.z + (Math.random() - 0.5) * 10);
        this.iceTrailAge[i] = 0;
      }
    }

    positions.needsUpdate = true;
    colors.needsUpdate = true;
  }

  private updateCollisionSystem(deltaTime: number): void {
    if (!this.collisionParticles.visible) return;

    this.collisionTime += deltaTime;

    const positions = this.collisionGeometry.getAttribute('position') as THREE.BufferAttribute;
    const colors = this.collisionGeometry.getAttribute('color') as THREE.BufferAttribute;

    // 爆炸扩散效果
    for (let i = 0; i < positions.count; i++) {
      const velocity = this.collisionVelocities;
      positions.setX(i, positions.getX(i) + velocity[i * 3] * deltaTime);
      positions.setY(i, positions.getY(i) + velocity[i * 3 + 1] * deltaTime);
      positions.setZ(i, positions.getZ(i) + velocity[i * 3 + 2] * deltaTime);

      // 渐隐效果
      const alpha = Math.max(0, 1 - this.collisionTime / 2);
      colors.setW(i, alpha);
    }

    positions.needsUpdate = true;
    colors.needsUpdate = true;

    // 碰撞效果持续2秒后消失
    if (this.collisionTime > 2) {
      this.collisionParticles.visible = false;
      this.collisionTime = 0;
    }
  }

  private triggerCollision(position: THREE.Vector3): void {
    // 在碰撞点创建爆炸效果
    const positions = this.collisionGeometry.getAttribute('position') as THREE.BufferAttribute;
    const colors = this.collisionGeometry.getAttribute('color') as THREE.BufferAttribute;

    for (let i = 0; i < positions.count; i++) {
      // 从碰撞点向外扩散
      const angle = Math.random() * Math.PI * 2;
      const elevation = (Math.random() - 0.5) * Math.PI;
      const speed = 5 + Math.random() * 15;

      this.collisionVelocities[i * 3] = Math.cos(angle) * Math.cos(elevation) * speed;
      this.collisionVelocities[i * 3 + 1] = Math.sin(elevation) * speed;
      this.collisionVelocities[i * 3 + 2] = Math.sin(angle) * Math.cos(elevation) * speed;

      positions.setXYZ(i, position.x, position.y, position.z);
      colors.setW(i, 1.0);
    }

    positions.needsUpdate = true;
    colors.needsUpdate = true;

    this.collisionParticles.visible = true;
    this.collisionTime = 0;

    // 屏幕闪光效果
    this.triggerScreenFlash();

    this.uiManager.showToast({ type: 'warning', message: '冰火碰撞！' });
  }

  private triggerScreenFlash(): void {
    // 创建屏幕闪光效果
    const flash = document.createElement('div');
    flash.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: radial-gradient(circle, rgba(255,255,255,0.8) 0%, rgba(255,200,100,0.4) 50%, transparent 100%);
      pointer-events: none;
      z-index: 9999;
      animation: flash 0.5s ease-out forwards;
    `;
    document.body.appendChild(flash);

    // 添加 CSS 动画
    if (!document.getElementById('flash-style')) {
      const style = document.createElement('style');
      style.id = 'flash-style';
      style.textContent = `
        @keyframes flash {
          0% { opacity: 1; transform: scale(0.8); }
          100% { opacity: 0; transform: scale(1.2); }
        }
      `;
      document.head.appendChild(style);
    }

    // 移除闪光元素
    setTimeout(() => flash.remove(), 500);
  }

  private checkCollision(): void {
    if (!this.leftHandResult || !this.rightHandResult) {
      this.isColliding = false;
      return;
    }

    const leftPos = this.getHandWorldPosition(this.leftHandResult);
    const rightPos = this.getHandWorldPosition(this.rightHandResult);

    if (!leftPos || !rightPos) return;

    const distance = leftPos.distanceTo(rightPos);

    if (distance < 25 && !this.isColliding) {
      // 触发碰撞效果
      const collisionPos = leftPos.clone().add(rightPos).multiplyScalar(0.5);
      this.triggerCollision(collisionPos);
      this.isColliding = true;
    } else if (distance > 40) {
      this.isColliding = false;
    }
  }

  private getHandWorldPosition(hand: HandTrackingResult): THREE.Vector3 | null {
    if (!hand.indexFingerTip) return null;

    const normalizedX = 1 - hand.indexFingerTip.x;
    const normalizedY = hand.indexFingerTip.y;

    return new THREE.Vector3(
      (normalizedX - 0.5) * 60,
      -(normalizedY - 0.5) * 40,
      0
    );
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

        // 更新火焰和冰霜拖尾
        this.updateFireTrailSystem(deltaTime);
        this.updateIceTrailSystem(deltaTime);
        this.updateCollisionSystem(deltaTime);

        // 更新第二颗星球 (如果可见)
        if (this.secondPlanetGroup.visible) {
          this.secondPlanetGroup.rotation.y += deltaTime * 0.2;
          this.secondPlanetSystem.update(deltaTime, this.currentInteraction);
          this.secondInnerRingSystem.update(deltaTime, this.currentInteraction);
          this.secondOuterRingSystem.update(deltaTime, this.currentInteraction);
        }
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

      // 更新第二颗星球颜色
      if (this.secondPlanetSystem) {
        this.secondPlanetSystem.setColors(style.colors.particles.sphere);
      }
      if (this.secondInnerRingSystem) {
        this.secondInnerRingSystem.setColors(style.colors.particles.ring);
      }
      if (this.secondOuterRingSystem) {
        this.secondOuterRingSystem.setColors(style.colors.particles.ring);
      }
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
    // 重置双手状态
    this.leftHandResult = null;
    this.rightHandResult = null;

    if (results.length === 0) {
      this.currentInteraction = { position: null, force: 0, type: 'attract' };
      this.prevHandPosition = null;
      this.handleHandCountChange(0);
      return;
    }

    // 根据 x 坐标判断左右手 (摄像头是镜像的)
    const sortedHands = [...results].sort((a, b) => {
      const aX = a.indexFingerTip?.x || 0;
      const bX = b.indexFingerTip?.x || 0;
      return aX - bX;
    });

    // 处理左手 (控制火焰 + 主星球)
    const primaryHand = sortedHands[0];
    if (primaryHand && primaryHand.indexFingerTip) {
      this.leftHandResult = primaryHand;
      this.processPrimaryHand(primaryHand);

      // 更新火焰拖尾位置
      if (this.fireTrailParticles.visible) {
        const pos = this.getHandWorldPosition(primaryHand);
        if (pos) {
          this.firePosition.copy(pos);
        }
      }
    }

    // 处理右手 (控制冰霜 + 第二星球)
    if (sortedHands.length > 1 && sortedHands[1].indexFingerTip) {
      this.rightHandResult = sortedHands[1];

      // 更新冰霜拖尾位置
      if (this.iceTrailParticles.visible) {
        const pos = this.getHandWorldPosition(sortedHands[1]);
        if (pos) {
          this.icePosition.copy(pos);
        }
      }

      // 更新第二颗星球位置
      if (this.secondPlanetGroup.visible) {
        const pos = this.getHandWorldPosition(sortedHands[1]);
        if (pos) {
          this.secondPlanetPosition.copy(pos);
          this.secondPlanetGroup.position.copy(pos);
        }
      }
    }

    // 检测碰撞
    this.checkCollision();

    // 处理手数变化
    this.handleHandCountChange(results.length);
  }

  private handleHandCountChange(handCount: number): void {
    if (handCount === this.previousHandCount) return;

    if (handCount === 2 && this.previousHandCount < 2) {
      // 第二只手出现 → 🔥❄️ 冰火两重天 + 双星系统！
      this.targetCameraRadius = 65;
      this.targetTheta = Math.PI / 6;
      this.targetPhi = Math.PI / 3;
      this.fireTrailParticles.visible = true;
      this.iceTrailParticles.visible = true;
      this.secondPlanetGroup.visible = true;
      this.engine.camera.setAutoRotate(true, 0.15);
      this.uiManager.showToast({ type: 'info', message: '🔥❄️ 冰火双星启动！' });
    } else if (handCount < 2 && this.previousHandCount === 2) {
      // 第二只手消失 → 恢复单星模式
      this.targetCameraRadius = 35;
      this.targetTheta = 0.3;
      this.targetPhi = Math.PI / 2.8;
      this.fireTrailParticles.visible = false;
      this.iceTrailParticles.visible = false;
      this.collisionParticles.visible = false;
      this.secondPlanetGroup.visible = false;
      this.engine.camera.setAutoRotate(true, 0.5);
    }

    this.previousHandCount = handCount;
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

    // 映射深度到相机半径 (只在单手模式下生效)
    if (this.previousHandCount < 2) {
      this.targetCameraRadius = 35 - smoothDepth * 120;
      this.targetCameraRadius = Math.max(10, Math.min(80, this.targetCameraRadius));
    }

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
    this.engine.dispose();
    this.particleSystem.dispose();
    this.innerRingSystem.dispose();
    this.outerRingSystem.dispose();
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
