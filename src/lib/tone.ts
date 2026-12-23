import { LONGEST, RED_EDGE, SHORTEST, VIOLET_EDGE } from "./physics";

/*
 * The one rule of this page: only light that people can see gets a color.
 * Every other wavelength is a neutral grey, running from pale at the
 * low-energy end to near black at the high-energy end.
 */

type RGB = [number, number, number];

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (lo: number, hi: number, v: number) => {
  const t = clamp((v - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
};

const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGamma = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

function hexToLinear(hex: string): RGB {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => toLinear(v / 255)) as RGB;
}

// Blending happens in OKLab so that neighbors on the rainbow mix without going muddy.
function toLab([r, g, b]: RGB): RGB {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function fromLab([L, a, b]: RGB): RGB {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    clamp(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    clamp(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    clamp(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
  ];
}

const mixLab = (a: RGB, b: RGB, t: number): RGB => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
];

/**
 * How each wavelength looks, as close as an sRGB screen can get. Pure spectral
 * colors are more saturated than any screen can show.
 */
const RAINBOW: readonly (readonly [nm: number, lab: RGB])[] = (
  [
    [400, "#5a1298"],
    [410, "#6010b6"],
    [420, "#5e12ce"],
    [430, "#5518de"],
    [440, "#4622ea"],
    [450, "#3230f2"],
    [460, "#1a4af8"],
    [470, "#0070fa"],
    [480, "#0098f0"],
    [490, "#00b9c8"],
    [500, "#00bf9c"],
    [510, "#00c47a"],
    [520, "#0aca5a"],
    [530, "#24d23e"],
    [540, "#52da1e"],
    [550, "#86e000"],
    [560, "#bfe600"],
    [570, "#f0dc00"],
    [580, "#ffbc00"],
    [589, "#ff9c00"],
    [600, "#ff6e00"],
    [610, "#ff5200"],
    [620, "#fb3b05"],
    [640, "#f0220c"],
    [660, "#e01710"],
    [680, "#c90f13"],
    [700, "#ad0c14"],
  ] as const
).map(([nm, hex]) => [nm, toLab(hexToLinear(hex))]);

function rainbowAt(nm: number): RGB {
  const v = clamp(nm, 400, 700);
  const i = Math.max(
    1,
    RAINBOW.findIndex(([stop]) => stop >= v),
  );
  const [lo, a] = RAINBOW[i - 1];
  const [hi, b] = RAINBOW[i];
  return mixLab(a, b, (v - lo) / (hi - lo));
}

/** OKLab lightness of the grey at a given point on the dial. */
function greyAt(log: number): RGB {
  const L =
    log >= RED_EDGE
      ? mix(0.7, 0.86, (log - RED_EDGE) / (LONGEST - RED_EDGE))
      : mix(0.325, 0.43, clamp((log - SHORTEST) / (VIOLET_EDGE - SHORTEST)));
  return [L, 0, 0];
}

export interface Tone {
  /** Page color, 0 to 255. */
  page: RGB;
  /** The same color as light, scaled so its brightest channel is 1. */
  light: RGB;
  /** 0 when the wavelength is invisible, 1 when it is fully visible. */
  color: number;
  /** Relative luminance of the page, 0 to 1. */
  luminance: number;
  /** Whether white text reads better on it than black. */
  darkPage: boolean;
}

export function toneAt(log: number): Tone {
  const nm = 10 ** (log + 9);
  const color = nm > 550 ? 1 - smooth(698, 750, nm) : smooth(380, 402, nm);
  const lab =
    color > 0
      ? mixLab(greyAt(nm > 550 ? Math.max(log, RED_EDGE) : Math.min(log, VIOLET_EDGE)), rainbowAt(nm), color)
      : greyAt(log);
  const linear = fromLab(lab);
  const brightest = Math.max(...linear, 1e-4);
  const luminance = 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  return {
    page: linear.map((v) => Math.round(255 * toGamma(v))) as RGB,
    light: linear.map((v) => v / brightest) as RGB,
    color,
    luminance,
    darkPage: luminance < 0.183,
  };
}

export const css = ([r, g, b]: RGB) => `rgb(${r} ${g} ${b})`;

/** CSS gradient showing every page color between two points on the dial. */
export function toneGradient(from: number, to: number, steps: number): string {
  const stops: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    stops.push(`${css(toneAt(mix(from, to, t)).page)} ${(t * 100).toFixed(2)}%`);
  }
  return `linear-gradient(to right, ${stops.join(", ")})`;
}
