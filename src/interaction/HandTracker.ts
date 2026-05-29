export interface HandLandmark {
  x: number; // 0-1, normalized
  y: number;
  z: number;
}

export interface HandTrackingResult {
  detected: boolean;
  landmarks: HandLandmark[];
  palmCenter: HandLandmark | null;
  indexFingerTip: HandLandmark | null;
  isGrabbing: boolean;
}

// MediaPipe Hands loaded from CDN
declare const Hands: any;
declare const Camera: any;

export class HandTracker {
  private hands: any;
  private camera: any;
  private videoElement: HTMLVideoElement;
  private canvasElement: HTMLCanvasElement | null = null;
  private canvasCtx: CanvasRenderingContext2D | null = null;

  private isRunning: boolean = false;
  private onTracking: ((result: HandTrackingResult) => void) | null = null;
  private grabThreshold: number = 0.08;

  constructor() {
    this.videoElement = document.createElement('video');
    this.videoElement.style.display = 'none';
    document.body.appendChild(this.videoElement);
  }

  async start(canvasElement?: HTMLCanvasElement): Promise<boolean> {
    try {
      // Load MediaPipe Hands from CDN
      await this.loadScript('https://cdn.jsdelivr.net/npm/@mediapipe/hands/hands.js');
      await this.loadScript('https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js');

      // Create Hands instance
      this.hands = new (window as any).Hands({
        locateFile: (file: string) => {
          return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
        }
      });

      this.hands.setOptions({
        maxNumHands: 1,
        modelComplexity: 0,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });

      this.hands.onResults((results: any) => this.onResults(results));

      // Get camera stream
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'user' }
      });

      this.videoElement.srcObject = stream;
      this.videoElement.play();

      if (canvasElement) {
        this.canvasElement = canvasElement;
        this.canvasCtx = canvasElement.getContext('2d');
      }

      // Create Camera instance
      this.camera = new (window as any).Camera(this.videoElement, {
        onFrame: async () => {
          if (this.isRunning && this.hands) {
            await this.hands.send({ image: this.videoElement });
          }
        },
        width: 640,
        height: 480,
      });

      await this.camera.start();
      this.isRunning = true;

      return true;
    } catch (error) {
      console.error('Failed to start hand tracking:', error);
      return false;
    }
  }

  private loadScript(src: string): Promise<void> {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) {
        resolve();
        return;
      }
      const script = document.createElement('script');
      script.src = src;
      script.crossOrigin = 'anonymous';
      script.onload = () => resolve();
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  stop(): void {
    this.isRunning = false;
    if (this.camera) {
      this.camera.stop();
    }
    if (this.videoElement.srcObject) {
      const tracks = (this.videoElement.srcObject as MediaStream).getTracks();
      tracks.forEach(track => track.stop());
    }
  }

  private onResults(results: any): void {
    if (this.canvasCtx && this.canvasElement) {
      this.drawHand(results);
    }
    const trackingResult = this.processResults(results);
    if (this.onTracking) {
      this.onTracking(trackingResult);
    }
  }

  private processResults(results: any): HandTrackingResult {
    const defaultResult: HandTrackingResult = {
      detected: false, landmarks: [], palmCenter: null, indexFingerTip: null, isGrabbing: false,
    };

    if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
      return defaultResult;
    }

    const landmarks = results.multiHandLandmarks[0];
    const handLandmarks: HandLandmark[] = landmarks.map((l: any) => ({ x: l.x, y: l.y, z: l.z }));
    const palmCenter = handLandmarks[0];
    const indexFingerTip = handLandmarks[8];

    // Grab detection
    const thumbTip = handLandmarks[4];
    const indexTip = handLandmarks[8];
    const distance = Math.sqrt(
      Math.pow(thumbTip.x - indexTip.x, 2) +
      Math.pow(thumbTip.y - indexTip.y, 2) +
      Math.pow(thumbTip.z - indexTip.z, 2)
    );

    return {
      detected: true,
      landmarks: handLandmarks,
      palmCenter,
      indexFingerTip,
      isGrabbing: distance < this.grabThreshold,
    };
  }

  private drawHand(results: any): void {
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

  setOnTracking(callback: (result: HandTrackingResult) => void): void {
    this.onTracking = callback;
  }

  isActive(): boolean {
    return this.isRunning;
  }

  dispose(): void {
    this.stop();
    this.videoElement.remove();
  }
}
