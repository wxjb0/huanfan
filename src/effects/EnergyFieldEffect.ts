import * as THREE from 'three';

const MAX_RINGS = 8;
const EXPANSION_SPEED = 12;
const MAX_RADIUS = 40;
const RING_SEGMENTS = 128;
const SPAWN_STAGGER = 0.15;
const RINGS_PER_INTERACTION = 3;
const INITIAL_ALPHA = 0.62;

// 交互涟漪颜色映射
const RIPPLE_COLORS: Record<string, THREE.Color> = {
  attract: new THREE.Color(0.42, 0.58, 0.72),
  repel: new THREE.Color(0.86, 0.58, 0.48),
  flow: new THREE.Color(0.52, 0.72, 0.68),
};

interface RingState {
  active: boolean;
  radius: number;
  alpha: number;
  color: THREE.Color;
  spawnTime: number;
}

const VERTEX_SHADER = `
  uniform float uRadius;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 scaled = vec3(position.xy * uRadius, 0.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(scaled, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  uniform vec3 uColor;
  uniform float uAlpha;
  varying vec2 vUv;

  void main() {
    float edgeDist = min(vUv.x, 1.0 - vUv.x);
    float glow = smoothstep(0.0, 0.3, edgeDist) * (1.0 - smoothstep(0.3, 0.5, edgeDist));
    float rim = smoothstep(0.7, 1.0, vUv.x) * 0.42;

    float alpha = (glow + rim) * uAlpha;
    gl_FragColor = vec4(uColor * (1.0 + rim * 0.38), alpha);
  }
`;

export class EnergyFieldEffect {
  private rings: THREE.Mesh[] = [];
  private ringStates: RingState[] = [];
  private sharedGeometry: THREE.RingGeometry;
  private group: THREE.Group;
  private staggerTimer: number = 0;
  private pendingRings: number = 0;
  private lastInteractionPos: THREE.Vector3 = new THREE.Vector3();
  private lastInteractionType: 'attract' | 'repel' | 'flow' = 'attract';

  constructor(scene: THREE.Scene) {
    this.group = new THREE.Group();
    scene.add(this.group);

    this.sharedGeometry = new THREE.RingGeometry(0.95, 1.05, RING_SEGMENTS);

    for (let i = 0; i < MAX_RINGS; i++) {
      const material = new THREE.ShaderMaterial({
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        uniforms: {
          uRadius: { value: 0 },
          uColor: { value: new THREE.Color(0.3, 0.5, 1.0) },
          uAlpha: { value: 0 },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
        side: THREE.DoubleSide,
      });

      const mesh = new THREE.Mesh(this.sharedGeometry, material);
      mesh.renderOrder = 2;
      mesh.visible = false;
      this.group.add(mesh);
      this.rings.push(mesh);
      this.ringStates.push({
        active: false,
        radius: 0,
        alpha: 0,
        color: new THREE.Color(),
        spawnTime: 0,
      });
    }
  }

  trigger(position: THREE.Vector3, type: 'attract' | 'repel' | 'flow'): void {
    this.lastInteractionPos.copy(position);
    this.lastInteractionType = type;
    this.pendingRings = RINGS_PER_INTERACTION;
    this.staggerTimer = 0;
  }

  update(deltaTime: number, camera: THREE.PerspectiveCamera): void {
    if (this.pendingRings > 0) {
      this.staggerTimer -= deltaTime;
      if (this.staggerTimer <= 0) {
        this.spawnRing(this.lastInteractionPos, this.lastInteractionType);
        this.pendingRings--;
        this.staggerTimer = SPAWN_STAGGER;
      }
    }

    for (let i = 0; i < MAX_RINGS; i++) {
      const state = this.ringStates[i];
      const mesh = this.rings[i];
      if (!state.active) continue;

      state.radius += EXPANSION_SPEED * deltaTime;
      state.alpha = INITIAL_ALPHA * (1 - state.radius / MAX_RADIUS);

      if (state.radius >= MAX_RADIUS || state.alpha <= 0) {
        state.active = false;
        mesh.visible = false;
        continue;
      }

      const mat = mesh.material as THREE.ShaderMaterial;
      mat.uniforms.uRadius.value = state.radius;
      mat.uniforms.uAlpha.value = state.alpha;

      mesh.lookAt(camera.position);
    }
  }

  private acquireRing(): number {
    for (let i = 0; i < MAX_RINGS; i++) {
      if (!this.ringStates[i].active) return i;
    }
    return 0;
  }

  private spawnRing(position: THREE.Vector3, type: 'attract' | 'repel' | 'flow'): void {
    const idx = this.acquireRing();
    const state = this.ringStates[idx];
    const mesh = this.rings[idx];
    const color = RIPPLE_COLORS[type] || RIPPLE_COLORS.attract;

    state.active = true;
    state.radius = 0.5;
    state.alpha = INITIAL_ALPHA;
    state.color.copy(color);
    state.spawnTime = performance.now();

    mesh.position.copy(position);
    mesh.visible = true;

    const mat = mesh.material as THREE.ShaderMaterial;
    mat.uniforms.uRadius.value = state.radius;
    mat.uniforms.uColor.value.copy(color);
    mat.uniforms.uAlpha.value = state.alpha;
  }

  dispose(): void {
    this.sharedGeometry.dispose();
    for (const mesh of this.rings) {
      (mesh.material as THREE.ShaderMaterial).dispose();
    }
    this.group.clear();
  }
}
