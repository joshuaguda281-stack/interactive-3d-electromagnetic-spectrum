import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { clamp } from "../lib/tone";

/*
 * Tools for modelling plaster maquettes in code. Soft, organic shapes are
 * described as distance fields and carved into a mesh by `sculpt`. Hard-edged
 * ones are assembled from beams and plates.
 */

export type V3 = readonly [number, number, number];

/** Signed distance to a surface: negative inside, positive outside. */
export type Field = (x: number, y: number, z: number) => number;

export function ball(c: V3, r: number): Field {
  return (x, y, z) => {
    const dx = x - c[0];
    const dy = y - c[1];
    const dz = z - c[2];
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - r;
  };
}

/** A capsule whose radius can change from one end to the other. */
export function limb(a: V3, b: V3, ra: number, rb = ra): Field {
  const bx = b[0] - a[0];
  const by = b[1] - a[1];
  const bz = b[2] - a[2];
  const lengthSquared = bx * bx + by * by + bz * bz;
  return (x, y, z) => {
    const px = x - a[0];
    const py = y - a[1];
    const pz = z - a[2];
    const t = clamp((px * bx + py * by + pz * bz) / lengthSquared);
    const dx = px - bx * t;
    const dy = py - by * t;
    const dz = pz - bz * t;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - (ra + (rb - ra) * t);
  };
}

/**
 * One continuous limb through several points. The radii match where segments
 * meet, so unlike `blend` it doesn't swell at the joints.
 */
export function chain(...stops: readonly (readonly [point: V3, radius: number])[]): Field {
  const segments = stops.slice(1).map(([b, rb], i) => limb(stops[i][0], b, stops[i][1], rb));
  return (x, y, z) => {
    let d = Infinity;
    for (const segment of segments) d = Math.min(d, segment(x, y, z));
    return d;
  };
}

/** An ellipsoid, optionally rotated by Euler angles. */
export function egg(c: V3, r: V3, turn: V3 = [0, 0, 0]): Field {
  const e = new THREE.Matrix4()
    .makeRotationFromEuler(new THREE.Euler(turn[0], turn[1], turn[2]))
    .transpose().elements;
  return (x, y, z) => {
    const qx = x - c[0];
    const qy = y - c[1];
    const qz = z - c[2];
    const px = (e[0] * qx + e[4] * qy + e[8] * qz) / r[0];
    const py = (e[1] * qx + e[5] * qy + e[9] * qz) / r[1];
    const pz = (e[2] * qx + e[6] * qy + e[10] * qz) / r[2];
    const k0 = Math.sqrt(px * px + py * py + pz * pz);
    const gx = px / r[0];
    const gy = py / r[1];
    const gz = pz / r[2];
    const k1 = Math.sqrt(gx * gx + gy * gy + gz * gz);
    return k1 < 1e-9 ? -Math.min(r[0], r[1], r[2]) : (k0 * (k0 - 1)) / k1;
  };
}

/** Joins fields, filleting the seams by roughly `k`. */
export function blend(k: number, ...fields: Field[]): Field {
  return (x, y, z) => {
    let d = fields[0](x, y, z);
    for (let i = 1; i < fields.length; i++) {
      const e = fields[i](x, y, z);
      const h = Math.max(k - Math.abs(d - e), 0) / k;
      d = Math.min(d, e) - h * h * k * 0.25;
    }
    return d;
  };
}

/** Both halves of something symmetric about the x-y plane. */
export const mirrored =
  (field: Field): Field =>
  (x, y, z) =>
    field(x, y, Math.abs(z));

const EDGES = [
  [0, 1],
  [2, 3],
  [4, 5],
  [6, 7],
  [0, 2],
  [1, 3],
  [4, 6],
  [5, 7],
  [0, 4],
  [1, 5],
  [2, 6],
  [3, 7],
] as const;

/**
 * Turns a field into a mesh using surface nets. Space is split into blocks, and
 * only blocks that might contain the surface are sampled in full.
 */
