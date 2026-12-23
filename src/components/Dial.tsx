import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { BANDS, type BandId } from "../lib/bands";
import { LONGEST, read, RED_EDGE, SHORTEST, SPAN, VIOLET_EDGE } from "../lib/physics";
import { clamp, mix, toneAt, toneGradient } from "../lib/tone";
import { tuner, useBand } from "../lib/tuner";
import { cn } from "../utils/cn";

/** Position along the dial, from 0 at the left to 1 at the right. */
const place = (log: number) => (LONGEST - log) / SPAN;
const percent = (fraction: number) => `${(fraction * 100).toFixed(3)}%`;

const SLIT = { from: place(RED_EDGE), to: place(VIOLET_EDGE) };
const SLIT_MIDDLE = (SLIT.from + SLIT.to) / 2;

const DECADES = Array.from({ length: SPAN - 1 }, (_, i) => LONGEST - 1 - i);
const NAMED: Record<number, string> = {
  3: "1 km",
  0: "1 m",
  [-3]: "1 mm",
  [-6]: "1 µm",
  [-9]: "1 nm",
  [-12]: "1 pm",
};
const NANOMETERS = [700, 600, 500, 400];

/** The greys on either side, with the only colors anyone can see in the slit between them. */
const STRIP_BACKGROUND = (() => {
  const paint = (from: number, to: number, steps: number) => {
    const inner = toneGradient(from, to, steps).slice("linear-gradient(to right, ".length, -1);
    return inner.replace(/([\d.]+)%/g, (_, p) => percent(mix(place(from), place(to), Number(p) / 100)));
  };
  return `linear-gradient(to right, ${paint(LONGEST, RED_EDGE, 6)}, ${paint(RED_EDGE, VIOLET_EDGE, 24)}, ${paint(VIOLET_EDGE, SHORTEST, 6)})`;
})();

/** One line that starts as long lazy waves and ends too tight to count. */
function chirp(width: number, middle: number, height: number): string {
  const longest = Math.max(80, width * 0.125);
  const rate = Math.log(longest / 3.1);
  const turns = width / (longest * rate);
  let path = "";
  for (let x = 0; x <= width;) {
    const squeeze = Math.exp((rate * x) / width);
    const y = middle - Math.sin(turns * (squeeze - 1) * Math.PI * 2) * height;
    path += `${path ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`;
    x += Math.min(3, longest / squeeze / 9);
  }
  return path;
}

/**
 * Where each name sits along the dial. Normally that is the middle of its band.
 * Visible light is so narrow that on a phone its neighbors have to make room.
 */
const NAME_AT: Partial<Record<BandId, number>> = { ultraviolet: 0.616 };
const NAME_AT_ON_PHONES: Partial<Record<BandId, number>> = {
  microwave: 0.318,
  infrared: 0.452,
  ultraviolet: 0.641,
  xray: 0.735,
};

/** Keyboard steps, in travel. */
const STEPS: Record<string, number> = {
  ArrowRight: 0.05,
  ArrowUp: 0.05,
  ArrowLeft: -0.05,
  ArrowDown: -0.05,
  PageDown: 1,
  PageUp: -1,
};

export function stepWithKey(event: KeyboardEvent | globalThis.KeyboardEvent) {
  if (event.key === "Home") tuner.glideTo(LONGEST);
  else if (event.key === "End") tuner.glideTo(SHORTEST);
  else if (STEPS[event.key]) tuner.nudge(STEPS[event.key] * (event.shiftKey ? 5 : 1));
  else return;
  event.preventDefault();
}

/** Turns presses and drags on an element into a fraction of its width. */
function useScrub(onScrub: (fraction: number) => void) {
  const at = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    onScrub(clamp((event.clientX - box.left) / box.width));
  };
  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      at(event);
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) at(event);
    },
  };
}

