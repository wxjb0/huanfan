import * as THREE from 'three';
import { Engine } from './core/Engine';
import { CosmicAudio } from './audio/CosmicAudio';
import { MeteorDirector } from './story/MeteorDirector';
import { MeteorShowerEffect } from './effects/MeteorShowerEffect';
import { UIManager } from './ui/UIManager';
import { giftConfig } from './config/GiftConfig';

// 主应用只负责连接渲染、输入和叙事，不再把礼物页面做成粒子控制台。
class MeteorGiftExperience {
  private engine: Engine;
  private meteorEffect: MeteorShowerEffect;
  private audio: CosmicAudio;
  private director: MeteorDirector;
  private uiManager: UIManager;
  private backgroundParticles!: THREE.Points;
  private pointerTarget = new THREE.Vector2();
  private pointerCurrent = new THREE.Vector2();
  private boundPointerMove: (event: PointerEvent) => void;
  private boundPointerDown: (event: PointerEvent) => void;
  private boundPointerLeave: () => void;

  constructor() {
    const canvas = document.getElementById('canvas') as HTMLCanvasElement | null;
    if (!canvas) {
      throw new Error('未找到星空画布');
    }

    document.title = `送给${giftConfig.recipientName}的流星雨`;
    canvas.style.touchAction = 'none';

    this.engine = new Engine(canvas);
    this.engine.camera.setAutoRotate(false);
    this.engine.camera.setRadius(35);
    this.engine.camera.setTheta(Math.PI / 2);
    this.engine.camera.setPhi(Math.PI / 2);
    this.engine.setBloomIntensity(0.62, 0.6);

    this.createBackgroundParticles();
    this.meteorEffect = new MeteorShowerEffect(this.engine.scene.scene);

    const soundMuted = this.readSoundPreference();
    this.audio = new CosmicAudio(giftConfig.audio, soundMuted);
    this.uiManager = new UIManager(giftConfig, soundMuted);
    this.director = new MeteorDirector(giftConfig, this.meteorEffect, this.audio, this.uiManager);

    this.boundPointerMove = this.onPointerMove.bind(this);
    this.boundPointerDown = this.onPointerDown.bind(this);
    this.boundPointerLeave = this.onPointerLeave.bind(this);
    canvas.addEventListener('pointermove', this.boundPointerMove);
    canvas.addEventListener('pointerdown', this.boundPointerDown);
    canvas.addEventListener('pointerleave', this.boundPointerLeave);

    this.uiManager.setCallbacks({
      onOpen: () => this.director.start(),
      onReplay: () => this.director.replay(),
      onSoundChange: (muted) => {
        this.director.setMuted(muted);
        localStorage.setItem('meteor-gift-sound-muted', String(muted));
      },
    });

    this.engine.setUpdateCallback((deltaTime) => {
      this.meteorEffect.update(deltaTime);
      this.updateBackgroundParticles(deltaTime);
    });

    this.engine.start();
    this.hideLoading();
  }

  dispose(): void {
    const canvas = this.engine.renderer.getDomElement();
    canvas.removeEventListener('pointermove', this.boundPointerMove);
    canvas.removeEventListener('pointerdown', this.boundPointerDown);
    canvas.removeEventListener('pointerleave', this.boundPointerLeave);
    this.director.dispose();
    this.meteorEffect.dispose();
    this.audio.dispose();
    this.uiManager.dispose();

    if (this.backgroundParticles) {
      this.backgroundParticles.geometry.dispose();
      (this.backgroundParticles.material as THREE.ShaderMaterial).dispose();
    }
    this.engine.dispose();
  }

  private onPointerMove(event: PointerEvent): void {
    const pointer = this.toNormalizedPointer(event.clientX, event.clientY);
    this.pointerTarget.copy(pointer);
    this.meteorEffect.setPointer(pointer.x, pointer.y);
  }

  private onPointerDown(event: PointerEvent): void {
    if (event.button !== 0) return;
    const pointer = this.toNormalizedPointer(event.clientX, event.clientY);
    this.meteorEffect.setPointer(pointer.x, pointer.y);
    this.director.handleSkyTouch(pointer.x, pointer.y);
  }

