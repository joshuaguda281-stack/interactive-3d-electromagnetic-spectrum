import * as THREE from "three";
import { clamp, smooth } from "../../lib/tone";
import {
  assemble,
  beam,
  blend,
  bumpy,
  chain,
  egg,
  jointed,
  limb,
  mirrorZ,
  mirrored,
  mount,
  paint,
  plate,
  sculpt,
  type V3,
} from "../kit";

/** Meters. Swims to the right. */
export function whale() {
  const body = blend(
    0.8,
    chain(
      [[12, 0.12, 0], 0.5],
      [[10, 0.12, 0], 1.08],
      [[7.6, 0.06, 0], 1.55],
      [[4.4, -0.06, 0], 1.86],
      [[1.2, -0.08, 0], 1.92],
      [[-2, 0.02, 0], 1.68],
      [[-5.2, 0.2, 0], 1.18],
      [[-8.4, 0.46, 0], 0.62],
      [[-11.6, 0.8, 0], 0.26],
    ),
    egg([-7.2, 1.35, 0], [0.75, 0.5, 0.1], [0, 0, 0.5]),
    // The jaw is broader than the snout above it.
    mirrored(limb([11, -0.35, 0.35], [5, -0.7, 0.85], 0.5, 1.2)),
    mirrored(egg([-12.3, 0.85, 1.35], [0.62, 0.11, 1.75], [0, 0.42, 0])),
    mirrored(egg([4.6, -1.5, 2.7], [0.62, 0.13, 1.75], [0.32, -0.62, 0])),
  );
  const skin = (x: number, y: number, z: number) => {
    // Pleats run along the throat, and the belly is paler than the back.
    const angle = Math.atan2(z, -y - 0.05);
    const throat = smooth(-0.35, -0.7, y) * smooth(-1.5, 1.5, x) * (Math.abs(z) < 1.95 ? 1 : 0);
    const pleat = Math.sin(angle * 26) > 0.35 ? 0.42 : 0;
    const eye = Math.hypot(x - 7.6, y + 0.25) < 0.16 && Math.abs(z) > 1 ? 0.8 : 0;
    return clamp(0.86 + 0.14 * smooth(0.5, -0.8, y) - pleat * throat - eye);
  };
  return assemble(
    [sculpt(body, [-14, -3, -5], [13.2, 3, 5], 176, skin), ...mount([1, -1.7, 0], -6.4, 22)],
    -0.42,
  );
}

/** Meters. */
export function person() {
  const leg = (side: number, forward: number) =>
    blend(
      0.03,
      chain(
        [[0.082 * side, 0.92, 0], 0.088],
        [[0.092 * side, 0.7, 0.03 * forward + 0.008], 0.07],
        [[0.1 * side, 0.5, 0.05 * forward + 0.012], 0.05],
        [[0.104 * side, 0.36, 0.075 * forward - 0.016], 0.05],
        [[0.108 * side, 0.09, 0.11 * forward - 0.03], 0.033],
      ),
      limb(
        [0.108 * side, 0.046, 0.11 * forward - 0.035],
        [0.128 * side, 0.032, 0.11 * forward + 0.13],
        0.04,
        0.03,
      ),
    );
  const arm = (side: number, swing: number) =>
    blend(
      0.015,
      chain(
        [[0.172 * side, 1.392, 0], 0.05],
        [[0.2 * side, 1.25, -0.008], 0.042],
        [[0.215 * side, 1.11, -0.016 + swing * 0.03], 0.034],
        [[0.222 * side, 1.0, 0.012 + swing * 0.055], 0.034],
        [[0.226 * side, 0.86, 0.05 + swing * 0.09], 0.024],
      ),
      egg([0.226 * side, 0.79, 0.07 + swing * 0.11], [0.018, 0.06, 0.032], [-0.25, 0, 0]),
    );
  const torso = blend(
    0.09,
    egg([0, 1.27, 0], [0.165, 0.185, 0.105]),
    limb([-0.135, 1.385, 0], [0.135, 1.385, 0], 0.058),
    egg([0, 1.07, 0.004], [0.128, 0.17, 0.09]),
    egg([0, 0.93, -0.004], [0.158, 0.115, 0.108]),
  );
  const head = blend(
    0.025,
    limb([0, 1.4, -0.008], [0, 1.5, 0.004], 0.052, 0.046),
    egg([0, 1.592, 0.008], [0.073, 0.1, 0.09]),
    egg([0, 1.535, 0.034], [0.05, 0.05, 0.055]),
    egg([0, 1.628, -0.014], [0.082, 0.078, 0.092]),
  );
  const body = blend(0.035, blend(0.05, torso, leg(-1, 1), leg(1, -0.55)), head, arm(-1, -1), arm(1, 1));
  return assemble([sculpt(body, [-0.31, -0.02, -0.25], [0.31, 1.74, 0.3], 140)], 0.38);
}

