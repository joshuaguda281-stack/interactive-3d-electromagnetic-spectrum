import * as THREE from "three";
import { clamp, mix, smooth } from "../../lib/tone";
import {
  assemble,
  beam,
  bumpy,
  faceted,
  jointed,
  mount,
  paint,
  seeded,
  sunflower,
  wire,
  type V3,
} from "../kit";

/** The largest cosine between a direction and any of a set: 1 means it points straight at one. */
const closest = (d: THREE.Vector3, set: readonly THREE.Vector3[]) => {
  let best = -1;
  for (const s of set) best = Math.max(best, d.x * s.x + d.y * s.y + d.z * s.z);
  return best;
};

/** Micrometers. A spiny daisy-type pollen grain. */
export function pollen() {
  const spines = sunflower(76);
  const grain = bumpy(54, (d) => {
    const angle = Math.acos(clamp(closest(d, spines), -1, 1));
    return 11.2 + 4 * clamp(1 - angle / 0.17) ** 1.7;
  });
  return assemble([grain, ...mount([0, -10.5, 0], -21, 30)]);
}

/** Micrometers. The real cross-section of a red blood cell (Evans and Fung, 1972). */
export function redCell() {
  const R = 3.91;
  const half = (r: number) => {
    const q = (r / R) ** 2;
    return 0.5 * Math.sqrt(Math.max(0, 1 - q)) * (0.81 + 7.83 * q - 4.39 * q * q);
  };
  const profile: THREE.Vector2[] = [];
  const steps = 60;
  // Bunch the points toward the rim, where the curve turns fastest.
  for (let i = 0; i <= steps; i++) {
    const r = R * Math.sin((i / steps) * Math.PI * 0.5);
    profile.push(new THREE.Vector2(r, -half(r)));
  }
  for (let i = steps - 1; i >= 0; i--) {
    const r = R * Math.sin((i / steps) * Math.PI * 0.5);
    profile.push(new THREE.Vector2(r, half(r)));
  }
  const cell = paint(new THREE.LatheGeometry(profile, 110), 1).rotateX(1.02).rotateZ(0.2);
  return assemble([cell, ...mount([0, -1.2, 0], -5.4, 7.8)]);
}

/** Micrometers. E. coli, with its flagella trailing. */
export function bacterium() {
  const random = seeded(4);
  const radius = 0.36;
  const straight = 2 - radius * 2;
  const body = new THREE.CapsuleGeometry(radius, straight, 24, 64, 40).rotateZ(Math.PI / 2);
  const p = body.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    // Slightly wrinkled, and pinched where it is about to divide.
    const wrinkle = 1 + 0.012 * Math.sin(x * 31 + y * 23) * Math.sin(z * 29 + x * 11);
    const pinch = 1 - 0.09 * Math.exp(-((x / 0.13) ** 2));
    p.setXYZ(i, x, y * wrinkle * pinch, z * wrinkle * pinch);
  }
  body.computeVertexNormals();
  const parts = [paint(body, 1)];

  for (const d of sunflower(150)) {
    const base: V3 = [
      d.x * radius * 0.98 + Math.sign(d.x) * (straight / 2) * Math.min(1, Math.abs(d.x) * 1.6),
      d.y * radius * 0.97,
      d.z * radius * 0.97,
    ];
    const reach = 0.12 + 0.12 * random();
    parts.push(
      beam(
        base,
        [base[0] + d.x * reach, base[1] + d.y * reach, base[2] + d.z * reach],
        0.006,
        0.004,
        0.75,
        4,
      ),
    );
  }

  for (let f = 0; f < 5; f++) {
    const a = (f / 5) * Math.PI * 2 + 0.4;
    const start: V3 = [-0.75 - 0.08 * f, Math.sin(a) * radius * 0.92, Math.cos(a) * radius * 0.92];
    const turns = 3 + random();
    const path: V3[] = [];
    for (let i = 0; i <= 70; i++) {
      const t = i / 70;
      const coil = 0.13 * smooth(0.02, 0.22, t);
      const spread = mix(1, 0.55, smooth(0, 0.5, t));
      path.push([
        start[0] - t * 2.9,
        start[1] * spread + Math.sin(t * turns * 6.28 + a) * coil + 0.24 * t * Math.sin(a),
        start[2] * spread + Math.cos(t * turns * 6.28 + a) * coil + 0.24 * t * Math.cos(a),
      ]);
    }
    parts.push(wire(path, 0.017, 0.85, 220));
  }
  for (const part of parts) part.rotateZ(0.2);
  parts.push(...mount([0.1, -0.28, 0], -1.05, 2));
  return assemble(parts, -0.5);
}

