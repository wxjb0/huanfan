import * as THREE from 'three';
import * as TWEEN from '@tweenjs/tween.js';

export class OrbitalCamera {
  public camera: THREE.PerspectiveCamera;
  private target: THREE.Vector3;

  // 相机参数
  private radius: number;
  private theta: number;
  private phi: number;
  private minRadius: number;
  private maxRadius: number;
  private minPhi: number;
  private maxPhi: number;

  // 自动旋转
  private autoRotateEnabled: boolean = true;
  private autoRotateSpeed: number = 0.5;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.1, 1000);
    this.target = new THREE.Vector3(0, 0, 0);

    this.radius = 35;
    this.theta = 0.3;
    this.phi = Math.PI / 2.8;
    this.minRadius = 15;
    this.maxRadius = 100;
    this.minPhi = 0.1;
    this.maxPhi = Math.PI - 0.1;

    this.updateCameraPosition();

    // 监听窗口大小变化
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
    });
  }

  // 旋转
  rotate(deltaTheta: number, deltaPhi: number): void {
    this.theta += deltaTheta;
    this.phi = Math.max(this.minPhi, Math.min(this.maxPhi, this.phi + deltaPhi));
    this.updateCameraPosition();
  }

  // 缩放
  zoom(deltaRadius: number): void {
    this.radius = Math.max(this.minRadius, Math.min(this.maxRadius, this.radius + deltaRadius));
    this.updateCameraPosition();
  }

  getRadius(): number {
    return this.radius;
  }

  setRadius(newRadius: number): void {
    this.radius = Math.max(this.minRadius, Math.min(this.maxRadius, newRadius));
    this.updateCameraPosition();
  }

  getTheta(): number {
    return this.theta;
  }

  setTheta(value: number): void {
    this.theta = value;
    this.updateCameraPosition();
  }

  getPhi(): number {
    return this.phi;
  }

  setPhi(value: number): void {
    this.phi = Math.max(this.minPhi, Math.min(this.maxPhi, value));
    this.updateCameraPosition();
  }

  // 更新相机位置
  private updateCameraPosition(): void {
    this.camera.position.x = this.target.x + this.radius * Math.sin(this.phi) * Math.cos(this.theta);
    this.camera.position.y = this.target.y + this.radius * Math.cos(this.phi);
    this.camera.position.z = this.target.z + this.radius * Math.sin(this.phi) * Math.sin(this.theta);

    this.camera.lookAt(this.target);
  }

  // 自动旋转
  autoRotate(deltaTime: number): void {
    if (this.autoRotateEnabled) {
      this.rotate(this.autoRotateSpeed * deltaTime * 0.1, 0);
    }
  }

  // 设置自动旋转
  setAutoRotate(enabled: boolean, speed?: number): void {
    this.autoRotateEnabled = enabled;
    if (speed !== undefined) {
      this.autoRotateSpeed = speed;
    }
  }

  // 平滑过渡到目标位置
  animateTo(targetRadius: number, targetTheta: number, targetPhi: number, duration: number): void {
    new TWEEN.Tween({
      radius: this.radius,
      theta: this.theta,
      phi: this.phi
    })
    .to({
      radius: targetRadius,
      theta: targetTheta,
      phi: targetPhi
    }, duration)
    .easing(TWEEN.Easing.Cubic.InOut)
    .onUpdate((obj: any) => {
      this.radius = obj.radius;
      this.theta = obj.theta;
      this.phi = obj.phi;
      this.updateCameraPosition();
    })
    .start();
  }

  // 重置相机
  reset(): void {
    this.animateTo(50, 0, Math.PI / 4, 800);
  }

  // 对准目标
  lookAtTarget(target: THREE.Vector3): void {
    this.target.copy(target);
    this.updateCameraPosition();
  }
}
