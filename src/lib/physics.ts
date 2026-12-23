/** Everything on the dial is stored as log10(wavelength in meters). */

const SPEED_OF_LIGHT = 299_792_458; // m/s
const PLANCK_TIMES_C = 1.239_841_984e-6; // eV·m

/** The dial runs from 100 km on the left to 1 fm on the right. */
export const LONGEST = 5;
export const SHORTEST = -15;
export const SPAN = LONGEST - SHORTEST;

/** Limits of human vision, 750 nm to 380 nm. */
export const RED_EDGE = Math.log10(750e-9);
export const VIOLET_EDGE = Math.log10(380e-9);

export type Quantity = "wavelength" | "frequency" | "energy";

type Unit = readonly [scale: number, symbol: string];

const UNITS: Record<Quantity, readonly Unit[]> = {
  wavelength: [
    [1e3, "km"],
    [1, "m"],
    [1e-2, "cm"],
    [1e-3, "mm"],
    [1e-6, "µm"],
    [1e-9, "nm"],
    [1e-12, "pm"],
    [1e-15, "fm"],
  ],
  frequency: [
    [1e21, "ZHz"],
    [1e18, "EHz"],
    [1e15, "PHz"],
    [1e12, "THz"],
    [1e9, "GHz"],
    [1e6, "MHz"],
    [1e3, "kHz"],
    [1, "Hz"],
  ],
  energy: [
    [1e9, "GeV"],
    [1e6, "MeV"],
    [1e3, "keV"],
    [1, "eV"],
    [1e-3, "meV"],
    [1e-6, "µeV"],
    [1e-9, "neV"],
    [1e-12, "peV"],
  ],
};

/** 5.89e-7 becomes "589 nm". Always three significant figures, so digits don't jump while dragging. */
function withUnit(value: number, units: readonly Unit[], digits = 3): string {
  const [scale, symbol] = units.find(([s]) => value / s >= 0.9995) ?? units[units.length - 1];
  return `${(value / scale).toPrecision(digits)} ${symbol}`;
}

export function read(kind: Quantity, log: number): string {
  const meters = 10 ** log;
  if (kind === "wavelength") return withUnit(meters, UNITS.wavelength);
  if (kind === "frequency") return withUnit(SPEED_OF_LIGHT / meters, UNITS.frequency);
  return withUnit(PLANCK_TIMES_C / meters, UNITS.energy);
}

/** For lists: "3 m", not "3.00 m". */
export function shortLength(meters: number): string {
  const [number, symbol] = withUnit(meters, UNITS.wavelength).split(" ");
  return `${Number(number)} ${symbol}`;
}

const LENGTHS: Record<string, number> = {
  km: 1e3,
  m: 1,
  cm: 1e-2,
  mm: 1e-3,
  um: 1e-6,
  nm: 1e-9,
  pm: 1e-12,
  fm: 1e-15,
};
const FREQUENCIES: Record<string, number> = {
  hz: 1,
  khz: 1e3,
  mhz: 1e6,
  ghz: 1e9,
  thz: 1e12,
  phz: 1e15,
  ehz: 1e18,
  zhz: 1e21,
};
// Case matters here: 1 meV and 1 MeV are nine orders of magnitude apart.
const ENERGIES: Record<string, number> = {
  peV: 1e-12,
  neV: 1e-9,
  ueV: 1e-6,
  meV: 1e-3,
  eV: 1,
  keV: 1e3,
  MeV: 1e6,
  GeV: 1e9,
};

export type Parsed = { ok: true; log: number } | { ok: false; reason: string };

/**
 * Reads "405 nm", "98.5MHz" or "12 keV". A bare number borrows the unit that
 * was on screen before the visitor started typing.
 */
export function parse(text: string, previous = ""): Parsed {
  const match = text
    .trim()
    .replace(/[µμ]/g, "u")
    .match(/^([\d.,]+(?:e[+-]?\d+)?)\s*([a-z]*)$/i);
  const help = "Try something like 405 nm, 98.5 MHz or 12 keV.";
  if (!match) return { ok: false, reason: help };

  const digits = match[1].includes(".") ? match[1].replace(/,/g, "") : match[1].replace(",", ".");
  const amount = Number(digits);
  const unit = match[2] || (previous.split(" ")[1] ?? "").replace("µ", "u");
  if (!Number.isFinite(amount) || amount <= 0) return { ok: false, reason: help };

  const lower = unit.toLowerCase();
  const energy = ENERGIES[unit] ?? ENERGIES[lower.replace(/ev$/, "eV")];
  let meters: number;
  if (LENGTHS[lower]) meters = amount * LENGTHS[lower];
  else if (FREQUENCIES[lower]) meters = SPEED_OF_LIGHT / (amount * FREQUENCIES[lower]);
  else if (energy) meters = PLANCK_TIMES_C / (amount * energy);
  else return { ok: false, reason: `“${unit}” isn’t a unit this dial knows. ${help}` };

  const log = Math.log10(meters);
  if (log > LONGEST + 1e-6 || log < SHORTEST - 1e-6) {
    return { ok: false, reason: "That’s off the dial, which runs from 100 km to 1 fm." };
  }
  return { ok: true, log };
}

const LARGE_NUMBERS: readonly (readonly [number, string])[] = [
  [1e24, "septillion"],
  [1e21, "sextillion"],
  [1e18, "quintillion"],
  [1e15, "quadrillion"],
  [1e12, "trillion"],
  [1e9, "billion"],
  [1e6, "million"],
  [1e3, "thousand"],
];

/** How much slower the on-screen wave oscillates than the real one, in words. */
export function slowdown(log: number, cyclesPerSecondOnScreen: number): string {
  const factor = SPEED_OF_LIGHT / 10 ** log / cyclesPerSecondOnScreen;
  const [scale, word] = LARGE_NUMBERS.find(([s]) => factor >= s) ?? [1, ""];
  const amount = Number((factor / scale).toPrecision(1));
  return `${amount} ${word}`.trim();
}
