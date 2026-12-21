/// <reference types="vite/client" />
import type { Hands, Results } from '@mediapipe/hands';
import type { HandFrame } from './HandGestures';

const assets = new URL(import.meta.env.DEV ? './node_modules/@mediapipe/hands/' : './hands/', document.baseURI);
let library: Promise<typeof Hands> | undefined;

function loadHands(): Promise<typeof Hands> {
  library ??= new Promise<typeof Hands>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL('hands.js', assets).href;
    script.onload = () => {
      const Model = (window as Window & { Hands?: typeof Hands }).Hands;
      if (Model) resolve(Model);
      else reject(new Error('手势组件未初始化'));
    };
    script.onerror = () => reject(new Error('手势组件加载失败'));
    document.head.append(script);
  }).catch(error => {
    library = undefined;
    throw error;
  });
  return library;
}

export class HandTracker {
  private videoElement = document.createElement('video');
  private canvasElement?: HTMLCanvasElement;
  private canvasCtx?: CanvasRenderingContext2D | null;
  private session = 0;
  private frameId = 0;
  private stream?: MediaStream;
  private hands?: Hands;
  private pending?: Promise<void>;
  private closing = Promise.resolve();
  private onTracking?: (frame: HandFrame) => void;
  onError?: () => void;

  setOnTracking(callback: (frame: HandFrame) => void): void {
    this.onTracking = callback;
  }

  async start(canvas?: HTMLCanvasElement, twoHands = false): Promise<boolean> {
    this.stop();
    const id = this.session;
    const fail = () => {
      if (id !== this.session) return;
      this.stop();
      this.onError?.();
    };
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' }, audio: false,
      });
      // 权限弹窗未关闭时也可以取消；过期的流一经返回就释放。
      if (id !== this.session) {
        stream.getTracks().forEach(track => track.stop());
        return false;
      }
      this.stream = stream;
      const video = this.videoElement;
      stream.getVideoTracks()[0].addEventListener('ended', fail, { once: true });
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;
      const [Model] = await Promise.all([loadHands(), video.play(), this.closing]);
      if (id !== this.session) return false;
      const hands = this.hands = new Model({ locateFile: file => new URL(file, assets).href });
      this.canvasElement = canvas;
      this.canvasCtx = canvas?.getContext('2d');
      hands.setOptions({
        maxNumHands: twoHands ? 2 : 1, modelComplexity: 0,
        minDetectionConfidence: 0.6, minTrackingConfidence: 0.55,
      });
      hands.onResults(results => {
        if (id !== this.session) return;
        if (canvas) this.drawHand(results);
        this.onTracking?.({
          hands: results.multiHandLandmarks ?? [],
          aspect: video.videoWidth / video.videoHeight || 4 / 3,
        });
      });
      this.pending = hands.initialize();
      await this.pending;
      if (id !== this.session) return false;
      let next = 0;
      let lastTime = -1;
      const process = async (now: number) => {
        if (id !== this.session) return;
        if (now >= next && video.readyState >= 2 && video.currentTime !== lastTime) {
          next = now + 50;
          lastTime = video.currentTime;
          try {
            this.pending = hands.send({ image: video });
            await this.pending;
          } catch {
            fail();
            return;
          }
        }
        if (id === this.session) this.frameId = requestAnimationFrame(process);
      };
      this.frameId = requestAnimationFrame(process);
      return true;
    } catch {
      if (id === this.session) this.stop();
      return false;
    }
  }

  stop(): void {
    ++this.session;
    cancelAnimationFrame(this.frameId);
    this.stream?.getTracks().forEach(track => track.stop());
    this.stream = undefined;
    this.videoElement.srcObject = null;
    const previous = this.hands;
    if (previous) {
      this.closing = Promise.resolve(this.pending).catch(() => {}).then(() => previous.close()).catch(() => {});
    }
    this.hands = undefined;
    this.pending = undefined;
    if (this.canvasElement) this.canvasCtx?.clearRect(0, 0, this.canvasElement.width, this.canvasElement.height);
  }

  private drawHand(results: Results): void {
    if (!this.canvasCtx || !this.canvasElement) return;
    const ctx = this.canvasCtx;
    const canvas = this.canvasElement;

    ctx.save();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(results.image, 0, 0, canvas.width, canvas.height);
    ctx.restore();

    if (results.multiHandLandmarks) {
      for (const landmarks of results.multiHandLandmarks) {
        ctx.strokeStyle = '#00FF00';
        ctx.lineWidth = 2;

        const connections = [
          [0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],
          [0,9],[9,10],[10,11],[11,12],[0,13],[13,14],[14,15],[15,16],
          [0,17],[17,18],[18,19],[19,20],[5,9],[9,13],[13,17],
        ];

        for (const [i, j] of connections) {
          const start = landmarks[i];
          const end = landmarks[j];
          ctx.beginPath();
          ctx.moveTo((1 - start.x) * canvas.width, start.y * canvas.height);
          ctx.lineTo((1 - end.x) * canvas.width, end.y * canvas.height);
          ctx.stroke();
        }

        ctx.fillStyle = '#FF0000';
        for (const landmark of landmarks) {
          ctx.beginPath();
          ctx.arc((1 - landmark.x) * canvas.width, landmark.y * canvas.height, 3, 0, 2 * Math.PI);
          ctx.fill();
        }

        ctx.fillStyle = '#FFFF00';
        ctx.beginPath();
        ctx.arc((1 - landmarks[8].x) * canvas.width, landmarks[8].y * canvas.height, 5, 0, 2 * Math.PI);
        ctx.fill();
      }
    }
  }

}
