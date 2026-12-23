import * as THREE from "three";
import { LONGEST, SPAN } from "../lib/physics";
import { clamp, mix, smooth, toneAt } from "../lib/tone";
import { Orbit } from "./orbit";
import { SPECIMENS, type Specimen } from "./specimens";
import { Wave, WAVE_SPEED } from "./wave";

const FLOOR = -1.95;
const AXIS = 0.6;
const RULER_Z = 0.95;
const FIELD_OF_VIEW = 26;

/**
 * How long one wave is drawn. True wavelengths differ by a factor of 10²⁰, so
 * the picture can't show that directly. Long waves are drawn a little longer
 * than short ones, and the models beside them are scaled to match exactly.
 */
export function drawnWavelength(log: number): number {
  return 5.7 * (2.7 / 5.7) ** ((LONGEST - log) / SPAN);
}

export const cyclesPerSecond = (log: number) => WAVE_SPEED / drawnWavelength(log);

/** Drawn sizes, in scene units, between which a model is worth naming. */
const TOO_SMALL = 0.3;
const TOO_BIG = 8.6;

interface Exhibit {
  spec: Specimen;
  size: THREE.Vector3;
  object: THREE.Object3D;
  material: THREE.MeshStandardMaterial | THREE.PointsMaterial;
  /** Fills in depth first, so a fading model doesn't show its own insides. */
  mask: THREE.Mesh | null;
}