/** Units of 0.8 nm. Bacteriophage T4, standing on its tail fibers. */
export function phage() {
  const parts: THREE.BufferGeometry[] = [];

  // The head is an icosahedron, point up, stretched along its axis.
  const head = new THREE.IcosahedronGeometry(47, 0);
  head.rotateZ(Math.atan2(1, (1 + Math.sqrt(5)) / 2));
  const p = head.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + (p.getY(i) > 0 ? 15 : -15));
  head.translate(0, 192, 0);
  parts.push(paint(faceted(head), 1));

  // A contractile sheath: stacked rings around a hollow needle.
  parts.push(beam([0, 8, 0], [0, 134, 0], 7.2, 7.2, 0.7, 24));
  for (let i = 0; i < 22; i++) {
    const ring = new THREE.TorusGeometry(8.3, 2.1, 10, 36).rotateX(Math.PI / 2);
    parts.push(paint(ring.translate(0, 33 + i * 4.25, 0), 1));
  }
  parts.push(beam([0, 124, 0], [0, 129, 0], 15, 15, 1, 6));
  parts.push(beam([0, 22, 0], [0, 32, 0], 22, 17, 1, 6));

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const out = (r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];
    parts.push(...jointed([out(16, 27), out(58, 92), out(92, 2.2)], [2.4, 2.4, 1.7], 1, 8));
    parts.push(paint(new THREE.IcosahedronGeometry(4, 2).translate(...out(58, 92)), 1));
    parts.push(beam(out(17, 23), out(21, 10), 2.6, 1, 1, 6));
  }
  return assemble(parts, 0.3);
}

/** Nanometers. A rhinovirus: twelve raised stars, each circled by a canyon. */
export function coldVirus() {
  const unit = new THREE.IcosahedronGeometry(1, 0);
  const p = unit.attributes.position;
  const fives: THREE.Vector3[] = [];
  const threes: THREE.Vector3[] = [];
  for (let i = 0; i < p.count; i += 3) {
    const corners = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, i + k));
    for (const c of corners) if (!fives.some((f) => f.distanceTo(c) < 0.01)) fives.push(c);
    threes.push(corners[0].clone().add(corners[1]).add(corners[2]).normalize());
  }
  const proteins = sunflower(300);
  const shell = bumpy(46, (d) => {
    const star = Math.acos(clamp(closest(d, fives), -1, 1));
    const face = Math.acos(clamp(closest(d, threes), -1, 1));
    return (
      13.6 +
      1.5 * Math.exp(-((star / 0.17) ** 2)) -
      0.95 * Math.exp(-(((star - 0.33) / 0.085) ** 2)) +
      1.15 * Math.exp(-((face / 0.2) ** 2)) +
      0.42 * smooth(0.996, 1, closest(d, proteins))
    );
  });
  return assemble([shell.rotateX(0.35).rotateZ(0.3), ...mount([0, -12.5, 0], -21, 30)]);
}

/** Nanometers. Two turns of the double helix at its true proportions. */
export function dna() {
  const pitch = 3.4;
  const height = pitch * 2;
  const groove = 2.35; // radians between strands, which makes one groove wider than the other
  const strand = (y: number, offset: number, r = 0.93): V3 => {
    const a = (y / pitch) * Math.PI * 2 + offset;
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };
  const parts: THREE.BufferGeometry[] = [];
  for (const offset of [0, groove]) {
    const path = Array.from({ length: 61 }, (_, i) => strand((i / 60) * height, offset));
    parts.push(wire(path, 0.16, 1, 240));
    for (const end of [path[0], path[60]]) {
      parts.push(paint(new THREE.IcosahedronGeometry(0.16, 3).translate(...end), 1));
    }
  }
  for (let y = 0.17; y < height; y += pitch / 10.5) {
    const a = strand(y, 0);
    const b = strand(y, groove);
    const middle: V3 = [(a[0] + b[0]) / 2, y, (a[2] + b[2]) / 2];
    parts.push(beam(a, middle, 0.085, 0.085, 1, 8), beam(middle, b, 0.085, 0.085, 0.22, 8));
  }
  parts.push(...mount([0, 0.3, 0], -0.7, 5));
  return assemble(parts);
}
