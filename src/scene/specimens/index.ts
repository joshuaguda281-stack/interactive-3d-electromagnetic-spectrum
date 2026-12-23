import type { BufferGeometry } from "three";
import { electronCloud, nucleus, proton } from "./atoms";
import { bacterium, coldVirus, dna, phage, pollen, redCell } from "./cells";
import { bee, person, raindrop, tardigrade, whale } from "./creatures";
import { jet, mountain, mug, tower } from "./structures";

export interface Specimen {
  id: string;
  name: string;
  size: string;
  /** Its real size along the longest side. */
  meters: number;
  /** How many meters one unit of the model stands for. */
  unit: number;
  /** Which way it drifts as it grows out of view. 0 means you pass through the middle of it. */
  side: -1 | 0 | 1;
  build: () => BufferGeometry;
}

/** Things to compare the wave with, about one for every factor of ten. */
export const SPECIMENS: readonly Specimen[] = [
  {
    id: "mountain",
    name: "Mount Everest",
    size: "8.8 km high",
    meters: 8850,
    unit: 1e3,
    side: 1,
    build: mountain,
  },
  { id: "tower", name: "Eiffel Tower", size: "330 m tall", meters: 330, unit: 1, side: -1, build: tower },
  { id: "jet", name: "Jumbo jet", size: "71 m long", meters: 71, unit: 1, side: 1, build: jet },
  { id: "whale", name: "Blue whale", size: "25 m long", meters: 25, unit: 1, side: -1, build: whale },
  { id: "person", name: "Person", size: "1.7 m tall", meters: 1.7, unit: 1, side: 1, build: person },
  { id: "mug", name: "Coffee mug", size: "9.5 cm tall", meters: 0.095, unit: 1e-2, side: -1, build: mug },
  { id: "bee", name: "Honey bee", size: "15 mm long", meters: 0.015, unit: 1e-3, side: 1, build: bee },
  {
    id: "raindrop",
    name: "Raindrop",
    size: "2 mm across",
    meters: 2e-3,
    unit: 1e-3,
    side: -1,
    build: raindrop,
  },
  {
    id: "tardigrade",
    name: "Tardigrade",
    size: "0.5 mm long",
    meters: 5e-4,
    unit: 1e-6,
    side: 1,
    build: tardigrade,
  },
  {
    id: "pollen",
    name: "Pollen grain",
    size: "30 µm across",
    meters: 30e-6,
    unit: 1e-6,
    side: -1,
    build: pollen,
  },
  {
    id: "red-cell",
    name: "Red blood cell",
    size: "7.8 µm across",
    meters: 7.8e-6,
    unit: 1e-6,
    side: 1,
    build: redCell,
  },
  {
    id: "bacterium",
    name: "E. coli bacterium",
    size: "2 µm long",
    meters: 2e-6,
    unit: 1e-6,
    side: -1,
    build: bacterium,
  },
  {
    id: "phage",
    name: "Bacteriophage, a virus",
    size: "about 200 nm tall",
    meters: 2e-7,
    unit: 8e-10,
    side: 1,
    build: phage,
  },
  {
    id: "cold-virus",
    name: "Common cold virus",
    size: "30 nm across",
    meters: 3e-8,
    unit: 1e-9,
    side: -1,
    build: coldVirus,
  },
  { id: "dna", name: "DNA", size: "2 nm wide", meters: 7.5e-9, unit: 1e-9, side: 1, build: dna },
  {
    id: "atom",
    name: "Gold atom",
    size: "0.29 nm across",
    meters: 2.9e-10,
    unit: 1e-9,
    side: 0,
    build: electronCloud,
  },
  {
    id: "nucleus",
    name: "Nucleus of a gold atom",
    size: "14 fm across",
    meters: 1.4e-14,
    unit: 1e-15,
    side: -1,
    build: nucleus,
  },
  {
    id: "proton",
    name: "Proton",
    size: "1.7 fm across",
    meters: 1.7e-15,
    unit: 1e-15,
    side: 1,
    build: proton,
  },
];
