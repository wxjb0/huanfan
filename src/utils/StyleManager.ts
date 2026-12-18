import * as THREE from 'three';
import { StyleConfig } from '../types';

// 流星雨只保留一套主视觉，让情绪和故事成为页面的唯一切换轴。
export const styles: Record<string, StyleConfig> = {
  meteor: {
    name: '私人流星雨',
    description: '深空蓝、月白和低饱和香槟金组成的夜空主题',
    colors: {
      primary: new THREE.Color(0xf2d6a2),
      secondary: new THREE.Color(0x9ebbd0),
      accent: new THREE.Color(0xdce6eb),
      background: new THREE.Color(0x03050d),
      particles: {
        sphere: [
          new THREE.Color(0xf4ead3),
          new THREE.Color(0xf2d6a2),
          new THREE.Color(0xb4cbdc),
        ],
        ring: [
          new THREE.Color(0xe8eef0),
          new THREE.Color(0xb7cede),
          new THREE.Color(0xe4c991),
        ],
        background: [
          new THREE.Color(0xdce6eb),
          new THREE.Color(0x9ebbd0),
          new THREE.Color(0xe4c991),
        ],
      },
    },
    bloom: {
      intensity: 0.62,
      threshold: 0.6,
    },
  },
};

export class StyleManager {
  private currentStyle: StyleConfig = styles.meteor;
  private onStyleChange: ((style: StyleConfig) => void) | null = null;

  getCurrentStyle(): StyleConfig {
    return this.currentStyle;
  }

  setOnStyleChange(callback: (style: StyleConfig) => void): void {
    this.onStyleChange = callback;
  }

  setStyle(styleName: string): void {
    if (!styles[styleName]) return;
    this.currentStyle = styles[styleName];
    this.onStyleChange?.(this.currentStyle);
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
