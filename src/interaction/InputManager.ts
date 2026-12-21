import * as THREE from 'three';
import { InteractionData } from '../types';

export class InputManager {
  private canvas: HTMLCanvasElement;
  private camera: THREE.PerspectiveCamera;
  private readonly raycaster = new THREE.Raycaster();
  private readonly surface: THREE.Sphere;
  private readonly plane = new THREE.Plane();
  private readonly pointer = new THREE.Vector2();
  // 鼠标状态
  private readonly listeners = new AbortController();
  private isMouseDown: boolean = false;
  private lastMouseX: number = 0;
  private lastMouseY: number = 0;

  // 触摸状态
  private touches: Map<number, { x: number; y: number }> = new Map();
  private lastPinchDistance: number = 0;

  // 交互回调
  private onInteraction: ((data: InteractionData) => void) | null = null;
  private onRotate: ((deltaX: number, deltaY: number) => void) | null = null;
  private onZoom: ((delta: number) => void) | null = null;

  // 交互模式
  private interactionMode: 'attract' | 'repel' | 'flow' = 'attract';
  private interactionForce: number = 50;

  constructor(
    canvas: HTMLCanvasElement,
    camera: THREE.PerspectiveCamera,
    radius: number,
    private readonly activateGift?: () => void
  ) {
    this.canvas = canvas;
    this.camera = camera;
    this.surface = new THREE.Sphere(new THREE.Vector3(), radius);

    this.initEventListeners();
  }

  private initEventListeners(): void {
    const signal = this.listeners.signal;
    this.canvas.addEventListener('mousedown', this.onMouseDown.bind(this), { signal });
    this.canvas.addEventListener('mousemove', this.onMouseMove.bind(this), { signal });
    window.addEventListener('mouseup', this.onMouseUp.bind(this), { signal });
    this.canvas.addEventListener('wheel', this.onWheel.bind(this), { signal });
    this.canvas.addEventListener('contextmenu', e => e.preventDefault(), { signal });
    this.canvas.addEventListener('touchstart', this.onTouchStart.bind(this), { signal });
    this.canvas.addEventListener('touchmove', this.onTouchMove.bind(this), { signal });
    this.canvas.addEventListener('touchend', this.onTouchEnd.bind(this), { signal });
    this.canvas.addEventListener('touchcancel', this.onTouchEnd.bind(this), { signal });
    window.addEventListener('blur', () => {
      this.isMouseDown = false;
      this.touches.clear();
      this.lastPinchDistance = 0;
    }, { signal });
    window.addEventListener('keydown', this.onKeyDown, { signal });
  }

  private onMouseDown(event: MouseEvent): void {
    this.isMouseDown = true;
    this.lastMouseX = event.clientX;
    this.lastMouseY = event.clientY;
  }

  private onMouseMove(event: MouseEvent): void {
    if (this.isMouseDown) {
      // 拖拽旋转
      const deltaX = event.clientX - this.lastMouseX;
      const deltaY = event.clientY - this.lastMouseY;

      if (this.onRotate) {
        this.onRotate(deltaX, deltaY);
      }

      this.lastMouseX = event.clientX;
      this.lastMouseY = event.clientY;
    } else {
      // 悬停交互
      const worldPos = this.project(event.clientX, event.clientY);
      if (worldPos && this.onInteraction) {
        this.onInteraction({
          position: worldPos,
          force: this.interactionForce * 0.3,
          type: this.interactionMode,
        });
      }
    }
  }

  private onMouseUp(): void {
    this.isMouseDown = false;
  }

  private onWheel(event: WheelEvent): void {
    event.preventDefault();
    const delta = event.deltaY > 0 ? 5 : -5;
    if (this.onZoom) {
      this.onZoom(delta);
    }
  }

