import * as THREE from 'three';

export class Renderer {
  public renderer: THREE.WebGLRenderer;
  private canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });

    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x000000, 1);
    this.renderer.sortObjects = true;

    // 使用 ACES 色调映射压缩高亮，让粒子辉光更柔和。
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;

    this.handleResize();
  }

  private handleResize(): void {
    const onResize = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;

      this.renderer.setSize(width, height);
    };

    window.addEventListener('resize', onResize);
  }

  render(scene: THREE.Scene, camera: THREE.Camera): void {
    this.renderer.render(scene, camera);
  }

  setClearColor(color: THREE.Color): void {
    this.renderer.setClearColor(color, 1);
  }

  getDomElement(): HTMLCanvasElement {
    return this.canvas;
  }

  dispose(): void {
    this.renderer.dispose();
  }
}
