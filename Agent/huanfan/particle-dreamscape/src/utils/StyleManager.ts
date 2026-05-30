import * as THREE from 'three';
import * as TWEEN from '@tweenjs/tween.js';
import { StyleConfig } from '../types';

// 预定义风格 - 每种风格有鲜明的视觉差异
export const styles: Record<string, StyleConfig> = {
  original: {
    name: '幻方',
    description: '原始的橙红恒星，经典恒星效果',
    colors: {
      primary: new THREE.Color(0xffaa44),
      secondary: new THREE.Color(0xff8833),
      accent: new THREE.Color(0xffcc66),
      background: new THREE.Color(0x000000),
      particles: {
        sphere: [
          new THREE.Color(0xffaa44),
          new THREE.Color(0xff8833),
          new THREE.Color(0xff6622),
          new THREE.Color(0xffcc66),
        ],
        ring: [
          new THREE.Color(0xdddddd),
          new THREE.Color(0xcccccc),
          new THREE.Color(0xbbbbdd),
        ],
        background: [
          new THREE.Color(0xffffff),
          new THREE.Color(0xaabbcc),
        ],
      },
    },
    bloom: {
      intensity: 0.5,
      threshold: 0.7,
    },
    particle: {
      speed: 1.0,
      density: 1.0,
      size: 1.0,
      glow: 1.0,
    },
    camera: {
      autoRotateSpeed: 0.5,
      distance: 35,
      fov: 60,
    },
  },
  classic: {
    name: '经典',
    description: '温暖的金色粒子，优雅的旋转',
    colors: {
      primary: new THREE.Color(0xffa500),
      secondary: new THREE.Color(0xff6600),
      accent: new THREE.Color(0xffcc00),
      background: new THREE.Color(0x000000),
      particles: {
        sphere: [
          new THREE.Color(0xffa500),
          new THREE.Color(0xff8800),
          new THREE.Color(0xffcc00),
        ],
        ring: [
          new THREE.Color(0xffffff),
          new THREE.Color(0xeeeeff),
        ],
        background: [
          new THREE.Color(0xffffff),
          new THREE.Color(0xccccdd),
        ],
      },
    },
    bloom: {
      intensity: 0.5,
      threshold: 0.7,
    },
    particle: {
      speed: 1.0,
      density: 1.0,
      size: 1.0,
      glow: 1.0,
    },
    camera: {
      autoRotateSpeed: 0.5,
      distance: 35,
      fov: 60,
    },
  },
  aurora: {
    name: '极光',
    description: '北极光般的翡翠绿与电光蓝',
    colors: {
      primary: new THREE.Color(0x00ff88),
      secondary: new THREE.Color(0x00ccff),
      accent: new THREE.Color(0x88ff00),
      background: new THREE.Color(0x001a00),
      particles: {
        sphere: [
          new THREE.Color(0x00ff66),
          new THREE.Color(0x00ffcc),
          new THREE.Color(0x00ccff),
          new THREE.Color(0x66ff00),
        ],
        ring: [
          new THREE.Color(0x00ffaa),
          new THREE.Color(0x00ffdd),
        ],
        background: [
          new THREE.Color(0x00ff88),
          new THREE.Color(0x00ccaa),
          new THREE.Color(0x00ffcc),
        ],
      },
    },
    bloom: {
      intensity: 0.6,
      threshold: 0.6,
    },
    particle: {
      speed: 0.8,
      density: 1.2,
      size: 1.1,
      glow: 1.5,
    },
    camera: {
      autoRotateSpeed: 0.3,
      distance: 38,
      fov: 65,
    },
  },
  stardust: {
    name: '星尘',
    description: '纯白星尘，梦幻般的银河光晕',
    colors: {
      primary: new THREE.Color(0xffffff),
      secondary: new THREE.Color(0xddddff),
      accent: new THREE.Color(0xccccff),
      background: new THREE.Color(0x050510),
      particles: {
        sphere: [
          new THREE.Color(0xffffff),
          new THREE.Color(0xeeeeff),
          new THREE.Color(0xddddff),
        ],
        ring: [
          new THREE.Color(0xffffff),
          new THREE.Color(0xffffff),
        ],
        background: [
          new THREE.Color(0xffffff),
          new THREE.Color(0xeeeeff),
          new THREE.Color(0xddddff),
        ],
      },
    },
    bloom: {
      intensity: 0.7,
      threshold: 0.5,
    },
    particle: {
      speed: 0.6,
      density: 1.5,
      size: 0.8,
      glow: 2.0,
    },
    camera: {
      autoRotateSpeed: 0.2,
      distance: 40,
      fov: 70,
    },
  },
  inferno: {
    name: '火焰',
    description: '炽热的岩浆红与烈焰橙',
    colors: {
      primary: new THREE.Color(0xff2200),
      secondary: new THREE.Color(0xff6600),
      accent: new THREE.Color(0xffaa00),
      background: new THREE.Color(0x1a0000),
      particles: {
        sphere: [
          new THREE.Color(0xff0000),
          new THREE.Color(0xff3300),
          new THREE.Color(0xff6600),
          new THREE.Color(0xff9900),
        ],
        ring: [
          new THREE.Color(0xff4400),
          new THREE.Color(0xff8800),
        ],
        background: [
          new THREE.Color(0xff2200),
          new THREE.Color(0xff5500),
          new THREE.Color(0xff8800),
        ],
      },
    },
    bloom: {
      intensity: 0.65,
      threshold: 0.55,
    },
    particle: {
      speed: 1.5,
      density: 1.3,
      size: 1.3,
      glow: 1.8,
    },
    camera: {
      autoRotateSpeed: 0.8,
      distance: 32,
      fov: 55,
    },
  },
  deepsea: {
    name: '深海',
    description: '深邃的海洋蓝与荧光青',
    colors: {
      primary: new THREE.Color(0x0044ff),
      secondary: new THREE.Color(0x0088ff),
      accent: new THREE.Color(0x00ccff),
      background: new THREE.Color(0x000822),
      particles: {
        sphere: [
          new THREE.Color(0x0055ff),
          new THREE.Color(0x0088ff),
          new THREE.Color(0x00aaff),
          new THREE.Color(0x00ccff),
        ],
        ring: [
          new THREE.Color(0x00bbff),
          new THREE.Color(0x00eeff),
        ],
        background: [
          new THREE.Color(0x0066ff),
          new THREE.Color(0x0099ff),
          new THREE.Color(0x00ccff),
        ],
      },
    },
    bloom: {
      intensity: 0.55,
      threshold: 0.65,
    },
    particle: {
      speed: 0.5,
      density: 1.1,
      size: 0.9,
      glow: 1.4,
    },
    camera: {
      autoRotateSpeed: 0.4,
      distance: 36,
      fov: 62,
    },
  },
};

