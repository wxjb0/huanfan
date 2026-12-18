import * as THREE from 'three';
import * as TWEEN from '@tweenjs/tween.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { AfterimagePass } from 'three/examples/jsm/postprocessing/AfterimagePass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Scene } from './Scene';
import { OrbitalCamera } from './Camera';
import { Renderer } from './Renderer';

export class Engine {
  public scene: Scene;
  public camera: OrbitalCamera;
  public renderer: Renderer;
  private composer: EffectComposer;
  private afterimagePass: AfterimagePass;

  private canvas: HTMLCanvasElement;
  private timer: THREE.Timer;
  private animationId: number = 0;
  private isRunning: boolean = false;

  // 性能监控
  private fps: number = 0;
  private frameCount: number = 0;
  private lastFpsUpdate: number = 0;

  // 每帧更新回调
  private onUpdate: ((deltaTime: number) => void) | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.timer = new THREE.Timer();
    this.timer.connect(document);

    this.scene = new Scene();
    this.camera = new OrbitalCamera(window.innerWidth / window.innerHeight);
    this.renderer = new Renderer(canvas);

    this.composer = new EffectComposer(this.renderer.renderer);
    const renderPass = new RenderPass(this.scene.scene, this.camera.camera);
    this.composer.addPass(renderPass);

    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.5,
      0.4,
      0.7
    );
    this.composer.addPass(bloomPass);

    this.afterimagePass = new AfterimagePass();
    this.afterimagePass.uniforms.damp.value = 0.89;
    this.composer.addPass(this.afterimagePass);

    const outputPass = new OutputPass();
    this.composer.addPass(outputPass);

    window.addEventListener('resize', () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      this.composer.setSize(width, height);
    });

    this.scene.setBackground(new THREE.Color(0x000000));
  }

  start(): void {
    if (this.isRunning) return;

    this.isRunning = true;
    this.timer.reset();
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

    this.timer.update();
    const deltaTime = this.timer.getDelta();

    TWEEN.update();
    this.camera.autoRotate(deltaTime);

    if (this.onUpdate) {
      this.onUpdate(deltaTime);
    }

    this.composer.render();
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

  setAfterimageDamp(damp: number): void {
    this.afterimagePass.uniforms.damp.value = THREE.MathUtils.clamp(damp, 0.85, 0.995);
  }

  dispose(): void {
    this.stop();
    this.timer.dispose();
    this.scene.dispose();
    this.renderer.dispose();
  }
}
