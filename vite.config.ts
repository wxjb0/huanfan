import { defineConfig } from 'vite';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'path';

export default defineConfig({
  base: './',
  // 模型加载器按文件名寻找同目录的二进制资源。保持原名，手动启用时再请求。
  plugins: [{
    name: 'local-mediapipe-hands',
    apply: 'build',
    generateBundle() {
      const dir = resolve(__dirname, 'node_modules/@mediapipe/hands');
      for (const name of readdirSync(dir)) {
        if (!/^(hands[._].+|hand_landmark_lite.tflite)$/.test(name)) continue;
        this.emitFile({ type: 'asset', fileName: 'hands/' + name, source: readFileSync(resolve(dir, name)) });
      }
    },
  }],
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
  },
  server: {
    port: 3000,
    open: true,
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
});
