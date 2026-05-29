import * as THREE from 'three';

// 粒子数据结构
export interface ParticleData {
  positions: Float32Array;
  velocities: Float32Array;
  accelerations: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
  lifetimes: Float32Array;
  ages: Float32Array;
  targetPositions: Float32Array;
}

// 粒子配置
export interface ParticleConfig {
  count: number;
  emitterType: 'sphere' | 'ring' | 'point';
  sphereRadius: number;
  ringRadius: number;
  ringWidth: number;
  ringAngle: number;
  gravity: number;
  friction: number;
  returnForce: number;
  returnSpeed: number;
  interactionRadius: number;
  interactionForce: number;
}

// 交互数据
export interface InteractionData {
  position: THREE.Vector3 | null;
  force: number;
  type: 'attract' | 'repel' | 'flow';
  // 超新星爆发
  explosionTime?: number;    // 爆发开始时间（秒）
  explosionPos?: THREE.Vector3; // 爆发中心位置
  explosionForce?: number;   // 爆发强度
}

// 主题配置
export interface ThemeConfig {
  name: string;
  colors: {
    primary: THREE.Color;
    secondary: THREE.Color;
    accent: THREE.Color;
    background: THREE.Color;
    particles: {
      sphere: THREE.Color[];
      ring: THREE.Color[];
      background: THREE.Color[];
    };
  };
  bloom: {
    intensity: number;
    threshold: number;
  };
}

// 应用状态
export interface AppState {
  particleCount: number;
  emitterType: 'sphere' | 'ring' | 'point';
  bloomIntensity: number;
  dofEnabled: boolean;
  dofFocus: number;
  motionBlurEnabled: boolean;
  interactionMode: 'attract' | 'repel' | 'flow';
  interactionForce: number;
  interactionRadius: number;
  autoRotate: boolean;
  autoRotateSpeed: number;
  showUI: boolean;
  showStats: boolean;
  fullscreen: boolean;
  currentTheme: string;
}

// Toast 选项
export interface ToastOptions {
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
  duration?: number;
}

// 涟漪效果
export interface Ripple {
  position: THREE.Vector3;
  radius: number;
  maxRadius: number;
  alpha: number;
  startTime: number;
}