/** Millimeters. A worker honey bee on an insect pin. */
export function bee() {
  const fuzz = (x: number, y: number, z: number) =>
    0.07 * Math.sin(x * 7.3) * Math.sin(y * 7.9 + 1) * Math.sin(z * 7.1);
  const thorax = egg([2.1, 0.35, 0], [2.15, 2.05, 2]);
  const front = blend(
    0.35,
    (x, y, z) => thorax(x, y, z) + fuzz(x, y, z),
    egg([4.75, -0.45, 0], [0.95, 1.5, 1.62], [0, 0, 0.25]),
    limb([5.1, -1.7, 0], [5.3, -2.7, 0], 0.4, 0.14),
  );
  const abdomen = blend(
    0.5,
    limb([-0.4, 0.1, 0], [-2.4, 0, 0], 1.05, 2.05),
    limb([-2.4, 0, 0], [-5.2, -0.75, 0], 2.05, 1.5),
    limb([-5.2, -0.75, 0], [-7.5, -1.6, 0], 1.5, 0.3),
  );
  const banded = (x: number, y: number) => {
    const along = x - y * 0.32;
    const phase = Math.abs((((along + 9) / 1.32) % 1) - 0.5);
    return 0.96 - 0.86 * smooth(0.2, 0.27, phase) * smooth(-0.85, -1, along);
  };
  const eyes = mirrored(egg([4.95, -0.2, 1.22], [0.62, 1.12, 0.52], [0.2, 0.35, 0.2]));

  const parts: THREE.BufferGeometry[] = [
    sculpt(blend(0.3, front, abdomen), [-8.4, -3.4, -2.8], [6.4, 2.9, 2.8], 140, (x, y) => banded(x, y)),
    sculpt(eyes, [4, -1.6, -2], [6, 1.2, 2], 60, 0.06),
  ];

  const oneSide = () => {
    const thin = [0.27, 0.24, 0.17, 0.09];
    const pieces = [
      ...jointed(
        [
          [3.3, -1.1, 1],
          [4.3, -1.2, 2.7],
          [5.2, -3.9, 3.4],
          [6.2, -4.7, 3.7],
        ],
        thin,
        0.24,
      ),
      ...jointed(
        [
          [2.1, -1.3, 1.1],
          [2, -0.9, 3.4],
          [1.5, -4.1, 4.5],
          [1.7, -5, 5.4],
        ],
        thin,
        0.24,
      ),
      ...jointed(
        [
          [0.9, -1.2, 1],
          [-0.7, -0.6, 3],
          [-2.7, -3.7, 3.7],
          [-3.9, -4.9, 4.2],
        ],
        [0.3, 0.3, 0.24, 0.1],
        0.24,
      ),
      ...jointed(
        [
          [5.3, 0.35, 0.42],
          [6.4, 1.25, 0.95],
          [8, 0.6, 1.55],
        ],
        [0.13, 0.12, 0.09],
        0.24,
      ),
      // A full pollen basket on the hind leg.
      paint(new THREE.SphereGeometry(0.62, 20, 14).scale(1, 1.35, 0.8).translate(-1.75, -2.2, 3.45), 0.9),
    ];

    const wing = (outline: [number, number][], veins: V3[][], sweep: number, lift: number, root: V3) => {
      const blade = [plate(outline, 0.07, 1, true)];
      for (const vein of veins)
        blade.push(
          ...jointed(
            vein,
            vein.map(() => 0.055),
            0.55,
            5,
          ),
        );
      for (const piece of blade) {
        pieces.push(
          piece
            .rotateX(Math.PI / 2)
            .rotateZ(-lift)
            .rotateY(sweep)
            .translate(...root),
        );
      }
    };
    wing(
      [
        [0, 0.2],
        [-2.6, 1.15],
        [-6.4, 1.75],
        [-9.2, 1.45],
        [-10.4, 0.2],
        [-9.2, -1],
        [-6, -1.55],
        [-2.6, -0.85],
        [0, -0.2],
      ],
      [
        [
          [0, 0.1, 0],
          [-3.2, 1, 0],
          [-6.6, 1.45, 0],
          [-9.2, 1.15, 0],
        ],
        [
          [0, 0, 0],
          [-3.4, 0.2, 0],
          [-6.4, 0.35, 0],
          [-9.8, 0.1, 0],
        ],
        [
          [0, -0.1, 0],
          [-3, -0.6, 0],
          [-6, -1, 0],
        ],
        [
          [-6.6, 1.45, 0],
          [-6.4, 0.35, 0],
          [-6, -1, 0],
        ],
      ],
      0.72,
      0.36,
      [2.7, 1.9, 0.75],
    );
    wing(
      [
        [0, 0.2],
        [-2.2, 0.85],
        [-4.9, 1.1],
        [-6.8, 0.6],
        [-7.2, -0.2],
        [-5.6, -1.05],
        [-2.6, -0.8],
        [0, -0.2],
      ],
      [
        [
          [0, 0, 0],
          [-3, 0.2, 0],
          [-6.4, 0.1, 0],
        ],
      ],
      0.36,
      0.2,
      [1.2, 1.75, 0.85],
    );
    return pieces;
  };
  parts.push(...oneSide(), ...oneSide().map(mirrorZ));
  parts.push(...mount([2, -1.5, 0], -8.4, 15));
  return assemble(parts, -0.62);
}