  private onTouchStart(event: TouchEvent): void {
    event.preventDefault();

    for (let i = 0; i < event.touches.length; i++) {
      const touch = event.touches[i];
      this.touches.set(touch.identifier, { x: touch.clientX, y: touch.clientY });
    }

    if (event.touches.length === 2) {
      // 记录双指初始距离
      const touch1 = event.touches[0];
      const touch2 = event.touches[1];
      this.lastPinchDistance = Math.hypot(
        touch1.clientX - touch2.clientX,
        touch1.clientY - touch2.clientY
      );
    }
  }

  private onTouchMove(event: TouchEvent): void {
    event.preventDefault();

    if (event.touches.length === 1) {
      // 单指拖拽旋转
      const touch = event.touches[0];
      const prevTouch = this.touches.get(touch.identifier);

      if (prevTouch) {
        const deltaX = touch.clientX - prevTouch.x;
        const deltaY = touch.clientY - prevTouch.y;

        if (this.onRotate) {
          this.onRotate(deltaX, deltaY);
        }
      }

      this.touches.set(touch.identifier, { x: touch.clientX, y: touch.clientY });

      // 触摸交互
      const worldPos = this.project(touch.clientX, touch.clientY);
      if (worldPos && this.onInteraction) {
        this.onInteraction({
          position: worldPos,
          force: this.interactionForce,
          type: this.interactionMode,
        });
      }
    } else if (event.touches.length === 2) {
      // 双指缩放
      const touch1 = event.touches[0];
      const touch2 = event.touches[1];
      const currentDistance = Math.hypot(
        touch1.clientX - touch2.clientX,
        touch1.clientY - touch2.clientY
      );

      if (this.lastPinchDistance > 0) {
        const delta = (this.lastPinchDistance - currentDistance) * 0.1;
        if (this.onZoom) {
          this.onZoom(delta);
        }
      }

      this.lastPinchDistance = currentDistance;
    }
  }

  private onTouchEnd(event: TouchEvent): void {
    for (let i = 0; i < event.changedTouches.length; i++) {
      const touch = event.changedTouches[i];
      this.touches.delete(touch.identifier);
    }

    if (event.touches.length < 2) {
      this.lastPinchDistance = 0;
    }
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    if (this.activateGift && (event.key === 'Enter' || event.key === ' ')) {
      if (event.target === document.body || event.target === this.canvas) {
        event.preventDefault();
        if (!event.repeat) this.activateGift();
      }
      return;
    }
    switch (event.key) {
      case ' ':
        // 暂停/播放
        window.dispatchEvent(new CustomEvent('togglePause'));
        break;
      case 'r':
      case 'R':
        // 重置相机
        window.dispatchEvent(new CustomEvent('resetCamera'));
        break;
      case 'f':
      case 'F':
        // 全屏切换
        window.dispatchEvent(new CustomEvent('toggleFullscreen'));
        break;
      case '1':
      case '2':
      case '3':
      case '4':
        // 切换主题
        window.dispatchEvent(new CustomEvent('switchTheme', {
          detail: parseInt(event.key) - 1
        }));
        break;
    }
  }

  // 优先触碰可见球面；星球以外沿用朝向镜头的平面，避免侧视时投影失控。
  project(x: number, y: number): THREE.Vector3 | null {
    this.pointer.set(2 * x / innerWidth - 1, 1 - 2 * y / innerHeight);
    this.camera.getWorldDirection(this.plane.normal);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hit = new THREE.Vector3();
    const ray = this.raycaster.ray;
    return ray.intersectSphere(this.surface, hit) ?? ray.intersectPlane(this.plane, hit);
  }

  setInteractionMode(mode: 'attract' | 'repel' | 'flow'): void {
    this.interactionMode = mode;
  }

  setInteractionForce(force: number): void {
    this.interactionForce = force;
  }

  setOnInteraction(callback: (data: InteractionData) => void): void {
    this.onInteraction = callback;
  }

  setOnRotate(callback: (deltaX: number, deltaY: number) => void): void {
    this.onRotate = callback;
  }

  setOnZoom(callback: (delta: number) => void): void {
    this.onZoom = callback;
  }

  dispose(): void {
    this.listeners.abort();
  }
}
