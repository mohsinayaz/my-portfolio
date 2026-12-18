import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CodeSnippet } from '../data/code-snippets';
import { drawEditor, drawKeycap, drawTerminal } from './code-canvas';

/** Where the workstation sits while a given section is on screen. */
export interface ScenePose {
  /** Horizontal position as a share of half the viewport width: -1 is the left edge, 1 the right edge. */
  x: number;
  /** Vertical offset in world units (positive is up). */
  y: number;
  scale: number;
  /** Rotation around the vertical axis, in radians. */
  turn: number;
  /** Visibility, 0 to 1. */
  alpha: number;
}

/** Screen rectangle the editor should fill instead of following a pose (used in the mobile hero). */
export interface SceneAnchor {
  centerX: number;
  centerY: number;
  width: number;
}

export interface DevSceneOptions {
  /** One snippet and one pose per page section, in page order. */
  snippets: CodeSnippet[];
  poses: ScenePose[];
  reducedMotion: boolean;
  /** Fewer floating keycaps on small screens. */
  compact: boolean;
}

const EDITOR_WIDTH = 3.6;
const EDITOR_HEIGHT = 2.52;
const CAMERA_Z = 8;
const FOV = 42;
const TYPING_SPEED = 55; // characters per second

interface Keycap {
  mesh: THREE.Group;
  home: THREE.Vector3;
  phase: number;
  /** 0 to 1: how strongly the pointer is over this key. */
  hover: number;
  /** Seconds since it was pressed; negative when idle. */
  pressed: number;
}

const KEYCAPS: Array<{ label: string; at: [number, number, number]; tone: 'dark' | 'teal' | 'amber' }> = [
  { label: '</>', at: [-1.95, 1.55, 0.5], tone: 'teal' },
  { label: '{ }', at: [1.25, 1.78, 0.3], tone: 'dark' },
  { label: 'TS', at: [2.1, 0.95, -0.3], tone: 'amber' },
  { label: '=>', at: [2.05, -0.8, 0.5], tone: 'dark' },
  { label: 'ng', at: [0.95, -1.8, 0.2], tone: 'teal' },
  { label: '( )', at: [-0.55, 1.85, -0.6], tone: 'dark' },
  { label: '$', at: [-2.15, 0.3, -0.5], tone: 'amber' },
  { label: '[ ]', at: [-0.35, -1.95, 0.8], tone: 'dark' },
];

const TONES = {
  dark: { body: '#123149', label: '#e6f0ef' },
  teal: { body: '#1f9d98', label: '#071421' },
  amber: { body: '#f2a24a', label: '#071421' },
};

/**
 * A floating 3D workstation: a code editor that types a snippet for the section on screen,
 * a terminal in front of it and a ring of glossy keycaps. Scroll moves it from side to side.
 */
