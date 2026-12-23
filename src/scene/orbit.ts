import { clamp } from "../lib/tone";
import { tuner } from "../lib/tuner";

const LOWEST = 0.03;
const HIGHEST = 1.25;

/**
 * Drag to look around, pinch or scroll to change the wavelength. Zooming in on
 * the scene and moving to shorter waves are the same thing here.
 */
export class Orbit {
  private angle = 0;
  private height = 0.3;
  private goal = { angle: 0, height: 0.3 };
  private home = { angle: 0, height: 0.3 };
  private pointers = new Map<number, { x: number; y: number }>();
  private pinch = 0;
  private stop = new AbortController();
  /** True once the visitor has turned the scene away from its starting view. */
  turned = false;

  constructor(
    private surface: HTMLElement,
    private onUse: () => void,
  ) {
    const { signal } = this.stop;
    surface.addEventListener("pointerdown", this.down, { signal });
    surface.addEventListener("pointermove", this.move, { signal });
    for (const end of ["pointerup", "pointercancel", "lostpointercapture"] as const) {
      surface.addEventListener(end, this.up, { signal });
    }
    window.addEventListener("wheel", this.wheel, { signal, passive: false });
  }

  setHome(angle: number, height: number) {
    this.home = { angle, height };
    if (!this.turned) this.goal = { ...this.home };
  }

  reset() {
    this.turned = false;
    // Unwind the short way round.
    const turn = Math.PI * 2;
    this.angle -= Math.round((this.angle - this.home.angle) / turn) * turn;
    this.goal = { ...this.home };
  }

  /** Snap to the goal without easing. */
  settle() {
    this.angle = this.goal.angle;
    this.height = this.goal.height;
  }

  /** Eases toward the goal. Returns true while still moving. */
  step(dt: number): boolean {
    const t = 1 - Math.exp(-dt * 11);
    const da = this.goal.angle - this.angle;
    const dh = this.goal.height - this.height;
    this.angle += da * t;
    this.height += dh * t;
    return Math.abs(da) + Math.abs(dh) > 1e-4;
  }

  get view() {
    return { angle: this.angle, height: this.height };
  }

  dispose() {
    this.stop.abort();
  }

  private spread() {
    const [a, b] = [...this.pointers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  private down = (event: PointerEvent) => {
    if (event.button !== 0) return;
    this.surface.setPointerCapture(event.pointerId);
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (this.pointers.size === 2) this.pinch = this.spread();
    this.surface.dataset.held = "";
  };

  private move = (event: PointerEvent) => {
    const last = this.pointers.get(event.pointerId);
    if (!last) return;
    const dx = event.clientX - last.x;
    const dy = event.clientY - last.y;
    last.x = event.clientX;
    last.y = event.clientY;

    if (this.pointers.size === 1) {
      this.goal.angle -= dx * 0.0052;
      this.goal.height = clamp(this.goal.height + dy * 0.0042, LOWEST, HIGHEST);
      this.turned = true;
    } else if (this.pointers.size === 2) {
      const spread = this.spread();
      // Spreading fingers to ten times the distance crosses one factor of ten.
      if (this.pinch > 0 && spread > 0) tuner.nudge(Math.log10(spread / this.pinch) * 1.6);
      this.pinch = spread;
    }
    this.onUse();
  };

  private up = (event: PointerEvent) => {
    this.pointers.delete(event.pointerId);
    if (this.pointers.size === 0) delete this.surface.dataset.held;
  };

  private wheel = (event: WheelEvent) => {
    const lines = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 18 : 1;
    const sideways = Math.abs(event.deltaX) > Math.abs(event.deltaY);
    // In narrow windows the list of examples scrolls sideways on its own.
    if (sideways && event.target instanceof Element && event.target.closest("[data-scrolls]")) return;
    event.preventDefault();
    // A trackpad pinch arrives as a wheel event with ctrlKey set, and pinching out is negative.
    const amount = event.ctrlKey
      ? -event.deltaY * 0.012
      : (sideways ? event.deltaX : event.deltaY) * lines * 0.0024;
    tuner.nudge(clamp(amount, -0.6, 0.6));
    this.onUse();
  };
}
