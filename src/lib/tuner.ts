import { useSyncExternalStore } from "react";
import { bandAt, type Band } from "./bands";
import { LONGEST, RED_EDGE, SHORTEST, VIOLET_EDGE } from "./physics";
import { clamp, mix } from "./tone";

/*
 * Visible light is only 0.3 of the dial's 20 decades. At a steady speed it
 * would flash past, so motion is measured in "travel": the same as decades,
 * except that the visible part is stretched and takes longer to cross.
 */
const STRETCH = 9;
const RED = LONGEST - RED_EDGE;
const VIOLET = LONGEST - VIOLET_EDGE;
const EXTRA = (VIOLET - RED) * (STRETCH - 1);

function toTravel(log: number): number {
  const p = LONGEST - log;
  if (p <= RED) return p;
  if (p <= VIOLET) return RED + (p - RED) * STRETCH;
  return p + EXTRA;
}

function fromTravel(u: number): number {
  if (u <= RED) return LONGEST - u;
  if (u <= VIOLET + EXTRA) return LONGEST - (RED + (u - RED) / STRETCH);
  return LONGEST - (u - EXTRA);
}

const END = toTravel(SHORTEST);
const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

export const prefersLessMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

type Listener = (log: number) => void;

/** Holds the current wavelength. The scene and the interface both follow it. */
class Tuner {
  log = 0.6;
  band: Band = bandAt(this.log);
  private at = toTravel(this.log);
  private goal = this.at;
  private glide: { from: number; to: number; t: number; seconds: number } | null = null;
  private moving = true;
  private listeners = new Set<Listener>();
  private bandListeners = new Set<() => void>();
  private settleListeners = new Set<Listener>();

  /** Follow a finger or pointer closely. */
  follow(log: number) {
    this.glide = null;
    this.goal = toTravel(clamp(log, SHORTEST, LONGEST));
  }

  /** Step along the dial by some amount of travel. Positive means shorter waves. */
  nudge(travel: number) {
    this.glide = null;
    this.goal = clamp(this.goal + travel, 0, END);
  }

  /** Move to a wavelength, passing through everything in between. */
  glideTo(log: number, seconds?: number) {
    const to = toTravel(clamp(log, SHORTEST, LONGEST));
    this.goal = to;
    if (prefersLessMotion()) {
      this.jumpTo(log);
      return;
    }
    const distance = Math.abs(to - this.at);
    this.glide = { from: this.at, to, t: 0, seconds: seconds ?? Math.min(3, 0.7 + distance * 0.16) };
  }

  jumpTo(log: number) {
    this.glide = null;
    this.goal = this.at = toTravel(clamp(log, SHORTEST, LONGEST));
    this.moving = true;
  }

  /** Called once per frame. */
  step(dt: number) {
    const before = this.at;
    if (this.glide) {
      const g = this.glide;
      g.t = Math.min(1, g.t + dt / g.seconds);
      this.at = mix(g.from, g.to, ease(g.t));
      if (g.t === 1) this.glide = null;
    } else {
      this.at += (this.goal - this.at) * (1 - Math.exp(-dt * 15));
      if (Math.abs(this.goal - this.at) < 2e-5) this.at = this.goal;
    }

    const moved = this.at !== before;
    if (moved || this.moving) {
      this.log = fromTravel(this.at);
      const band = bandAt(this.log);
      this.listeners.forEach((fn) => fn(this.log));
      if (band !== this.band) {
        this.band = band;
        this.bandListeners.forEach((fn) => fn());
      }
      if (!moved && !this.glide) this.settleListeners.forEach((fn) => fn(this.log));
    }
    this.moving = moved;
  }

  /** True during a long move, such as after clicking a band's name. */
  get gliding() {
    return this.glide !== null;
  }

  get resting() {
    return this.glide === null && this.at === this.goal;
  }

  /** Runs on every frame in which the wavelength changed, and once right away. */
  onTune(fn: Listener) {
    this.listeners.add(fn);
    fn(this.log);
    return () => void this.listeners.delete(fn);
  }

  onSettle(fn: Listener) {
    this.settleListeners.add(fn);
    return () => void this.settleListeners.delete(fn);
  }

  onBand = (fn: () => void) => {
    this.bandListeners.add(fn);
    return () => void this.bandListeners.delete(fn);
  };
}

export const tuner = new Tuner();

export const useBand = () => useSyncExternalStore(tuner.onBand, () => tuner.band);
