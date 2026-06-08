import * as THREE from 'three';
import { StyleConfig } from '../types';

// 预定义风格 - 每种风格有鲜明的视觉差异
export const styles: Record<string, StyleConfig> = {
  original: {
    name: '幻方',
    description: '原始的橙红恒星，经典恒星效果',
    colors: {
      primary: new THREE.Color(0xffd700),  // 金色
      secondary: new THREE.Color(0xffa500), // 橙色
      accent: new THREE.Color(0xffb347),   // 浅橙色
      background: new THREE.Color(0x000000),
      particles: {
        sphere: [
          new THREE.Color(0xffd700),  // 金色
          new THREE.Color(0xffa500),  // 橙色
          new THREE.Color(0xff8c00),  // 深橙
          new THREE.Color(0xffb347),  // 浅橙
        ],
        ring: [
          new THREE.Color(0xffffff),  // 白色
          new THREE.Color(0xe8f4fd),  // 浅蓝
          new THREE.Color(0xd4e6f1),  // 淡蓝
        ],
        background: [
          new THREE.Color(0xffffff),  // 白色
          new THREE.Color(0xe8f4fd),  // 浅蓝
        ],
      },
    },
    bloom: {
      intensity: 0.6,
      threshold: 0.65,
    },
  },
  aurora: {
    name: '极光',
    description: '北极光般的翡翠绿与冰蓝',
    colors: {
      primary: new THREE.Color(0x33cc77),
      secondary: new THREE.Color(0x3399dd),
      accent: new THREE.Color(0x66bb33),
      background: new THREE.Color(0x001a00),
      particles: {
        sphere: [
          new THREE.Color(0x33cc66),
          new THREE.Color(0x33ccaa),
          new THREE.Color(0x3399cc),
          new THREE.Color(0x55aa33),
        ],
        ring: [
          new THREE.Color(0x33aa88),
          new THREE.Color(0x33bbaa),
        ],
        background: [
          new THREE.Color(0x339977),
          new THREE.Color(0x338877),
          new THREE.Color(0x33aa88),
        ],
      },
    },
    bloom: {
      intensity: 0.4,
      threshold: 0.65,
    },
  },
  stardust: {
    name: '星尘',
    description: '柔和的银白星尘，梦幻般的银河光晕',
    colors: {
      primary: new THREE.Color(0xddeeff),
      secondary: new THREE.Color(0xccddff),
      accent: new THREE.Color(0xbbccff),
      background: new THREE.Color(0x050510),
      particles: {
        sphere: [
          new THREE.Color(0xe8e8f0),
          new THREE.Color(0xddddff),
          new THREE.Color(0xccccdd),
        ],
        ring: [
          new THREE.Color(0xccccdd),
          new THREE.Color(0xbbbbcc),
        ],
        background: [
          new THREE.Color(0xddeeff),
          new THREE.Color(0xccccdd),
          new THREE.Color(0xbbbbcc),
        ],
      },
    },
    bloom: {
      intensity: 0.35,
      threshold: 0.65,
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
