import { LONGEST, RED_EDGE, SHORTEST, VIOLET_EDGE } from "./physics";

export type BandId = "radio" | "microwave" | "infrared" | "visible" | "ultraviolet" | "xray" | "gamma";

/** Somewhere in daily life or science where one exact wavelength is used. */
export interface Station {
  name: string;
  meters: number;
}

export interface Band {
  id: BandId;
  name: string;
  /** Edges, in log10 meters. */
  from: number;
  to: number;
  /** Where the dial lands when the band's name is clicked. */
  home: number;
  text: string;
  stations: readonly Station[];
  /**
   * Ink width of the word in ems at each edge of the band, and the blank space
   * before its first letter. Measured from the font at weight 600.
   */
  ink: readonly [atFrom: number, atTo: number];
  bearing: readonly [atFrom: number, atTo: number];
}

export const BANDS: readonly Band[] = [
  {
    id: "radio",
    name: "Radio",
    from: LONGEST,
    to: 0,
    home: 3,
    text: "Radio waves run from about a meter to longer than a city. They bend around hills, pass through walls, and push electrons up and down a metal antenna. That push is all a receiver needs.",
    stations: [
      { name: "Submarine messages", meters: 15e3 },
      { name: "AM radio", meters: 300 },
      { name: "Shortwave radio", meters: 30 },
      { name: "MRI scanner", meters: 4.7 },
      { name: "FM radio", meters: 3 },
    ],
    ink: [4.975, 3.935],
    bearing: [0.154, 0.12],
  },
  {
    id: "microwave",
    name: "Microwave",
    from: 0,
    to: -3,
    home: 0.122,
    text: "Microwaves are short enough to aim in a narrow beam, so radar, satellites and Wi-Fi all use them. They also make water molecules turn back and forth, which is how they heat food.",
    stations: [
      { name: "Hydrogen in the Milky Way", meters: 0.211 },
      { name: "GPS", meters: 0.19 },
      { name: "Wi-Fi, microwave ovens", meters: 0.122 },
      { name: "Airport body scanner", meters: 0.01 },
      { name: "Glow of the Big Bang", meters: 1.87e-3 },
    ],
    ink: [7.521, 6.668],
    bearing: [0.12, 0.105],
  },
  {
    id: "infrared",
    name: "Infrared",
    from: -3,
    to: RED_EDGE,
    home: 9.4e-6,
    text: "Everything warm gives off infrared, including you. It makes molecules stretch and bend, and you feel that as heat. Thermal cameras can detect it in total darkness, but your eyes can’t.",
    stations: [
      { name: "Laser cutter", meters: 10.6e-6 },
      { name: "Heat from your body", meters: 9.4e-6 },
      { name: "Fiber-optic internet", meters: 1.55e-6 },
      { name: "TV remote", meters: 940e-9 },
    ],
    ink: [5.073, 4.474],
    bearing: [0.105, 0.088],
  },
  {
    id: "visible",
    name: "Visible",
    from: RED_EDGE,
    to: VIOLET_EDGE,
    home: 589e-9,
    text: "The only light your eyes can detect takes up 1.5% of this dial. Each wavelength is one pure color. The virus above is smaller than a single wave, so ordinary microscopes can’t show it clearly.",
    stations: [
      { name: "Red laser pointer", meters: 650e-9 },
      { name: "Sodium street lamp", meters: 589e-9 },
      { name: "Green laser pointer", meters: 532e-9 },
      { name: "Blue LED", meters: 450e-9 },
      { name: "Blu-ray laser", meters: 405e-9 },
    ],
    ink: [3.688, 3.634],
    bearing: [0, 0],
  },
  {
    id: "ultraviolet",
    name: "Ultraviolet",
    from: VIOLET_EDGE,
    to: -8,
    home: 254e-9,
    text: "Each photon now carries enough energy to break chemical bonds. That is why ultraviolet burns skin, fades paint and kills germs. The ozone layer stops the most harmful part of what the Sun sends.",
    stations: [
      { name: "Black light", meters: 365e-9 },
      { name: "Sunburn", meters: 305e-9 },
      { name: "Germ-killing lamp", meters: 254e-9 },
      { name: "Chip-printing machine", meters: 13.5e-9 },
    ],
    ink: [5.658, 5.255],
    bearing: [0.08, 0.069],
  },
  {
    id: "xray",
    name: "X-ray",
    from: -8,
    to: -11,
    home: 154e-12,
    text: "X-rays pass through skin and muscle but not so easily through bone, so they cast a shadow of the skeleton. They are about as short as an atom is wide, which lets them map the atoms in a crystal.",
    stations: [
      { name: "Solar flare", meters: 400e-12 },
      { name: "Rosalind Franklin’s DNA photo", meters: 154e-12 },
      { name: "Mammogram", meters: 71e-12 },
      { name: "CT scan", meters: 18e-12 },
    ],
    ink: [2.802, 2.417],
    bearing: [0, 0],
  },
  {
    id: "gamma",
    name: "Gamma",
    from: -11,
    to: SHORTEST,
    home: 18e-15,
    text: "Gamma rays come from inside atomic nuclei and from the most violent events in space. They are hard to stop and they damage living cells, which is why doctors aim them at tumors.",
    stations: [
      { name: "Bone scan", meters: 8.8e-12 },
      { name: "PET scan", meters: 2.4e-12 },
      { name: "Gamma Knife surgery", meters: 992e-15 },
      { name: "Thunderstorm flash", meters: 62e-15 },
      { name: "Supernova remnant", meters: 18e-15 },
    ],
    ink: [3.127, 2.63],
    bearing: [0.048, 0.031],
  },
];

export function bandAt(log: number): Band {
  return BANDS.find((band) => log > band.to) ?? BANDS[BANDS.length - 1];
}
