import * as THREE from "three";
import { assemble, ball, blend, mount, paint, sculpt, seeded } from "../kit";

/**
 * Nanometers. A gold atom drawn as places its electrons might be found.
 * These stay the same size on screen, so zooming in spreads them apart
 * until nothing is left in view.
 */
export function electronCloud(): THREE.BufferGeometry {
  const random = seeded(79);
  const radius = 0.144;
  const positions: number[] = [];
  for (let i = 0; i < 3400; i++) {
    const y = 1 - 2 * random();
    const a = random() * Math.PI * 2;
    const flat = Math.sqrt(1 - y * y);
    const r = radius * random() ** 0.5;
    positions.push(Math.cos(a) * flat * r, y * r + radius, Math.sin(a) * flat * r);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

/** Femtometers. A gold nucleus: 79 protons (pale) and 118 neutrons (dark). */
export function nucleus() {
  const random = seeded(197);
  const count = 197;
  const p = Array.from({ length: count }, () =>
    new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(11),
  );
  // Pull everything inward and push overlapping pairs apart until it settles into a ball.
  const gap = 1.72;
  const d = new THREE.Vector3();
  for (let round = 0; round < 90; round++) {
    for (const v of p) v.multiplyScalar(0.985);
    for (let i = 0; i < count; i++)
      for (let j = i + 1; j < count; j++) {
        d.subVectors(p[i], p[j]);
        const length = d.length();
        if (length >= gap || length === 0) continue;
        d.multiplyScalar(((gap - length) / length) * 0.5);
        p[i].add(d);
        p[j].sub(d);
      }
  }
  const order = p.map((_, i) => i).sort(() => random() - 0.5);
  const nucleons = p.map((v, i) =>
    paint(new THREE.IcosahedronGeometry(0.97, 3).translate(v.x, v.y, v.z), order[i] < 79 ? 1 : 0.17),
  );
  return assemble([...nucleons, ...mount([0, -5.5, 0], -9.6, 14)]);
}

/** Femtometers. A proton, drawn as the three quarks it is made of. */
export function proton() {
  const quarks = [0, 1, 2].map((i) => {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
    return ball([Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0], 0.46);
  });
  return assemble(
    [sculpt(blend(0.16, ...quarks), [-1, -1, -1], [1, 1, 1], 84), ...mount([0, -0.4, 0], -0.95, 1.7)],
    0.35,
  );
}
