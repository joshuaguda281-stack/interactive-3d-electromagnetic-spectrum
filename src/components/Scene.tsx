import { useEffect, useRef, useState } from "react";
import { parse, read } from "../lib/physics";
import { prefersLessMotion, tuner } from "../lib/tuner";
import { SPECIMENS } from "../scene/specimens";
import { Stage } from "../scene/stage";

const START = 0.6; // about 4 m, next to a person
const SODIUM = Math.log10(589e-9);

function wavelengthFromAddress(): number | null {
  try {
    const result = parse(decodeURIComponent(window.location.hash.slice(1)));
    return result.ok ? result.log : null;
  } catch {
    return null;
  }
}

export interface SceneOptions {
  electric: boolean;
  magnetic: boolean;
  circular: boolean;
  playing: boolean;
}

export function Scene({ options }: { options: SceneOptions }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const labels = useRef(new Map<string, HTMLElement>());
  const stage = useRef<Stage | null>(null);
  const [broken, setBroken] = useState(false);
  const [used, setUsed] = useState(false);
  const [turned, setTurned] = useState(false);

  const hang = (id: string) => (element: HTMLElement | null) => {
    if (element) labels.current.set(id, element);
    else labels.current.delete(id);
  };

  useEffect(() => {
    let live = true;
    let touched = false;
    let current: Stage | null = null;
    try {
      current = new Stage(canvas.current!, labels.current, () => {
        touched = true;
        setUsed(true);
        setTurned(Boolean(stage.current?.orbit.turned));
      });
      stage.current = current;
    } catch (error) {
      console.error(error);
      setBroken(true);
    }

    const resize = new ResizeObserver(() => current?.resize());
    resize.observe(canvas.current!);
    // Labels are measured once, so measure again when the real font arrives.
    document.fonts.ready.then(() => current?.resize());

    let last = performance.now();
    let request = requestAnimationFrame(function loop(now) {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      tuner.step(dt);
      current?.frame(dt, tuner.log, tuner.gliding);
      request = requestAnimationFrame(loop);
    });

    // Open on a sweep from human scale down to the light of a sodium lamp, unless
    // the address already names a wavelength or the visitor takes over first.
    const requested = wavelengthFromAddress();
    if (requested !== null) tuner.jumpTo(requested);
    else if (prefersLessMotion()) tuner.jumpTo(SODIUM);
    else {
      tuner.jumpTo(START);
      Promise.all([document.fonts.ready, current?.prepare(START, SODIUM)]).then(() => {
        const untouched = !touched && tuner.resting && Math.abs(tuner.log - START) < 1e-6;
        if (live && untouched) tuner.glideTo(SODIUM, 3.6);
      });
    }

    // Keep the address up to date, so any wavelength can be shared as a link.
    const settle = tuner.onSettle((log) => {
      if (Math.abs(log - START) < 1e-6) return;
      try {
        const address = read("wavelength", log).replace(" ", "").replace("µ", "u");
        window.history.replaceState(null, "", `#${address}`);
      } catch {
        // Some embedded pages don't allow it. Nothing else depends on this.
      }
    });
    const follow = () => {
      const log = wavelengthFromAddress();
      if (log !== null) tuner.glideTo(log);
    };
    window.addEventListener("hashchange", follow);

    return () => {
      live = false;
      cancelAnimationFrame(request);
      resize.disconnect();
      settle();
      window.removeEventListener("hashchange", follow);
      current?.dispose();
      stage.current = null;
    };
  }, []);

  useEffect(() => {
    const now = stage.current;
    if (!now) return;
    now.wave.electric.shown = options.electric;
    now.wave.magnetic.shown = options.magnetic;
    now.wave.circular = options.circular;
    now.playing = options.playing;
    now.redraw();
  }, [options]);

  return (
    <>
      <canvas
        ref={canvas}
        role="img"
        aria-label="An electromagnetic wave in 3D, with a scale bar one wavelength long and models of everyday things at the same scale."
        className="scene absolute inset-0 size-full cursor-grab touch-none"
      />

      <div className="pointer-events-none absolute inset-0 overflow-hidden text-[15px] leading-[1.25] max-md:text-[13.5px] short:text-[12.5px]">
        {SPECIMENS.map(({ id, name, size }) => (
          <p key={id} ref={hang(id)} className="tag">
            <span className="block font-bold">{name}</span>
            {size}
          </p>
        ))}
        <p ref={hang("ruler")} className="tag">
          One wavelength
        </p>
        <p ref={hang("empty")} className="tag w-[36ch] text-center text-balance whitespace-normal!">
          You are inside a gold atom. Apart from its electrons, it is empty all the way down to the nucleus.
        </p>
      </div>

      {broken ? (
        <p className="absolute bottom-6 left-(--margin) max-w-[44ch]">
          Your browser couldn’t start 3D graphics, so the wave can’t be drawn. The dial and notes below still
          work.
        </p>
      ) : (
        <div className="absolute right-(--margin) bottom-4 text-right text-[14px] leading-snug max-md:hidden">
          {turned ? (
            <button
              type="button"
              className="cursor-pointer py-1 underline underline-offset-4"
              onClick={() => {
                stage.current?.orbit.reset();
                setTurned(false);
              }}
            >
              Reset view
            </button>
          ) : (
            !used && (
              <p className="pointer-events-none">
                Drag to look around, <span className="pointer-coarse:hidden">scroll</span>
                <span className="hidden pointer-coarse:inline">pinch</span> to tune
              </p>
            )
          )}
        </div>
      )}
    </>
  );
}
