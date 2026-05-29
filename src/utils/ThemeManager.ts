import * as THREE from 'three';
import * as TWEEN from '@tweenjs/tween.js';
import { ThemeConfig } from '../types';

// 预定义主题
export const themes: Record<string, ThemeConfig> = {
  gold: {
    name: '金色主题',
    colors: {
      primary: new THREE.Color(0xffa500),
      secondary: new THREE.Color(0xff6600),
      accent: new THREE.Color(0xffcc00),
      background: new THREE.Color(0x000000),
      particles: {
        sphere: [
          new THREE.Color(0xffa500),
          new THREE.Color(0xff6600),
          new THREE.Color(0xffcc00),
        ],
        ring: [
          new THREE.Color(0xffffff),
          new THREE.Color(0xccddff),
        ],
        background: [
          new THREE.Color(0xffffff),
          new THREE.Color(0xaabbcc),
        ],
      },
    },
    bloom: {
      intensity: 1.0,
      threshold: 0.6,
    },
  },
  blue: {
    name: '蓝色主题',
    colors: {
      primary: new THREE.Color(0x0066cc),
      secondary: new THREE.Color(0x0099ff),
      accent: new THREE.Color(0x00ccff),
      background: new THREE.Color(0x000011),
      particles: {
        sphere: [
          new THREE.Color(0x0066cc),
          new THREE.Color(0x0099ff),
          new THREE.Color(0x00ccff),
        ],
        ring: [
          new THREE.Color(0xffffff),
          new THREE.Color(0xaaddff),
        ],
        background: [
          new THREE.Color(0xffffff),
          new THREE.Color(0x6699cc),
        ],
      },
    },
    bloom: {
      intensity: 0.9,
      threshold: 0.6,
    },
  },
  purple: {
    name: '紫色主题',
    colors: {
      primary: new THREE.Color(0x9933cc),
      secondary: new THREE.Color(0xcc66ff),
      accent: new THREE.Color(0xff99ff),
      background: new THREE.Color(0x110011),
      particles: {
        sphere: [
          new THREE.Color(0x9933cc),
          new THREE.Color(0xcc66ff),
          new THREE.Color(0xff99ff),
        ],
        ring: [
          new THREE.Color(0xffffff),
          new THREE.Color(0xddccff),
        ],
        background: [
          new THREE.Color(0xffffff),
          new THREE.Color(0x9966cc),
        ],
      },
    },
    bloom: {
      intensity: 1.1,
      threshold: 0.5,
    },
  },
  rainbow: {
    name: '彩虹主题',
    colors: {
      primary: new THREE.Color(0xff0000),
      secondary: new THREE.Color(0x00ff00),
      accent: new THREE.Color(0x0000ff),
      background: new THREE.Color(0x000000),
      particles: {
        sphere: [
          new THREE.Color(0xff0000),
          new THREE.Color(0xff9900),
          new THREE.Color(0xffff00),
          new THREE.Color(0x00ff00),
          new THREE.Color(0x0099ff),
          new THREE.Color(0x9900ff),
        ],
        ring: [
          new THREE.Color(0xffffff),
        ],
        background: [
          new THREE.Color(0xffffff),
        ],
      },
    },
    bloom: {
      intensity: 1.2,
      threshold: 0.5,
    },
  },
};

export class ThemeManager {
  private currentTheme: ThemeConfig;
  private onThemeChange: ((theme: ThemeConfig) => void) | null = null;

  constructor() {
    this.currentTheme = themes.gold;
  }

  getCurrentTheme(): ThemeConfig {
    return this.currentTheme;
  }

  setTheme(themeName: string): void {
    if (themes[themeName]) {
      this.currentTheme = themes[themeName];
      if (this.onThemeChange) {
        this.onThemeChange(this.currentTheme);
      }
    }
  }

  transitionTo(themeName: string, duration: number = 500): void {
    if (!themes[themeName]) return;

    const targetTheme = themes[themeName];
    const startColors = {
      primary: this.currentTheme.colors.primary.clone(),
      secondary: this.currentTheme.colors.secondary.clone(),
      accent: this.currentTheme.colors.accent.clone(),
      background: this.currentTheme.colors.background.clone(),
    };

    new TWEEN.Tween({ t: 0 })
      .to({ t: 1 }, duration)
      .easing(TWEEN.Easing.Cubic.InOut)
      .onUpdate((obj: any) => {
        const t = obj.t;

        const primary = startColors.primary.clone().lerp(targetTheme.colors.primary, t);
        const secondary = startColors.secondary.clone().lerp(targetTheme.colors.secondary, t);
        const accent = startColors.accent.clone().lerp(targetTheme.colors.accent, t);
        const background = startColors.background.clone().lerp(targetTheme.colors.background, t);

        // 创建临时主题配置
        const tempTheme: ThemeConfig = {
          ...targetTheme,
          colors: {
            ...targetTheme.colors,
            primary,
            secondary,
            accent,
            background,
          },
        };

        if (this.onThemeChange) {
          this.onThemeChange(tempTheme);
        }
      })
      .onComplete(() => {
        this.currentTheme = targetTheme;
      })
      .start();
  }

  setOnThemeChange(callback: (theme: ThemeConfig) => void): void {
    this.onThemeChange = callback;
  }

  getThemeNames(): string[] {
    return Object.keys(themes);
  }

  getThemeName(key: string): string {
    return themes[key]?.name || key;
  }
}