  private onPointerLeave(): void {
    this.pointerTarget.set(0, 0);
    this.meteorEffect.setPointer(0, 0);
  }

  private toNormalizedPointer(clientX: number, clientY: number): THREE.Vector2 {
    return new THREE.Vector2(
      (clientX / window.innerWidth) * 2 - 1,
      -(clientY / window.innerHeight) * 2 + 1
    );
  }

  private createBackgroundParticles(): void {
    const count = 10500;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 4);
    const sizes = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      const i4 = i * 4;
      const radius = THREE.MathUtils.randFloat(60, 260);
      const direction = new THREE.Vector3().randomDirection();
      positions[i3] = direction.x * radius;
      positions[i3 + 1] = direction.y * radius;
      positions[i3 + 2] = direction.z * radius;

      const colorType = Math.random();
      if (colorType < 0.56) {
        colors[i4] = 0.7 + Math.random() * 0.22;
        colors[i4 + 1] = 0.76 + Math.random() * 0.18;
        colors[i4 + 2] = 0.82 + Math.random() * 0.16;
      } else if (colorType < 0.82) {
        colors[i4] = 0.86 + Math.random() * 0.12;
        colors[i4 + 1] = 0.72 + Math.random() * 0.16;
        colors[i4 + 2] = 0.52 + Math.random() * 0.22;
      } else {
        colors[i4] = 0.8 + Math.random() * 0.16;
        colors[i4 + 1] = 0.68 + Math.random() * 0.14;
        colors[i4 + 2] = 0.72 + Math.random() * 0.18;
      }
      colors[i4 + 3] = 0.2 + Math.random() * 0.48;
      sizes[i] = THREE.MathUtils.randFloat(0.18, 0.86);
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
          gl_PointSize = size * (260.0 / max(1.0, -mvPosition.z));
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying vec4 vColor;

        void main() {
          float distanceToCenter = length(gl_PointCoord - vec2(0.5));
          float glow = 1.0 - smoothstep(0.0, 0.5, distanceToCenter);
          gl_FragColor = vec4(vColor.rgb * glow, glow * vColor.a);
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.backgroundParticles = new THREE.Points(geometry, material);
    this.backgroundParticles.renderOrder = 0;
    this.engine.scene.add(this.backgroundParticles);
  }

  private updateBackgroundParticles(deltaTime: number): void {
    this.pointerCurrent.lerp(this.pointerTarget, 1 - Math.exp(-deltaTime * 1.1));
    this.backgroundParticles.rotation.y += deltaTime * 0.002;
    this.backgroundParticles.rotation.x += deltaTime * 0.0007;
    this.backgroundParticles.position.x = this.pointerCurrent.x * 0.45;
    this.backgroundParticles.position.y = this.pointerCurrent.y * 0.24;
  }

  private readSoundPreference(): boolean {
    return localStorage.getItem('meteor-gift-sound-muted') === 'true'
      || !giftConfig.audio.enabledByDefault;
  }

  private hideLoading(): void {
    const loading = document.getElementById('loading');
    const loadingBar = document.getElementById('loadingBar');
    const loadingStatus = document.getElementById('loadingStatus');

    if (loadingBar) loadingBar.style.width = '100%';
    if (loadingStatus) loadingStatus.textContent = '星空已经为你安静下来';

    window.setTimeout(() => {
      loading?.classList.add('hidden');
      window.setTimeout(() => loading?.remove(), 900);
    }, 650);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const loadingBar = document.getElementById('loadingBar');
  const loadingStatus = document.getElementById('loadingStatus');
  let progress = 0;

  const loadInterval = window.setInterval(() => {
    progress += 18 + Math.random() * 24;
    progress = Math.min(progress, 100);
    if (loadingBar) loadingBar.style.width = `${progress}%`;

    if (loadingStatus) {
      loadingStatus.textContent = progress < 42
        ? '正在整理今晚的星光...'
        : progress < 78
          ? '正在等待流星抵达...'
          : '准备把这场夜空交给你';
    }

    if (progress >= 100) {
      window.clearInterval(loadInterval);
      new MeteorGiftExperience();
    }
  }, 110);
});
