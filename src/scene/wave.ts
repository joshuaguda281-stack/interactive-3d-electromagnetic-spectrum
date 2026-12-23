import * as THREE from "three";
import { smooth } from "../lib/tone";

export const AMPLITUDE = 1.15;
/** Long enough to run off both sides of a very wide screen. */
const REACH = 22;
const SPACING = 0.13;
const COUNT = Math.floor((REACH * 2) / SPACING) + 1;

/** Scene units per second. Every wavelength travels at the same speed, as in a vacuum. */
export const WAVE_SPEED = 1.5;

/** One field of the wave: a row of rods showing its strength and direction at fixed points in space. */
class Rods {
  readonly group = new THREE.Group();
  private rods: THREE.InstancedMesh;
  private tips: THREE.InstancedMesh;
  /** Eases between 0 and 1 when the field is hidden or shown. */
  strength = 1;
  shown = true;

  constructor(readonly material: THREE.MeshStandardMaterial) {
    const rod = new THREE.CylinderGeometry(0.0165, 0.0165, 1, 7, 1, true).translate(0, 0.5, 0);
    const tip = new THREE.IcosahedronGeometry(0.05, 3);
    this.rods = new THREE.InstancedMesh(rod, material, COUNT);
    this.tips = new THREE.InstancedMesh(tip, material, COUNT);
    for (const mesh of [this.rods, this.tips]) {
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(mesh);
    }
  }

  set(i: number, x: number, y: number, z: number) {
    const length = Math.max(1e-4, Math.hypot(y, z));
    const uy = length > 1e-3 ? y / length : 1;
    const uz = length > 1e-3 ? z / length : 0;
    // Columns: the direction of travel, the rod itself, and the axis square to both.
    const rod = this.rods.instanceMatrix.array;
    const o = i * 16;
    rod[o] = 1;
    rod[o + 5] = uy * length;
    rod[o + 6] = uz * length;
    rod[o + 9] = -uz;
    rod[o + 10] = uy;
    rod[o + 12] = x;
    rod[o + 15] = 1;

    const tip = this.tips.instanceMatrix.array;
    tip[o] = tip[o + 5] = tip[o + 10] = tip[o + 15] = 1;
    tip[o + 12] = x;
    tip[o + 13] = y;
    tip[o + 14] = z;
  }

  commit() {
    this.group.visible = this.strength > 0.004;
    this.rods.instanceMatrix.needsUpdate = true;
    this.tips.instanceMatrix.needsUpdate = true;
  }
}

export class Wave {
  readonly group = new THREE.Group();
  readonly electric = new Rods(new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.42 }));
  readonly magnetic = new Rods(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }));
  circular = false;
  private twist = 0;
  private phase = 0;

  constructor() {
    const axis = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, REACH * 2, 8).rotateZ(Math.PI / 2),
      this.electric.material,
    );
    axis.castShadow = true;
    this.group.add(axis, this.electric.group, this.magnetic.group);
  }

  /** Returns true while something is still easing into place. */
  update(dt: number, wavelength: number, playing: boolean): boolean {
    const k = (Math.PI * 2) / wavelength;
    if (playing) this.phase = (this.phase + k * WAVE_SPEED * dt) % (Math.PI * 2);

    const settle = 1 - Math.exp(-dt * 7);
    let busy = false;
    const approach = (from: number, to: number) => {
      const next = from + (to - from) * settle;
      if (Math.abs(to - next) < 0.002) return to;
      busy = true;
      return next;
    };
    this.twist = approach(this.twist, this.circular ? 1 : 0);
    for (const field of [this.electric, this.magnetic]) {
      field.strength = approach(field.strength, field.shown ? 1 : 0);
    }

    for (let i = 0; i < COUNT; i++) {
      const x = -REACH + i * SPACING;
      const size = AMPLITUDE * (1 - smooth(REACH - 5, REACH, Math.abs(x)));
      const angle = k * x - this.phase;
      const y = size * Math.cos(angle);
      const z = size * Math.sin(angle) * this.twist;
      const e = this.electric.strength;
      const b = this.magnetic.strength;
      this.electric.set(i, x, y * e, z * e);
      // The magnetic field is always at right angles to the electric field.
      this.magnetic.set(i, x, -z * b, y * b);
    }
    this.electric.commit();
    this.magnetic.commit();
    return busy;
  }
}
