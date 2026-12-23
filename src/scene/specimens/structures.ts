import * as THREE from "three";
import { ImprovedNoise } from "three/examples/jsm/math/ImprovedNoise.js";
import { clamp, mix, smooth } from "../../lib/tone";
import {
  assemble,
  beam,
  blend,
  chain,
  egg,
  faceted,
  mirrorZ,
  mount,
  paint,
  plate,
  sculpt,
  type V3,
  wire,
} from "../kit";

/** Kilometers. Everest with its neighbors Lhotse and Nuptse. */
export function mountain() {
  const noise = new ImprovedNoise();
  const reach = 9.6;
  const peaks = [
    { x: 0, z: 0, top: 8.85, spread: 9.6, turn: 0.5 },
    { x: 1.9, z: 2.6, top: 7.3, spread: 7, turn: 1.3 },
    { x: -3, z: 2.5, top: 5.9, spread: 6.4, turn: 0.1 },
  ];

  const height = (x: number, z: number) => {
    let h = 0;
    for (const p of peaks) {
      const dx = x - p.x;
      const dz = z - p.z;
      const near = clamp(1 - Math.hypot(dx, dz) / p.spread);
      // Three ridges run down from each summit, with hollow faces between them.
      const ridge = (0.5 + 0.5 * Math.cos(3 * (Math.atan2(dz, dx) - p.turn))) ** 2;
      h = Math.max(h, p.top * near ** mix(2.15, 1.25, ridge));
    }
    let rough = 0;
    for (let octave = 0, f = 0.55, a = 1; octave < 4; octave++, f *= 2.1, a *= 0.5) {
      rough += a * (0.55 - Math.abs(noise.noise(x * f + 7, octave * 3.7, z * f)));
    }
    const amount = 0.9 * clamp(h / 2.5) * clamp((9.2 - h) / 2.4);
    const edge = 1 - smooth(0.72, 1, Math.hypot(x, z) / reach);
    return Math.max(0, h + rough * amount) * edge;
  };

  const rings = 84;
  const spokes = 168;
  const positions = [0, height(0, 0), 0];
  const index: number[] = [];
  for (let r = 1; r <= rings; r++) {
    for (let s = 0; s < spokes; s++) {
      const a = ((s + (r % 2) / 2) / spokes) * Math.PI * 2;
      const d = (r / rings) ** 1.15 * reach;
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      positions.push(x, height(x, z), z);
    }
  }
  const at = (r: number, s: number) => (r === 0 ? 0 : 1 + (r - 1) * spokes + (s % spokes));
  for (let s = 0; s < spokes; s++) index.push(0, at(1, s + 1), at(1, s));
  for (let r = 1; r < rings; r++) {
    for (let s = 0; s < spokes; s++) {
      const shift = r % 2;
      index.push(at(r, s), at(r, s + 1), at(r + 1, s + shift));
      index.push(at(r, s + 1), at(r + 1, s + shift + 1), at(r + 1, s + shift));
    }
  }
  const terrain = new THREE.BufferGeometry();
  terrain.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  terrain.setIndex(index);
  return assemble([paint(faceted(terrain), 1)], -0.35);
}

/** Meters. */
export function tower() {
  const parts: THREE.BufferGeometry[] = [];

  // Half-width of the outline and thickness of each leg at a given height.
  const table = [
    [0, 62.5, 25],
    [57, 33.5, 15.5],
    [115, 18.5, 11],
    [160, 12, 12],
    [200, 8.6, 8.6],
    [276, 5, 5],
    [300, 3.4, 3.4],
  ];
  const outline = (y: number) => {
    const i = clamp(
      table.findIndex(([top]) => top >= y),
      1,
      table.length - 1,
    );
    const [y0, w0, l0] = table[i - 1];
    const [y1, w1, l1] = table[i];
    const t = (y - y0) / (y1 - y0);
    return { half: mix(w0, w1, t), leg: mix(l0, l1, t) };
  };

  const chord = 1.15;
  const brace = 0.62;
  const panel = (low: V3[], high: V3[]) => {
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      parts.push(beam(low[i], high[i], chord, chord, 1, 5));
      parts.push(beam(low[i], high[j], brace, brace, 1, 4));
      parts.push(beam(low[j], high[i], brace, brace, 1, 4));
      parts.push(beam(high[i], high[j], brace, brace, 1, 4));
    }
  };

  const square = (cx: number, cz: number, half: number, y: number): V3[] => [
    [cx - half, y, cz - half],
    [cx + half, y, cz - half],
    [cx + half, y, cz + half],
    [cx - half, y, cz + half],
  ];

  // Four separate legs up to the second platform.
  const levels = [0, 14, 28, 42, 57, 72, 87, 101, 115];
  for (const sx of [-1, 1])
    for (const sz of [-1, 1])
      for (let i = 1; i < levels.length; i++) {
        const section = (y: number) => {
          const { half, leg } = outline(y);
          return square(sx * (half - leg / 2), sz * (half - leg / 2), leg / 2, y);
        };
        panel(section(levels[i - 1]), section(levels[i]));
      }

  // One shaft from there to the top.
  for (let y = 115, step = 15; y < 276; step *= 0.93) {
    const next = Math.min(276, y + step);
    panel(square(0, 0, outline(y).half, y), square(0, 0, outline(next).half, next));
    y = next;
  }

  const deck = (half: number, y: number, thick: number) =>
    parts.push(paint(new THREE.BoxGeometry(half * 2, thick, half * 2).translate(0, y, 0), 1));
  deck(36, 57, 3.2);
  deck(34, 61, 2);
  deck(20.5, 115, 3);
  deck(19, 118.5, 2);
  deck(8, 276, 3);
  deck(5.5, 280, 5);
  parts.push(beam([0, 282, 0], [0, 298, 0], 4, 1.6, 1, 12));
  parts.push(beam([0, 296, 0], [0, 330, 0], 1.3, 0.7, 1, 8));

  // The arches under the first platform lean inward with the legs.
  const lean = (62.5 - 33.5) / 57;
  for (let side = 0; side < 4; side++) {
    for (const radius of [35, 38.5]) {
      let previous: V3 | null = null;
      for (let i = 0; i <= 26; i++) {
        const a = (i / 26) * Math.PI;
        const x = Math.cos(a) * radius;
        const y = 13 + Math.sin(a) * radius;
        const z = 61.5 - y * lean;
        const p: V3 = side === 0 ? [x, y, z] : side === 1 ? [z, y, x] : side === 2 ? [x, y, -z] : [-z, y, x];
        if (previous) parts.push(beam(previous, p, 0.95, 0.95, 1, 4));
        previous = p;
      }
    }
  }
  return assemble(parts, 0.42);
}

