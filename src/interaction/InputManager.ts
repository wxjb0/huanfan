import * as THREE from 'three';
import { InteractionData } from '../types';

export class InputManager {
  private canvas: HTMLCanvasElement;
  private camera: THREE.PerspectiveCamera;
  private particleMesh: THREE.Points;

  // 鼠标状态
  private isMouseDown: boolean = false;
  private mouseDownX: number = 0;
  private mouseDownY: number = 0;
  private lastMouseX: number = 0;
  private lastMouseY: number = 0;

  // 触摸状态
  private touches: Map<number, { x: number; y: number }> = new Map();
  private lastPinchDistance: number = 0;

  // 交互回调
  private onInteraction: ((data: InteractionData) => void) | null = null;
  private onPulse: ((data: InteractionData) => void) | null = null;
  private onRotate: ((deltaX: number, deltaY: number) => void) | null = null;
  private onZoom: ((delta: number) => void) | null = null;

  // 交互模式
  private interactionMode: 'attract' | 'repel' | 'flow' = 'attract';
  private interactionForce: number = 50;

  // 鼠标粒子交互默认关闭，避免影响普通拖拽旋转。
  private mouseInteractionEnabled: boolean = false;

  // 预绑定事件处理器，确保 dispose 时能准确移除监听。
  private boundMouseDown: (e: MouseEvent) => void;
  private boundMouseMove: (e: MouseEvent) => void;
  private boundMouseUp: (e: MouseEvent) => void;
  private boundWheel: (e: WheelEvent) => void;
  private boundTouchStart: (e: TouchEvent) => void;
  private boundTouchMove: (e: TouchEvent) => void;
  private boundTouchEnd: (e: TouchEvent) => void;
  private boundKeyDown: (e: KeyboardEvent) => void;

  constructor(
    canvas: HTMLCanvasElement,
    camera: THREE.PerspectiveCamera,
    particleMesh: THREE.Points
  ) {
    this.canvas = canvas;
    this.camera = camera;
    this.particleMesh = particleMesh;

    this.boundMouseDown = this.onMouseDown.bind(this);
    this.boundMouseMove = this.onMouseMove.bind(this);
    this.boundMouseUp = this.onMouseUp.bind(this);
    this.boundWheel = this.onWheel.bind(this);
    this.boundTouchStart = this.onTouchStart.bind(this);
    this.boundTouchMove = this.onTouchMove.bind(this);
    this.boundTouchEnd = this.onTouchEnd.bind(this);
    this.boundKeyDown = this.onKeyDown.bind(this);

    this.initEventListeners();
  }

  private initEventListeners(): void {
    this.canvas.addEventListener('mousedown', this.boundMouseDown);
    this.canvas.addEventListener('mousemove', this.boundMouseMove);
    this.canvas.addEventListener('mouseup', this.boundMouseUp);
    this.canvas.addEventListener('wheel', this.boundWheel);
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    this.canvas.addEventListener('touchstart', this.boundTouchStart);
    this.canvas.addEventListener('touchmove', this.boundTouchMove);
    this.canvas.addEventListener('touchend', this.boundTouchEnd);

    window.addEventListener('keydown', this.boundKeyDown);
  }

  private onMouseDown(event: MouseEvent): void {
    this.isMouseDown = true;
    this.mouseDownX = event.clientX;
    this.mouseDownY = event.clientY;
    this.lastMouseX = event.clientX;
    this.lastMouseY = event.clientY;
  }

  private onMouseMove(event: MouseEvent): void {
    if (this.isMouseDown) {
      const deltaX = event.clientX - this.lastMouseX;
      const deltaY = event.clientY - this.lastMouseY;

      if (this.onRotate) {
        this.onRotate(deltaX, deltaY);
      }

      this.lastMouseX = event.clientX;
      this.lastMouseY = event.clientY;
    } else if (this.mouseInteractionEnabled) {
      const mouse = new THREE.Vector2(
        (event.clientX / window.innerWidth) * 2 - 1,
        -(event.clientY / window.innerHeight) * 2 + 1
      );

      const worldPos = this.getWorldPosition(mouse);
      if (worldPos && this.onInteraction) {
        this.onInteraction({
          position: worldPos,
          force: this.interactionForce * 0.9,
          type: this.interactionMode,
        });
      }
    }
  }