/** Millimeters. Falling drops are round like this, not teardrop-shaped. */
export function raindrop() {
  return assemble([bumpy(28, (d) => 1 - 0.09 * smooth(-0.3, -1, d.y) - 0.02 * smooth(0.3, 1, d.y), 0.94)]);
}

/** Micrometers. A water bear, walking to the right. */
export function tardigrade() {
  const segment = (x: number, y: number, r: number) => egg([x, y, 0], [r * 1.02, r * 0.94, r * 0.98]);
  const trunk = blend(
    26,
    segment(168, 112, 62),
    segment(92, 122, 86),
    segment(4, 126, 97),
    segment(-86, 122, 95),
    segment(-166, 108, 74),
  );
  const legs: [number, number, number, number][] = [
    // x at the hip, x at the foot, spread, foot height
    [120, 138, 88, 26],
    [22, 34, 98, 24],
    [-78, -74, 96, 24],
  ];
  const body = blend(
    22,
    trunk,
    limb([206, 102, 0], [240, 94, 0], 34, 24),
    ...legs.map(([hip, foot, spread, y]) => mirrored(limb([hip, 76, 58], [foot, y, spread], 40, 25))),
    mirrored(limb([-188, 74, 34], [-226, 30, 46], 38, 24)),
  );
  const wrinkled = (x: number, y: number, z: number) =>
    body(x, y, z) + 1.6 * Math.sin(x * 0.115 + 1) * smooth(40, 100, y);

  const claws: THREE.BufferGeometry[] = [];
  const feet = [...legs.map(([, foot, spread, y]) => [foot, y, spread, 1]), [-226, 30, 46, -0.6]];
  for (const side of [-1, 1])
    for (const [x, y, z, heading] of feet)
      for (const splay of [-12, -4, 4, 12]) {
        claws.push(
          beam(
            [x + splay * 0.8, y - 14, side * (z + 6)],
            [x + splay * 1.5 + 9 * heading, y - 30, side * (z + 19)],
            4.2,
            0.6,
            0.3,
            6,
          ),
        );
      }
  const spots = mirrored(egg([203, 130, 32], [7, 7, 6]));
  return assemble(
    [
      sculpt(wrinkled, [-275, -4, -140], [275, 235, 140], 124),
      sculpt(spots, [190, 118, -44], [216, 142, 44], 34, 0.05),
      ...claws,
    ],
    -0.5,
  );
}
