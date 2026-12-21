import * as THREE from 'three';
import * as TWEEN from '@tweenjs/tween.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { AfterimagePass } from 'three/examples/jsm/postprocessing/AfterimagePass.js';
import { Scene } from './Scene';
import { OrbitalCamera } from './Camera';
import { Renderer } from './Renderer';

export class Engine {
  public scene: Scene;
  public camera: OrbitalCamera;
  public renderer: Renderer;
  private composer: EffectComposer;
  private readonly trail = new AfterimagePass();

  private canvas: HTMLCanvasElement;
  private clock: THREE.Clock;
  private animationId: number = 0;
  private isRunning: boolean = false;

  // 性能监控
  private fps: number = 0;
  private frameCount: number = 0;
  private lastFpsUpdate: number = 0;

  // 更新回调
  private onUpdate: ((deltaTime: number) => void) | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.clock = new THREE.Clock();

    // 初始化核心模块
    this.scene = new Scene();
    this.camera = new OrbitalCamera(window.innerWidth / window.innerHeight);
    this.renderer = new Renderer(canvas);

    // 设置后处理管线
    this.composer = new EffectComposer(this.renderer.renderer);
    const renderPass = new RenderPass(this.scene.scene, this.camera.camera);
    this.composer.addPass(renderPass);

    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.85,  // strength
      0.4,   // radius
      0.45   // threshold
    );
    this.composer.addPass(bloomPass);

    // 用同一个亮度权重平滑淡出三个通道，避免残影出现彩色硬边。
    this.trail.compFsMaterial.fragmentShader = `
      uniform float damp;
      uniform sampler2D tOld;
      uniform sampler2D tNew;
      varying vec2 vUv;
      void main() {
        vec4 current = texture2D(tNew, vUv);
        vec3 old = texture2D(tOld, vUv).rgb;
        float peak = max(old.r, max(old.g, old.b));
        float fade = damp * smoothstep(0.0, 0.16, peak);
        gl_FragColor = vec4(max(current.rgb, old * fade), current.a);
      }`;
    this.composer.addPass(this.trail);

    const outputPass = new OutputPass();
    this.composer.addPass(outputPass);

    // 处理窗口大小变化时更新 composer
    window.addEventListener('resize', () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      this.composer.setSize(width, height);
    });

    // 设置默认背景
    this.scene.setBackground(new THREE.Color(0x000000));
  }

  start(): void {
    if (this.isRunning) return;

    this.isRunning = true;
    this.clock.start();
    this.animate();
  }

  stop(): void {
    this.isRunning = false;
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = 0;
    }
  }

  private animate = (): void => {
    if (!this.isRunning) return;

    this.animationId = requestAnimationFrame(this.animate);

    const deltaTime = this.clock.getDelta();
    this.trail.damp = Math.exp(-8 * deltaTime);

    // 更新 TWEEN 动画
    TWEEN.update();

    // 自动旋转
    this.camera.autoRotate(deltaTime);

    // 执行更新回调
    if (this.onUpdate) {
      this.onUpdate(deltaTime);
    }

    // 渲染场景 (使用后处理管线)
    this.composer.render();

    // 更新 FPS
    this.updateFPS();
  };

  private updateFPS(): void {
    this.frameCount++;
    const now = performance.now();
    if (now - this.lastFpsUpdate >= 1000) {
      this.fps = Math.round((this.frameCount * 1000) / (now - this.lastFpsUpdate));
      this.frameCount = 0;
      this.lastFpsUpdate = now;
    }
  }

  getFPS(): number {
    return this.fps;
  }

  setUpdateCallback(callback: (deltaTime: number) => void): void {
    this.onUpdate = callback;
  }

  setBloomIntensity(strength: number, threshold?: number): void {
    const bloomPass = this.composer.passes.find(
      (p): p is UnrealBloomPass => p instanceof UnrealBloomPass
    );
    if (bloomPass) {
      bloomPass.strength = strength;
      if (threshold !== undefined) {
        bloomPass.threshold = threshold;
      }
    }
  }

  dispose(): void {
    this.stop();
    this.trail.dispose();
    this.composer.dispose();
    this.scene.dispose();
    this.renderer.dispose();
  }
}