  private onMouseUp(event: MouseEvent): void {
    this.isMouseDown = false;

    const isClick = Math.abs(event.clientX - this.mouseDownX) < 5
      && Math.abs(event.clientY - this.mouseDownY) < 5;

    if (this.mouseInteractionEnabled && isClick) {
      const mouse = new THREE.Vector2(
        (event.clientX / window.innerWidth) * 2 - 1,
        -(event.clientY / window.innerHeight) * 2 + 1
      );

      const worldPos = this.getWorldPosition(mouse);
      if (worldPos && this.onInteraction) {
        const interactionData: InteractionData = {
          position: worldPos,
          force: this.interactionForce * 1.6,
          type: this.interactionMode,
        };
        this.onInteraction(interactionData);
        this.onPulse?.(interactionData);
      }
    }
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
      const touch1 = event.touches[0];
      const touch2 = event.touches[1];
      this.lastPinchDistance = Math.hypot(
        touch1.clientX - touch2.clientX,
        touch1.clientY - touch2.clientY
      );
    }

    if (this.mouseInteractionEnabled && event.touches.length === 1) {
      const touch = event.touches[0];
      const mouse = new THREE.Vector2(
        (touch.clientX / window.innerWidth) * 2 - 1,
        -(touch.clientY / window.innerHeight) * 2 + 1
      );
      const worldPos = this.getWorldPosition(mouse);
      if (worldPos) {
        const interactionData: InteractionData = {
          position: worldPos,
          force: this.interactionForce * 1.4,
          type: this.interactionMode,
        };
        this.onPulse?.(interactionData);
      }
    }
  }

  private onTouchMove(event: TouchEvent): void {
    event.preventDefault();

    if (event.touches.length === 1) {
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

      const mouse = new THREE.Vector2(
        (touch.clientX / window.innerWidth) * 2 - 1,
        -(touch.clientY / window.innerHeight) * 2 + 1
      );

      const worldPos = this.getWorldPosition(mouse);
      if (worldPos && this.onInteraction) {
        this.onInteraction({
          position: worldPos,
          force: this.interactionForce,
          type: this.interactionMode,
        });
      }
    } else if (event.touches.length === 2) {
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

  private onKeyDown(event: KeyboardEvent): void {
    switch (event.key) {
      case ' ':
        window.dispatchEvent(new CustomEvent('togglePause'));
        break;
      case 'r':
      case 'R':
        window.dispatchEvent(new CustomEvent('resetCamera'));
        break;
      case 'f':
      case 'F':
        window.dispatchEvent(new CustomEvent('toggleFullscreen'));
        break;
      case '1':
      case '2':
      case '3':
      case '4':
      case '5':
      case '6':
        window.dispatchEvent(new CustomEvent('switchStyle', {
          detail: parseInt(event.key) - 1,
        }));
        break;
    }
  }

  private getWorldPosition(screenPos: THREE.Vector2): THREE.Vector3 | null {
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(screenPos, this.camera);

    const intersects = raycaster.intersectObject(this.particleMesh);
    if (intersects.length > 0) {
      return intersects[0].point;
    }

    const direction = raycaster.ray.direction;
    return raycaster.ray.origin.clone().add(direction.multiplyScalar(30));
  }

  setInteractionMode(mode: 'attract' | 'repel' | 'flow'): void {
    this.interactionMode = mode;
  }

  setInteractionForce(force: number): void {
    this.interactionForce = force;
  }

  setMouseInteractionEnabled(enabled: boolean): void {
    this.mouseInteractionEnabled = enabled;
    if (!enabled) {
      this.onInteraction?.({ position: null, force: 0, type: 'attract' });
    }
  }

  setOnInteraction(callback: (data: InteractionData) => void): void {
    this.onInteraction = callback;
  }

  setOnPulse(callback: (data: InteractionData) => void): void {
    this.onPulse = callback;
  }

  setOnRotate(callback: (deltaX: number, deltaY: number) => void): void {
    this.onRotate = callback;
  }

  setOnZoom(callback: (delta: number) => void): void {
    this.onZoom = callback;
  }

  dispose(): void {
    this.canvas.removeEventListener('mousedown', this.boundMouseDown);
    this.canvas.removeEventListener('mousemove', this.boundMouseMove);
    this.canvas.removeEventListener('mouseup', this.boundMouseUp);
    this.canvas.removeEventListener('wheel', this.boundWheel);
    this.canvas.removeEventListener('touchstart', this.boundTouchStart);
    this.canvas.removeEventListener('touchmove', this.boundTouchMove);
    this.canvas.removeEventListener('touchend', this.boundTouchEnd);
    window.removeEventListener('keydown', this.boundKeyDown);
  }
}