export function sculpt(
  field: Field,
  min: V3,
  max: V3,
  cells: number,
  tone: number | Field = 1,
): THREE.BufferGeometry {
  const h = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / cells;
  const nx = Math.ceil((max[0] - min[0]) / h) + 1;
  const ny = Math.ceil((max[1] - min[1]) / h) + 1;
  const nz = Math.ceil((max[2] - min[2]) / h) + 1;
  const layer = nx * ny;
  const data = new Float32Array(layer * nz);

  const fill = (i0: number, j0: number, k0: number, block: number) => {
    const middle = field(
      min[0] + (i0 + block / 2) * h,
      min[1] + (j0 + block / 2) * h,
      min[2] + (k0 + block / 2) * h,
    );
    const far = Math.abs(middle) > 1.5 * block * h;
    if (!far && block > 4) {
      const half = block / 2;
      for (let k = k0; k < Math.min(k0 + block, nz); k += half)
        for (let j = j0; j < Math.min(j0 + block, ny); j += half)
          for (let i = i0; i < Math.min(i0 + block, nx); i += half) fill(i, j, k, half);
      return;
    }
    for (let k = k0; k < Math.min(k0 + block, nz); k++)
      for (let j = j0; j < Math.min(j0 + block, ny); j++)
        for (let i = i0; i < Math.min(i0 + block, nx); i++)
          data[i + nx * j + layer * k] = far ? middle : field(min[0] + i * h, min[1] + j * h, min[2] + k * h);
  };
  for (let k = 0; k < nz; k += 16)
    for (let j = 0; j < ny; j += 16) for (let i = 0; i < nx; i += 16) fill(i, j, k, 16);

  const vertexOf = new Int32Array(data.length).fill(-1);
  const positions: number[] = [];
  const corner = [0, 0, 0, 0, 0, 0, 0, 0];
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const o = i + nx * j + layer * k;
        let inside = 0;
        for (let c = 0; c < 8; c++) {
          corner[c] = data[o + (c & 1) + (c & 2 ? nx : 0) + (c & 4 ? layer : 0)];
          if (corner[c] < 0) inside++;
        }
        if (inside === 0 || inside === 8) continue;
        let n = 0;
        let sx = 0;
        let sy = 0;
        let sz = 0;
        for (const [a, b] of EDGES) {
          if (corner[a] < 0 === corner[b] < 0) continue;
          const t = corner[a] / (corner[a] - corner[b]);
          sx += (a & 1) + t * ((b & 1) - (a & 1));
          sy += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1));
          sz += ((a >> 2) & 1) + t * (((b >> 2) & 1) - ((a >> 2) & 1));
          n++;
        }
        vertexOf[o] = positions.length / 3;
        positions.push(min[0] + (i + sx / n) * h, min[1] + (j + sy / n) * h, min[2] + (k + sz / n) * h);
      }

  const index: number[] = [];
  const quad = (a: number, b: number, c: number, d: number, outward: boolean) => {
    if (outward) index.push(a, b, c, a, c, d);
    else index.push(a, c, b, a, d, c);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const o = i + nx * j + layer * k;
        const here = data[o] < 0;
        const v = vertexOf;
        if (here !== data[o + 1] < 0) quad(v[o], v[o - nx], v[o - nx - layer], v[o - layer], here);
        if (here !== data[o + nx] < 0) quad(v[o], v[o - layer], v[o - layer - 1], v[o - 1], here);
        if (here !== data[o + layer] < 0) quad(v[o], v[o - 1], v[o - 1 - nx], v[o - nx], here);
      }

  // Take normals straight from the field, and pull each vertex onto the surface.
  const normals = new Float32Array(positions.length);
  const colors = new Float32Array(positions.length);
  const e = h * 0.6;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i];
    const y = positions[i + 1];
    const z = positions[i + 2];
    const a = field(x + e, y - e, z - e);
    const b = field(x - e, y - e, z + e);
    const c = field(x - e, y + e, z - e);
    const d = field(x + e, y + e, z + e);
    let gx = a - b - c + d;
    let gy = -a - b + c + d;
    let gz = -a + b - c + d;
    const length = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
    gx /= length;
    gy /= length;
    gz /= length;
    const off = clamp(field(x, y, z), -h, h) * 0.9;
    positions[i] = x - gx * off;
    positions[i + 1] = y - gy * off;
    positions[i + 2] = z - gz * off;
    normals.set([gx, gy, gz], i);
    colors.fill(typeof tone === "number" ? tone : tone(x, y, z), i, i + 3);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(index);
  return geometry;
}

/** Gives a mesh one shade of grey: 1 is white plaster, 0 is black. */
export function paint(geometry: THREE.BufferGeometry, tone: number): THREE.BufferGeometry {
  const count = geometry.attributes.position.count;
  geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(count * 3).fill(tone), 3));
  return geometry;
}

const UP = new THREE.Vector3(0, 1, 0);

/** A round bar from one point to another. */
export function beam(a: V3, b: V3, ra: number, rb = ra, tone = 1, sides = 6): THREE.BufferGeometry {
  const from = new THREE.Vector3(...a);
  const along = new THREE.Vector3(...b).sub(from);
  const length = along.length();
  const geometry = new THREE.CylinderGeometry(rb, ra, length, sides, 1);
  geometry.translate(0, length / 2, 0);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, along.normalize()));
  geometry.translate(...a);
  return paint(geometry, tone);
}

