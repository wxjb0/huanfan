import * as THREE from 'three';

export class Renderer {
  public renderer: THREE.WebGLRenderer;
  private canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;

    // 创建渲染器
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });

    // 配置渲染器
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setClearColor(0x000000, 1);
    this.renderer.sortObjects = true;

    // Enable ACES Filmic tone mapping to compress HDR values
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;

    // 处理窗口大小变化
    this.handleResize();
  }

  private handleResize(): void {
    const onResize = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;

      this.renderer.setSize(width, height);

      // 触发自定义事件
      window.dispatchEvent(new CustomEvent('resize', {
        detail: { width, height }
      }));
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