export class DevScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);
  private readonly rig = new THREE.Group();
  private readonly editor = new THREE.Group();
  private readonly terminal = new THREE.Group();
  private readonly keycaps: Keycap[] = [];
  private readonly fading: THREE.Material[] = [];
  private readonly disposables: Array<{ dispose(): void }> = [];

  private readonly editorCanvas = document.createElement('canvas');
  private readonly terminalCanvas = document.createElement('canvas');
  private readonly editorTexture: THREE.CanvasTexture;
  private readonly terminalTexture: THREE.CanvasTexture;
  private readonly glow: THREE.Sprite;
  private readonly dust: THREE.Points;

  private poses: ScenePose[];
  private pose: ScenePose;
  private anchor: SceneAnchor | null = null;
  private progress = 0;
  private snippetIndex = -1;
  private typed = 0;
  private lastDrawn = '';
  private lastEditorDraw = 0;
  private lastCursor: boolean | null = null;
  private time = 0;
  private lastTime = 0;
  private frame = 0;
  private running = false;
  private pointer = { x: 0, y: 0 };
  private tilt = { x: 0, y: 0 };
  private readonly raycaster = new THREE.Raycaster();
  private hovered = -1;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly options: DevSceneOptions) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.camera.position.set(0, 0, CAMERA_Z);

    this.poses = options.poses;
    this.pose = { ...options.poses[0] };

    // Lighting: cool key light from the upper left, warm rim from the lower right.
    this.scene.add(new THREE.AmbientLight('#b8d8e6', 0.9));
    const key = new THREE.DirectionalLight('#8fe9e0', 2.2);
    key.position.set(-4, 5, 6);
    const rim = new THREE.PointLight('#ffb35c', 60, 30);
    rim.position.set(5, -3, 4);
    this.scene.add(key, rim);

    this.editorCanvas.width = 1200;
    this.editorCanvas.height = 840;
    this.terminalCanvas.width = 760;
    this.terminalCanvas.height = 420;
    this.editorTexture = this.texture(this.editorCanvas);
    this.terminalTexture = this.texture(this.terminalCanvas);

    this.buildWindow(this.editor, EDITOR_WIDTH, EDITOR_HEIGHT, this.editorTexture);
    this.buildWindow(this.terminal, 1.9, 1.05, this.terminalTexture);
    this.terminal.position.set(-1.3, -1.25, 0.6);
    this.terminal.rotation.set(0, 0.18, -0.03);

    this.glow = this.buildGlow();
    this.rig.add(this.glow, this.editor, this.terminal);
    this.buildKeycaps();
    this.scene.add(this.rig);

    this.dust = this.buildDust();
    this.scene.add(this.dust);

    this.resize();
    this.setProgress(0);

    // Redraw once the monospace face has arrived, otherwise the first frame uses a fallback font.
    document.fonts?.load('500 28px "JetBrains Mono"').then(() => {
      this.lastDrawn = '';
      this.lastCursor = null;
      if (!this.running) this.render();
    });
  }

  /** `value` is the section index plus how far the page has moved towards the next one. */
  setProgress(value: number): void {
    this.progress = Math.min(Math.max(value, 0), this.poses.length - 1);
    if (!this.running) this.render();
  }

  setPoses(poses: ScenePose[]): void {
    this.poses = poses;
    if (!this.running) this.render();
  }

  setAnchor(anchor: SceneAnchor | null): void {
    this.anchor = anchor;
  }

  setPointer(x: number, y: number): void {
    this.pointer.x = x;
    this.pointer.y = y;
  }

  /** True while the pointer is over one of the floating keys. */
  get overKey(): boolean {
    return this.hovered >= 0;
  }

  /** Presses the key at this pointer position (-1..1, y down), if any: it jumps and spins once. */
  press(x: number, y: number): boolean {
    this.setPointer(x, y);
    this.hovered = this.keyUnderPointer();
    const keycap = this.keycaps[this.hovered];
    if (!keycap || keycap.pressed >= 0) return false;
    keycap.pressed = 0;
    return true;
  }

  resize(): void {
    const width = this.canvas.clientWidth || window.innerWidth;
    const height = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    if (!this.running) this.render();
  }

  start(): void {
    if (this.running || this.options.reducedMotion) {
      this.render();
      return;
    }
    this.running = true;
    this.lastTime = performance.now();
    const loop = () => {
      this.frame = requestAnimationFrame(loop);
      this.render();
    };
    loop();
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.frame);
  }

  destroy(): void {
    this.stop();
    this.disposables.forEach((item) => item.dispose());
    this.renderer.dispose();
  }

  private texture(source: HTMLCanvasElement): THREE.CanvasTexture {
    const texture = new THREE.CanvasTexture(source);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    this.disposables.push(texture);
    return texture;
  }

  private track<T extends THREE.Material>(material: T): T {
    material.transparent = true;
    this.fading.push(material);
    this.disposables.push(material);
    return material;
  }

  /** A slab with real thickness and the drawn window on its front face. */
  private buildWindow(group: THREE.Group, width: number, height: number, face: THREE.Texture): void {
    const slabGeometry = new RoundedBoxGeometry(width, height, 0.1, 5, 0.09);
    const slab = new THREE.Mesh(
      slabGeometry,
      this.track(new THREE.MeshPhysicalMaterial({ color: '#0d2638', roughness: 0.3, metalness: 0.35, clearcoat: 0.6 })),
    );
    const faceGeometry = new THREE.PlaneGeometry(width, height);
    const screen = new THREE.Mesh(faceGeometry, this.track(new THREE.MeshBasicMaterial({ map: face, toneMapped: false })));
    screen.position.z = 0.052;
    this.disposables.push(slabGeometry, faceGeometry);
    group.add(slab, screen);
  }

  private buildGlow(): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    gradient.addColorStop(0, 'rgba(69, 214, 200, 0.55)');
    gradient.addColorStop(0.45, 'rgba(120, 96, 230, 0.2)');
    gradient.addColorStop(1, 'rgba(120, 96, 230, 0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
    const material = this.track(
      new THREE.SpriteMaterial({ map: this.texture(canvas), blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    const sprite = new THREE.Sprite(material);
    sprite.scale.set(8.5, 6.5, 1);
    sprite.position.z = -1.2;
    return sprite;
  }

  private buildKeycaps(): void {
    const size = 0.56;
    const body = new RoundedBoxGeometry(size, size, 0.2, 4, 0.08);
    const label = new THREE.PlaneGeometry(size * 0.86, size * 0.86);
    this.disposables.push(body, label);
    const list = this.options.compact ? KEYCAPS.slice(0, 5) : KEYCAPS;

    list.forEach((spec, i) => {
      const tone = TONES[spec.tone];
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 256;
      drawKeycap(canvas, spec.label, tone.label);

      const group = new THREE.Group();
      group.add(
        new THREE.Mesh(
          body,
          this.track(new THREE.MeshPhysicalMaterial({ color: tone.body, roughness: 0.28, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.2 })),
        ),
      );
      const front = new THREE.Mesh(label, this.track(new THREE.MeshBasicMaterial({ map: this.texture(canvas), toneMapped: false })));
      front.position.z = 0.102;
      group.add(front);

      const home = new THREE.Vector3(...spec.at);
      group.position.copy(home);
      this.rig.add(group);
      this.keycaps.push({ mesh: group, home, phase: i * 1.7, hover: 0, pressed: -1 });
    });

    document.fonts?.load('700 100px "JetBrains Mono"').then(() => {
      this.keycaps.forEach((keycap, i) => {
        const map = (keycap.mesh.children[1] as THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>).material.map!;
        drawKeycap(map.image as HTMLCanvasElement, list[i].label, TONES[list[i].tone].label);
        map.needsUpdate = true;
      });
      if (!this.running) this.render();
    });
  }

  /** Sparse out-of-focus specks far behind the workstation, for depth. */
  private buildDust(): THREE.Points {
    const count = 260;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = (n: number) => {
        const v = Math.sin((i + 1) * n) * 43758.5453;
        return v - Math.floor(v);
      };
      positions[i * 3] = (r(12.9898) - 0.5) * 26;
      positions[i * 3 + 1] = (r(78.233) - 0.5) * 16;
      positions[i * 3 + 2] = -3 - r(37.719) * 9;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      color: '#7fd7e0',
      size: 0.05,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    });
    this.disposables.push(geometry, material);
    return new THREE.Points(geometry, material);
  }

  /** Index of the key under the pointer, or -1. */
  private keyUnderPointer(): number {
    if (!this.rig.visible || this.pose.alpha < 0.6) return -1;
    this.raycaster.setFromCamera(new THREE.Vector2(this.pointer.x, -this.pointer.y), this.camera);
    const hit = this.raycaster.intersectObjects(this.keycaps.map((keycap) => keycap.mesh.children[0]), false)[0];
    return hit ? this.keycaps.findIndex((keycap) => keycap.mesh.children[0] === hit.object) : -1;
  }

  private unitsPerPixel(): number {
    const height = this.canvas.clientHeight || window.innerHeight;
    return (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * CAMERA_Z) / height;
  }

  private render(): void {
    const { reducedMotion, snippets } = this.options;
    const now = performance.now();
    const dt = this.running ? Math.min((now - this.lastTime) / 1000, 0.05) : 0;
    this.lastTime = now;
    this.time += dt;

    const last = this.poses.length - 1;
    const index = Math.min(Math.floor(this.progress), Math.max(last - 1, 0));
    const local = this.progress - index;
    // The page already holds `local` at 0 until the next section is close.
    const mix = THREE.MathUtils.smoothstep(local, 0.1, 1);
    // Poses are written for a 16:10 desktop; narrower windows pull the workstation in and shrink it.
    const halfWidth = (this.unitsPerPixel() * (this.canvas.clientWidth || window.innerWidth)) / 2;
    const fit = THREE.MathUtils.clamp(this.camera.aspect / 1.6, 0.62, 1.1);
    // The editor with its keycaps is about 5.5 units wide; keep all of it inside the window.
    const place = (pose: ScenePose): ScenePose => {
      const scale = pose.scale * fit;
      const limit = Math.max(halfWidth - 2.75 * scale - 0.15, 0);
      return { ...pose, x: THREE.MathUtils.clamp(pose.x * halfWidth, -limit, limit), scale };
    };
    const from = place(this.poses[index]);
    const to = place(this.poses[Math.min(index + 1, last)]);

    let start = from;
    let anchored = false;
    if (index === 0 && this.anchor) {
      const upp = this.unitsPerPixel();
      const width = this.canvas.clientWidth || window.innerWidth;
      const height = this.canvas.clientHeight || window.innerHeight;
      start = {
        x: (this.anchor.centerX - width / 2) * upp,
        y: -(this.anchor.centerY - height / 2) * upp,
        scale: (this.anchor.width * upp) / EDITOR_WIDTH,
        turn: from.turn,
        alpha: from.alpha,
      };
      anchored = true;
    }

    const lerp = THREE.MathUtils.lerp;
    const goal: ScenePose = {
      x: lerp(start.x, to.x, mix),
      y: lerp(start.y, to.y, mix),
      scale: lerp(start.scale, to.scale, mix),
      turn: lerp(start.turn, to.turn, mix),
      alpha: lerp(start.alpha, to.alpha, mix),
    };
    // An anchored editor must stick to the page while it scrolls, so it follows without lag.
    const ease = reducedMotion || anchored ? 1 : 0.07;
    (Object.keys(goal) as Array<keyof ScenePose>).forEach((k) => (this.pose[k] += (goal[k] - this.pose[k]) * ease));

    // The editor types the snippet of whichever section owns the screen.
    const active = mix < 0.5 ? index : Math.min(index + 1, last);
    if (active !== this.snippetIndex) {
      this.snippetIndex = active;
      this.typed = reducedMotion ? Infinity : 0;
    }
    const snippet = snippets[active];
    this.typed = Math.min(this.typed + dt * TYPING_SPEED, snippet.code.length);
    if (reducedMotion) this.typed = snippet.code.length;
    const cursor = reducedMotion ? true : Math.floor(this.time * 2) % 2 === 0 || this.typed < snippet.code.length;
    const signature = `${active}:${Math.floor(this.typed)}:${cursor}`;
    // Each redraw uploads a whole texture to the GPU, so the editor repaints at most 25 times a second
    // while typing, and the terminal only when its caret blinks.
    const finished = this.typed >= snippet.code.length;
    if (signature !== this.lastDrawn && (finished || now - this.lastEditorDraw > 40)) {
      this.lastDrawn = signature;
      this.lastEditorDraw = now;
      drawEditor(this.editorCanvas, snippet, Math.floor(this.typed), cursor);
      this.editorTexture.needsUpdate = true;
    }
    if (cursor !== this.lastCursor) {
      this.lastCursor = cursor;
      drawTerminal(this.terminalCanvas, !cursor || reducedMotion);
      this.terminalTexture.needsUpdate = true;
    }

    this.tilt.x += (this.pointer.y * 0.12 - this.tilt.x) * 0.06;
    this.tilt.y += (this.pointer.x * 0.2 - this.tilt.y) * 0.06;

    const t = this.time;
    this.rig.position.set(this.pose.x, this.pose.y + Math.sin(t * 0.8) * 0.05, 0);
    this.rig.scale.setScalar(this.pose.scale);
    this.rig.rotation.set(0.06 + this.tilt.x, this.pose.turn + this.tilt.y, 0);
    this.rig.visible = this.pose.alpha > 0.01;

    this.terminal.position.y = -1.2 + Math.sin(t * 0.9 + 1.4) * 0.05;
    // Which key is under the pointer? (The pointer is in -1..1 with y pointing down.)
    this.hovered = this.keyUnderPointer();
    this.keycaps.forEach((keycap, i) => {
      const { mesh, home, phase } = keycap;
      keycap.hover += ((i === this.hovered ? 1 : 0) - keycap.hover) * 0.18;
      // A pressed key hops up and makes one full turn over 0.7 seconds.
      let hop = 0;
      let spin = 0;
      if (keycap.pressed >= 0) {
        keycap.pressed += dt || 1;
        const k = Math.min(keycap.pressed / 0.7, 1);
        hop = Math.sin(k * Math.PI) * 0.6;
        spin = (1 - Math.pow(1 - k, 3)) * Math.PI * 2;
        if (k >= 1) keycap.pressed = -1;
      }
      mesh.position.set(home.x, home.y + Math.sin(t * 0.7 + phase) * 0.12 + hop, home.z + Math.cos(t * 0.5 + phase) * 0.1 + keycap.hover * 0.25);
      mesh.rotation.set(
        Math.sin(t * 0.5 + phase) * 0.35 * (1 - keycap.hover),
        Math.cos(t * 0.4 + phase) * 0.45 * (1 - keycap.hover) + spin,
        Math.sin(t * 0.3 + phase) * 0.12,
      );
      mesh.scale.setScalar(1 + keycap.hover * 0.22);
    });

    for (const material of this.fading) material.opacity = this.pose.alpha;
    (this.glow.material as THREE.SpriteMaterial).opacity = this.pose.alpha * 0.8;

    // Background specks drift slowly and slide against the scroll for parallax.
    this.dust.position.set(this.tilt.y * -0.6, this.progress * 0.5 + this.tilt.x * 0.4, 0);
    this.dust.rotation.z = t * 0.004;

    this.renderer.render(this.scene, this.camera);
  }
}