/** Bars joined end to end, with rounded joints. */
export function jointed(points: readonly V3[], radii: readonly number[], tone = 1, sides = 8) {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 1; i < points.length; i++) {
    parts.push(beam(points[i - 1], points[i], radii[i - 1], radii[i], tone, sides));
    parts.push(paint(new THREE.IcosahedronGeometry(radii[i], 2).translate(...points[i]), tone));
  }
  return parts;
}

/** A smooth bent wire through a list of points. */
export function wire(points: readonly V3[], radius: number, tone = 1, segments = points.length * 4) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return paint(new THREE.TubeGeometry(curve, segments, radius, 8), tone);
}

/** A flat outline given some thickness. It lies in the x-y plane, centered on z = 0. */
export function plate(
  outline: readonly (readonly [number, number])[],
  thickness: number,
  tone = 1,
  smooth = false,
) {
  const points = outline.map(([x, y]) => new THREE.Vector2(x, y));
  const shape = new THREE.Shape();
  if (smooth) {
    shape.setFromPoints(
      new THREE.CatmullRomCurve3(
        points.map((p) => new THREE.Vector3(p.x, p.y, 0)),
        true,
      )
        .getPoints(48)
        .map((p) => new THREE.Vector2(p.x, p.y)),
    );
  } else shape.setFromPoints(points);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
  geometry.translate(0, 0, -thickness / 2);
  return paint(geometry, tone);
}

/** A sphere whose radius depends on direction. */
export function bumpy(detail: number, radius: (d: THREE.Vector3) => number, tone = 1) {
  const raw = new THREE.IcosahedronGeometry(1, detail);
  raw.deleteAttribute("uv");
  raw.deleteAttribute("normal");
  const geometry = mergeVertices(raw, 1e-5);
  const p = geometry.attributes.position;
  const d = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    d.fromBufferAttribute(p, i).normalize();
    const r = radius(d);
    p.setXYZ(i, d.x * r, d.y * r, d.z * r);
  }
  geometry.computeVertexNormals();
  return paint(geometry, tone);
}

/** Evenly spread directions. */
export function sunflower(count: number): THREE.Vector3[] {
  return Array.from({ length: count }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / count;
    const r = Math.sqrt(1 - y * y);
    const a = i * Math.PI * (3 - Math.sqrt(5));
    return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
  });
}

/** Gives every triangle its own flat normal, like cut stone. */
export function faceted(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.computeVertexNormals();
  return flat;
}

/** The same part on the far side of the x-y plane. */
export function mirrorZ(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  geometry.scale(1, 1, -1);
  if (!geometry.index) {
    geometry.setIndex(Array.from({ length: geometry.attributes.position.count }, (_, i) => i));
  }
  // Reflection turns triangles inside out, so reverse their winding.
  const index = geometry.index!.array;
  for (let i = 0; i < index.length; i += 3) {
    const held = index[i + 1];
    index[i + 1] = index[i + 2];
    index[i + 2] = held;
  }
  return geometry;
}

/** A thin steel rod on a round foot, the way museums mount things that can't stand up. */
export function mount(top: V3, floor: number, size: number): THREE.BufferGeometry[] {
  return [
    beam([top[0], floor, top[2]], top, size * 0.006, size * 0.006, 0.16, 10),
    paint(
      new THREE.CylinderGeometry(size * 0.095, size * 0.1, size * 0.018, 48).translate(
        top[0],
        floor + size * 0.009,
        top[2],
      ),
      0.16,
    ),
  ];
}

/** Merges parts into one mesh that stands on the floor, turned to its best side. */
export function assemble(parts: THREE.BufferGeometry[], yaw = 0): THREE.BufferGeometry {
  const uniform = parts.map((part) => {
    for (const name of Object.keys(part.attributes)) {
      if (name !== "position" && name !== "normal" && name !== "color") part.deleteAttribute(name);
    }
    if (!part.index) {
      part.setIndex(Array.from({ length: part.attributes.position.count }, (_, i) => i));
    }
    return part;
  });
  const whole = mergeGeometries(uniform);
  uniform.forEach((part) => part.dispose());
  whole.rotateY(yaw);
  whole.computeBoundingBox();
  const box = whole.boundingBox!;
  whole.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
  whole.computeBoundingBox();
  whole.computeBoundingSphere();
  return whole;
}

/** Repeatable pseudo-random numbers, so every visitor sees the same models. */
export function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