/** Meters. A desk model on a stand. */
export function jet() {
  const body = blend(
    1.6,
    chain(
      [[33.6, -0.7, 0], 1.2],
      [[31.4, -0.35, 0], 2.25],
      [[28, 0, 0], 3.05],
      [[25, 0, 0], 3.25],
      [[-12, 0, 0], 3.25],
      [[-19, 0.45, 0], 2.8],
      [[-27, 1.3, 0], 1.8],
      [[-34.5, 2.2, 0], 0.65],
    ),
    chain([[29.4, 1.5, 0], 1.6], [[26.5, 2.05, 0], 2.15], [[15, 2.05, 0], 2.1], [[8, 1.3, 0], 1.7]),
    egg([1, -2.3, 0], [11, 1.7, 3.6]),
  );
  const parts = [
    sculpt(body, [-37, -6, -6], [36.5, 6, 6], 168, (x, y, z) =>
      // A line of cabin windows and the cockpit glass.
      (Math.abs(y - 0.8) < 0.3 && x > -25 && x < 27 && Math.abs(z) > 1.5) || (x > 29.4 && y > 1.7 && y < 2.6)
        ? 0.25
        : 1,
    ),
  ];

  const wings = (outline: [number, number][], thick: number, root: V3, rise: number, taper: number) => {
    const reach = Math.max(...outline.map(([, along]) => along));
    const half = () => {
      const wing = plate(outline, thick).rotateX(Math.PI / 2);
      const p = wing.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const along = p.getZ(i);
        const lift = p.getY(i) * mix(1, taper, along / reach) + along * rise;
        p.setXYZ(i, p.getX(i) + root[0], lift + root[1], along + root[2]);
      }
      return faceted(wing);
    };
    parts.push(half(), mirrorZ(half()));
  };
  wings(
    [
      [14, 0],
      [-10.5, 29],
      [-14.5, 29],
      [-6.5, 9.5],
      [-6, 0],
    ],
    1.3,
    [0, -1.8, 2],
    0.11,
    0.3,
  );
  wings(
    [
      [-24, 0],
      [-32.2, 10],
      [-35.4, 10],
      [-32.4, 0],
    ],
    0.75,
    [0, 1.7, 0.8],
    0.1,
    0.4,
  );
  parts.push(
    plate(
      [
        [-20.5, 2.5],
        [-31.5, 14.6],
        [-36.3, 14.6],
        [-32.5, 2.2],
      ],
      0.75,
    ),
  );

  for (const side of [-1, 1])
    for (const [x, y, z] of [
      [6.4, -4.2, 11.7],
      [-1.6, -3.1, 20.8],
    ]) {
      parts.push(beam([x, y, side * z], [x - 5.2, y + 0.1, side * z], 1.45, 0.95, 1, 24));
      parts.push(beam([x + 0.02, y, side * z], [x + 0.06, y, side * z], 1.15, 1.15, 0.12, 24));
      parts.push(
        plate(
          [
            [x - 1, y + 1],
            [x - 5, y + 1],
            [x - 7, y + 3],
            [x - 3.4, y + 3],
          ],
          0.45,
        ).translate(0, 0, side * z),
      );
    }
  parts.push(...mount([0, -3, 0], -19, 60));
  return assemble(parts, 0.62);
}

/** Centimeters. A mug of black coffee. */
export function mug() {
  const profile = (
    [
      [0, 0.25],
      [2.6, 0.25],
      [2.8, 0],
      [3.2, 0.02],
      [3.65, 0.28],
      [3.95, 0.8],
      [4.08, 1.6],
      [4.1, 3],
      [4.1, 9.1],
      [4.07, 9.32],
      [3.98, 9.46],
      [3.86, 9.5],
      [3.75, 9.44],
      [3.69, 9.28],
      [3.68, 9],
      [3.68, 7.9],
    ] as const
  ).map(([r, y]) => new THREE.Vector2(r, y));
  const handle = wire(
    [
      [3.9, 7.75, 0],
      [5.3, 7.85, 0],
      [6.55, 7.1, 0],
      [6.85, 5.5, 0],
      [6.4, 3.8, 0],
      [5.2, 2.75, 0],
      [3.85, 2.35, 0],
    ],
    0.52,
    1,
    64,
  ).scale(1, 1, 1.45);
  return assemble(
    [
      paint(new THREE.LatheGeometry(profile, 120), 1),
      paint(new THREE.CircleGeometry(3.7, 96).rotateX(-Math.PI / 2).translate(0, 8.15, 0), 0.03),
      handle,
    ],
    0.62,
  );
}