export function Dial() {
  const strip = useRef<HTMLDivElement>(null);
  const needle = useRef<HTMLDivElement>(null);
  const band = useBand();
  const [size, setSize] = useState({ width: 1200, height: 62 });
  const scrub = useScrub((t) => tuner.follow(mix(LONGEST, SHORTEST, t)));

  useLayoutEffect(() => {
    const element = strip.current!;
    const observer = new ResizeObserver(() =>
      setSize({ width: element.clientWidth, height: element.clientHeight }),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(
    () =>
      tuner.onTune((log) => {
        needle.current!.style.left = percent(place(log));
        strip.current!.setAttribute("aria-valuenow", (((LONGEST - log) / SPAN) * 100).toFixed(1));
        strip.current!.setAttribute("aria-valuetext", `${read("wavelength", log)}, ${tuner.band.name}`);
      }),
    [],
  );

  const { width, height } = size;
  const line = useMemo(() => chirp(width, height * 0.42, height * 0.24), [width, height]);

  return (
    <div className="relative pt-(--lens) select-none">
      <Magnifier width={width} />

      <div
        ref={strip}
        role="slider"
        tabIndex={0}
        aria-label="Wavelength, from radio to gamma"
        aria-valuemin={0}
        aria-valuemax={100}
        className="relative h-(--strip) cursor-ew-resize touch-none"
        style={{ background: STRIP_BACKGROUND }}
        onKeyDown={stepWithKey}
        {...scrub}
      >
        <svg className="absolute inset-0 size-full" viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
          <defs>
            <clipPath id="pale-half">
              <rect width={width * SLIT_MIDDLE} height={height} />
            </clipPath>
            <clipPath id="dark-half">
              <rect x={width * SLIT_MIDDLE} width={width * (1 - SLIT_MIDDLE)} height={height} />
            </clipPath>
          </defs>
          <path d={line} fill="none" stroke="#000" strokeWidth="1.3" clipPath="url(#pale-half)" />
          <path d={line} fill="none" stroke="#fff" strokeWidth="1.2" clipPath="url(#dark-half)" />
          {DECADES.map((log) => {
            const x = width * place(log);
            return (
              <line
                key={log}
                x1={x}
                x2={x}
                y1={height}
                y2={height - (NAMED[log] ? 15 : 5)}
                stroke={place(log) < SLIT_MIDDLE ? "#000" : "#fff"}
              />
            );
          })}
        </svg>
        {Object.entries(NAMED).map(([log, name]) => (
          <span
            key={log}
            className={cn(
              "absolute bottom-[3px] px-[5px] text-[12px] leading-none",
              Number(log) < RED_EDGE ? "text-white" : "text-black",
              // This one would run into the colored slit on its right.
              log === "-6" && "-translate-x-full max-md:hidden",
            )}
            style={{ left: percent(place(Number(log))) }}
          >
            {name}
          </span>
        ))}
        <div ref={needle} className="needle" />
      </div>

      <div className="relative h-(--names)">
        <div
          aria-hidden="true"
          className="absolute top-0 h-[3px] bg-ink transition-[left,width] duration-200"
          style={{ left: percent(place(band.from)), width: percent(place(band.to) - place(band.from)) }}
        />
        {BANDS.map(({ id, name, from, to, home }) => {
          const middle = (place(from) + place(to)) / 2;
          return (
            <button
              key={id}
              type="button"
              data-band={id}
              aria-current={band.id === id || undefined}
              onClick={() => tuner.glideTo(Math.log10(home))}
              className={cn(
                "absolute top-[3px] bottom-0 left-(--at) flex min-w-8 -translate-x-1/2 cursor-pointer items-center justify-center px-1 text-[14px] leading-none whitespace-nowrap underline-offset-4 hover:underline max-md:left-(--at-on-phones) max-md:min-w-7 max-md:px-0 max-md:text-[12.5px] max-md:font-stretch-[62%]",
                band.id === id && "font-bold",
              )}
              style={
                {
                  "--at": percent(NAME_AT[id] ?? middle),
                  "--at-on-phones": percent(NAME_AT_ON_PHONES[id] ?? middle),
                } as CSSProperties
              }
            >
              {id === "ultraviolet" ? (
                <>
                  <span className="max-lg:hidden">{name}</span>
                  <abbr title={name} className="no-underline lg:hidden">
                    UV
                  </abbr>
                </>
              ) : (
                name
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Opens above the slit when the dial reaches visible light, and spreads that 1.5% out wide enough to explore. */
function Magnifier({ width }: { width: number }) {
  const root = useRef<HTMLDivElement>(null);
  const lens = useRef<HTMLDivElement>(null);
  const needle = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const scrub = useScrub((t) => tuner.follow(mix(RED_EDGE, VIOLET_EDGE, t)));
  const within = (log: number) => (RED_EDGE - log) / (RED_EDGE - VIOLET_EDGE);

  useEffect(
    () =>
      tuner.onTune((log) => {
        setOpen(log < RED_EDGE + 0.16 && log > VIOLET_EDGE - 0.16);
        const nm = 10 ** (log + 9);
        const at = clamp(within(log));
        needle.current!.style.left = percent(at);
        // Hide a number while the needle is on top of it.
        const room = 20 / lens.current!.clientWidth;
        for (const label of lens.current!.querySelectorAll<HTMLElement>("[data-at]")) {
          label.style.opacity = Math.abs(Number(label.dataset.at) - at) < room ? "0" : "1";
        }
        lens.current!.setAttribute("aria-valuenow", clamp(nm, 380, 750).toFixed(0));
        lens.current!.setAttribute("aria-valuetext", `${nm.toFixed(0)} nanometers`);
      }),
    [],
  );

  const background = useMemo(() => toneGradient(RED_EDGE, VIOLET_EDGE, 40), []);
  const span = Math.min(620, width - 32);
  const left = clamp(width * SLIT_MIDDLE - span / 2, 16, width - 16 - span);

  return (
    <div ref={root} className="magnifier absolute inset-x-0 top-0 h-(--lens)" data-open={open || undefined}>
      <svg
        className="absolute inset-x-0 bottom-0 h-[22px] w-full"
        viewBox={`0 0 ${width} 22`}
        aria-hidden="true"
      >
        <path
          d={`M${left} 0L${width * SLIT.from} 22H${width * SLIT.to}L${left + span} 0Z`}
          fill="var(--ink)"
          fillOpacity="0.16"
        />
        <path
          d={`M${left} 0L${width * SLIT.from} 22M${width * SLIT.to} 22L${left + span} 0`}
          stroke="var(--ink)"
          fill="none"
        />
      </svg>
      <div
        ref={lens}
        role="slider"
        tabIndex={open ? 0 : -1}
        aria-label="Color of visible light"
        aria-valuemin={380}
        aria-valuemax={750}
        className="lens absolute top-[6px] bottom-[22px] max-md:top-0 cursor-ew-resize touch-none"
        style={{
          left,
          width: span,
          background,
          transformOrigin: `${width * SLIT_MIDDLE - left}px 100%`,
        }}
        onKeyDown={stepWithKey}
        {...scrub}
      >
        {NANOMETERS.map((nm) => (
          <span
            key={nm}
            data-at={within(Math.log10(nm * 1e-9))}
            className={cn(
              "pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 text-[13px] leading-none",
              toneAt(Math.log10(nm * 1e-9)).darkPage ? "text-white" : "text-black",
            )}
            style={{ left: percent(within(Math.log10(nm * 1e-9))) }}
          >
            {nm}
          </span>
        ))}
        <div ref={needle} className="needle inset-y-[-4px]!" />
      </div>
    </div>
  );
}