export class Stage {
  readonly wave = new Wave();
  readonly orbit: Orbit;
  playing = true;

  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 1, 80);
  private key = new THREE.DirectionalLight(0xffffff, 1.95);
  private rim = new THREE.DirectionalLight(0xffffff, 0.5);
  private sky = new THREE.HemisphereLight(0xffffff, 0x666666, 1.05);
  private shade = new THREE.ShadowMaterial({ opacity: 0.2 });
  private ruler: THREE.InstancedMesh;
  private exhibits = new Map<string, Exhibit>();
  private waiting = [...SPECIMENS];
  private sinceBuild = 0;
  private labelSizes = new Map<string, { w: number; h: number }>();
  private width = 1;
  private height = 1;
  /** Scene units from the bottom of the view to the top. */
  private viewHeight = 7.5;
  /** Size of an electron, in device pixels. Smaller on small screens, where they crowd together. */
  private dotSize = 2;
  /** How far to lower the camera's aim, to keep the scale bar in frame on very low screens. */
  private sink = 0;
  private lastLog = NaN;
  private stale = true;
  private point = new THREE.Vector3();
  private tint = new THREE.Color();

  constructor(
    private canvas: HTMLCanvasElement,
    private labels: Map<string, HTMLElement>,
    onUse: () => void,
  ) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.NoToneMapping;

    this.wave.group.position.y = AXIS;
    this.scene.add(this.wave.group);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), this.shade);
    floor.position.y = FLOOR;
    floor.receiveShadow = true;
    this.scene.add(floor);

    this.key.position.set(-5.5, 13, 7.5);
    this.key.target.position.set(0, FLOOR, -1.5);
    this.key.castShadow = true;
    const sharp =
      window.matchMedia("(pointer: fine)").matches && this.renderer.capabilities.maxTextureSize >= 8192;
    this.key.shadow.mapSize.setScalar(sharp ? 4096 : 2048);
    this.key.shadow.radius = sharp ? 5 : 3;
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.022;
    this.rim.position.set(7, 5, -8);
    this.scene.add(this.key, this.key.target, this.rim, this.sky);

    // A photographic scale bar, exactly one wavelength long.
    this.ruler = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 0.045, 0.17),
      new THREE.MeshStandardMaterial({ roughness: 0.7 }),
      10,
    );
    for (let i = 0; i < 10; i++) {
      this.ruler.setColorAt(i, this.tint.setScalar(i % 2 ? 1 : 0.004));
    }
    this.ruler.frustumCulled = false;
    this.ruler.castShadow = true;
    this.ruler.receiveShadow = true;
    this.scene.add(this.ruler);

    this.orbit = new Orbit(canvas, onUse);
    this.resize();
    this.orbit.settle();
  }

  resize() {
    const { clientWidth, clientHeight } = this.canvas;
    if (!clientWidth || !clientHeight) return;
    this.width = clientWidth;
    this.height = clientHeight;
    this.labelSizes.clear();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(clientWidth, clientHeight, false);
    this.dotSize = 2.6 * this.renderer.getPixelRatio() * clamp(clientWidth / 900, 0.6, 1);
    this.camera.aspect = clientWidth / clientHeight;
    this.camera.updateProjectionMatrix();

    // On tall screens, look more along the wave so that several crests still fit.
    const { aspect } = this.camera;
    const tall = clamp((1.5 - aspect) / 0.7);
    this.orbit.setHome(mix(-0.36, -0.84, tall), mix(0.25, 0.32, tall));
    // On very low screens, come closer so the wave doesn't become a thread.
    const low = clamp((280 - clientHeight) / 80);
    this.viewHeight = mix(7.5, 8.2, tall) - 0.7 * low;
    this.sink = 0.3 * low;

    // Cover the part of the floor that can be seen, and no more, to keep shadows crisp.
    const reach = clamp(3 + aspect * 4.2, 9, 20);
    Object.assign(this.key.shadow.camera, {
      left: -reach,
      right: reach,
      top: 9,
      bottom: -9,
      near: 1,
      far: 40,
    });
    this.key.shadow.camera.updateProjectionMatrix();
    this.stale = true;
  }

  /** Builds every model seen between two wavelengths, letting the page breathe after each one. */
  async prepare(from: number, to: number) {
    const inView = ({ meters }: Specimen) => {
      const size = Math.log10(meters);
      return size < Math.max(from, to) + 0.4 && size > Math.min(from, to) - 1.7;
    };
    for (const spec of this.waiting.filter(inView)) {
      // The render loop may have needed this one in the meantime.
      if (this.exhibits.has(spec.id)) continue;
      this.build(spec);
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  redraw() {
    this.stale = true;
  }

  frame(dt: number, log: number, gliding: boolean) {
    const tuned = log !== this.lastLog;
    this.lastLog = log;
    const turning = this.orbit.step(dt);
    const drawn = drawnWavelength(log);
    const easing = this.wave.update(dt, drawn, this.playing);

    // Build the remaining models while the dial is at rest, spaced out so the wave keeps moving smoothly.
    this.sinceBuild += dt;
    if (!gliding && !tuned && this.waiting.length && this.sinceBuild > 0.25) {
      this.build(this.waiting[0]);
      this.sinceBuild = 0;
    }
    if (!tuned && !turning && !easing && !this.playing && !this.stale) return;
    this.stale = false;

    this.light(log);
    this.aim();
    this.measure(drawn);
    const perMeter = drawn / 10 ** log;
    for (const spec of SPECIMENS) this.place(spec, perMeter);
    this.caption(perMeter);
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.orbit.dispose();
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
        object.geometry.dispose();
        (Array.isArray(object.material) ? object.material : [object.material]).forEach((m) => m.dispose());
      }
    });
    this.renderer.dispose();
  }

  private build(spec: Specimen): Exhibit {
    this.waiting = this.waiting.filter((other) => other !== spec);
    const geometry = spec.build();
    const size = geometry.boundingBox!.getSize(new THREE.Vector3());
    let exhibit: Exhibit;
    if (spec.side === 0) {
      const material = new THREE.PointsMaterial({
        sizeAttenuation: false,
        transparent: true,
        opacity: 0.8,
        map: dot(),
        depthWrite: false,
      });
      exhibit = { spec, size, material, object: new THREE.Points(geometry, material), mask: null };
    } else {
      const material = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.9,
        shadowSide: THREE.FrontSide,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = mesh.receiveShadow = true;
      const hidden = material.clone();
      hidden.colorWrite = false;
      const mask = new THREE.Mesh(geometry, hidden);
      mask.visible = false;
      mesh.add(mask);
      exhibit = { spec, size, material, object: mesh, mask };
    }
    exhibit.object.visible = false;
    this.scene.add(exhibit.object);
    this.exhibits.set(spec.id, exhibit);
    return exhibit;
  }

  /** The room is lit by the light being shown. Outside the visible range that means neutral light. */
  private light(log: number) {
    const tone = toneAt(log);
    const [r, g, b] = tone.light;
    const wash = (light: THREE.Light, amount: number) =>
      light.color.setRGB(mix(1, r, amount), mix(1, g, amount), mix(1, b, amount));
    // Highlights stay pale and shadows take the color, so plaster still looks like plaster.
    wash(this.key, tone.color * 0.22);
    wash(this.rim, tone.color * 0.8);
    wash(this.sky, tone.color * 0.86);
    this.sky.intensity = 1.05 + tone.color * 0.55;
    // Dark pages need deeper shadows to show up at all.
    const bright = smooth(0.04, 0.4, tone.luminance);
    this.sky.groundColor.copy(this.sky.color).multiplyScalar(mix(0.2, 0.34, bright));
    this.shade.opacity = mix(0.42, 0.2, bright);
    this.wave.magnetic.material.emissive.setScalar(tone.color * 0.42);
    const points = this.exhibits.get("atom")?.material;
    points?.color.setScalar(tone.darkPage ? 1 : 0);
  }

  private aim() {
    const { angle, height } = this.orbit.view;
    const distance = this.viewHeight / 2 / Math.tan(THREE.MathUtils.degToRad(FIELD_OF_VIEW / 2));
    // Aim lower as the camera rises, so the floor stays in the frame.
    const target = 0.95 - height * 0.95 - this.sink;
    this.camera.position.set(
      Math.sin(angle) * Math.cos(height) * distance,
      target + Math.sin(height) * distance,
      Math.cos(angle) * Math.cos(height) * distance,
    );
    this.camera.lookAt(0, target, 0);
    this.camera.updateMatrixWorld();
  }

  private measure(drawn: number) {
    const m = this.ruler.instanceMatrix.array;
    m.fill(0);
    for (let i = 0; i < 10; i++) {
      const o = i * 16;
      m[o] = drawn / 10;
      m[o + 5] = m[o + 10] = m[o + 15] = 1;
      m[o + 12] = (i - 4.5) * (drawn / 10);
      m[o + 13] = FLOOR + 0.024;
      m[o + 14] = RULER_Z;
    }
    this.ruler.instanceMatrix.needsUpdate = true;
    const near = this.project(-drawn / 2, FLOOR, RULER_Z + 0.09);
    const far = this.project(drawn / 2, FLOOR, RULER_Z + 0.09);
    this.pin("ruler", (near.x + far.x) / 2, Math.max(near.y, far.y) + 5, 0, true);
  }

  private place(spec: Specimen, perMeter: number) {
    const scale = spec.unit * perMeter;
    let exhibit = this.exhibits.get(spec.id);
    if (!exhibit) {
      // Not built yet. Only stop to build it if it belongs in view right now.
      const extent = spec.meters * perMeter;
      if (extent < 0.05 || extent > (spec.side === 0 ? 400 : 11)) return;
      exhibit = this.build(spec);
    }
    const { object, size, material, mask } = exhibit;
    const across = size.x * scale;
    const tall = size.y * scale;
    const deep = size.z * scale;
    const extent = Math.max(across, tall);

    if (spec.side === 0) {
      // Rests on the floor while small. After that the zoom goes straight through its middle.
      const r = tall / 2;
      object.visible = extent > 0.06 && extent < 400;
      object.scale.setScalar(scale);
      object.position.set(0, FLOOR + Math.min(r, 1.6) - r, -0.35 - Math.min(r, 1.7));
      // Stand the label just outside the ball, at floor level.
      const edge = Math.max(r * 0.7, Math.sqrt(Math.max(0, r * r - 1.6 * 1.6)));
      const foot = this.project(edge + 0.15, FLOOR, -0.35);
      (material as THREE.PointsMaterial).size = this.dotSize;
      this.pin(spec.id, foot.x, foot.y, 1, extent > TOO_SMALL && extent < TOO_BIG);
      return;
    }

    const solid = 1 - smooth(8, 10.5, extent);
    object.visible = extent > 0.06 && solid > 0;
    // Small models sit beneath the wave. Ones tall enough to touch it step back behind it.
    const back = smooth(1, 2, tall) * 1.25;
    const x = spec.side * (0.4 + 0.1 * extent + 0.082 * extent * extent);
    const z = -(0.3 + deep / 2 + back);
    if (object.visible) {
      object.scale.setScalar(scale);
      object.position.set(x, FLOOR + 0.003, z);
      material.opacity = solid;
      material.transparent = solid < 1;
      mask!.visible = solid < 1;
      object.castShadow = solid > 0.4;
    }
    // On the left the wave comes close and hangs low, so large models' labels step out in front of it.
    const forward = spec.side < 0 ? deep / 2 + 0.4 * smooth(2, 4, extent) : deep * 0.1;
    const foot = this.project(x + spec.side * (across / 2 + 0.2), FLOOR, z + forward);
    this.pin(spec.id, foot.x, foot.y, spec.side, extent > TOO_SMALL && extent < TOO_BIG);
  }

  /** Explains the emptiness between the outside of an atom and its nucleus. */
  private caption(perMeter: number) {
    const drawnSize = (id: string) => SPECIMENS.find((spec) => spec.id === id)!.meters * perMeter;
    const { x, y } = this.project(0, FLOOR + 0.75, -0.6);
    this.pin("empty", x, y, 0, drawnSize("atom") >= TOO_BIG && drawnSize("nucleus") <= TOO_SMALL);
  }

  /** Where a point in the scene lands on the canvas, in CSS pixels. */
  private project(x: number, y: number, z: number) {
    this.point.set(x, y, z).project(this.camera);
    return {
      x: (this.point.x * 0.5 + 0.5) * this.width,
      y: (0.5 - this.point.y * 0.5) * this.height,
    };
  }

  /**
   * Moves a line of text to a spot on the canvas. With `side` 0 it hangs centered
   * below the spot. Otherwise it stands beside it, extending left or right.
   */
  private pin(id: string, x: number, y: number, side: -1 | 0 | 1, shown: boolean) {
    const element = this.labels.get(id);
    if (!element) return;
    element.toggleAttribute("data-shown", shown);
    if (!shown) return;
    let size = this.labelSizes.get(id);
    if (!size) {
      size = { w: element.offsetWidth, h: element.offsetHeight };
      this.labelSizes.set(id, size);
    }
    const { w, h } = size;
    const margin = 14;
    // Seen from behind, left and right swap over.
    const facing = Math.cos(this.orbit.view.angle) >= 0 ? side : -side;
    const left = x - (facing < 0 ? w : facing === 0 ? w / 2 : 0);
    const top = side === 0 ? y : y - h;
    const cx = clamp(left, margin, Math.max(margin, this.width - w - margin));
    const cy = clamp(top, margin, this.height - h);
    element.style.transform = `translate(${cx.toFixed(1)}px, ${cy.toFixed(1)}px)`;
  }
}

/** A round dot, so that points aren't drawn as squares. */
function dot(): THREE.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 32;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.beginPath();
  context.arc(16, 16, 14, 0, Math.PI * 2);
  context.fill();
  return new THREE.CanvasTexture(canvas);
}