export class StyleManager {
  private currentStyle: StyleConfig;
  private onStyleChange: ((style: StyleConfig) => void) | null = null;

  constructor() {
    this.currentStyle = styles.original;
  }

  getCurrentStyle(): StyleConfig {
    return this.currentStyle;
  }

  setStyle(styleName: string): void {
    if (styles[styleName]) {
      this.currentStyle = styles[styleName];
      if (this.onStyleChange) {
        this.onStyleChange(this.currentStyle);
      }
    }
  }

  transitionTo(styleName: string, duration: number = 800): void {
    if (!styles[styleName]) return;

    const targetStyle = styles[styleName];
    const startColors = {
      primary: this.currentStyle.colors.primary.clone(),
      secondary: this.currentStyle.colors.secondary.clone(),
      accent: this.currentStyle.colors.accent.clone(),
      background: this.currentStyle.colors.background.clone(),
    };

    const startBloom = { ...this.currentStyle.bloom };

    new TWEEN.Tween({ t: 0 })
      .to({ t: 1 }, duration)
      .easing(TWEEN.Easing.Cubic.InOut)
      .onUpdate((obj: any) => {
        const t = obj.t;

        const primary = startColors.primary.clone().lerp(targetStyle.colors.primary, t);
        const secondary = startColors.secondary.clone().lerp(targetStyle.colors.secondary, t);
        const accent = startColors.accent.clone().lerp(targetStyle.colors.accent, t);
        const background = startColors.background.clone().lerp(targetStyle.colors.background, t);

        // 插值光晕参数
        const bloom = {
          intensity: startBloom.intensity + (targetStyle.bloom.intensity - startBloom.intensity) * t,
          threshold: startBloom.threshold + (targetStyle.bloom.threshold - startBloom.threshold) * t,
        };

        // 创建临时风格配置（使用目标颜色的插值结果）
        const tempStyle: StyleConfig = {
          ...targetStyle,
          colors: {
            primary: primary,
            secondary: secondary,
            accent: accent,
            background: background,
            particles: targetStyle.colors.particles, // 粒子颜色直接使用目标值
          },
          bloom,
        };

        if (this.onStyleChange) {
          this.onStyleChange(tempStyle);
        }
      })
      .onComplete(() => {
        this.currentStyle = targetStyle;
      })
      .start();
  }

  setOnStyleChange(callback: (style: StyleConfig) => void): void {
    this.onStyleChange = callback;
  }

  getStyleNames(): string[] {
    return Object.keys(styles);
  }

  getStyleName(key: string): string {
    return styles[key]?.name || key;
  }

  getStyleDescription(key: string): string {
    return styles[key]?.description || '';
  }
}
