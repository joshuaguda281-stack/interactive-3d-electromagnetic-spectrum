import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { BandNotes } from "./components/BandNotes";
import { BandTitle } from "./components/BandTitle";
import { Dial, stepWithKey } from "./components/Dial";
import { Readouts } from "./components/Readouts";
import { Scene, type SceneOptions } from "./components/Scene";
import { css, toneAt } from "./lib/tone";
import { prefersLessMotion, tuner } from "./lib/tuner";
import { cn } from "./utils/cn";

/** Paints the whole page in the color of the current wavelength, or grey if it has none. */
function usePageTone() {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const browserBar = document.querySelector('meta[name="theme-color"]');
    return tuner.onTune((log) => {
      const tone = toneAt(log);
      root.style.setProperty("--page", css(tone.page));
      root.toggleAttribute("data-dark", tone.darkPage);
      browserBar?.setAttribute("content", css(tone.page));
    });
  }, []);
}

function Toggle({
  on,
  onClick,
  mark,
  children,
}: {
  on: boolean;
  onClick: () => void;
  mark?: "black" | "white";
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className="pointer-events-auto flex min-h-9 cursor-pointer items-center gap-2 text-[15px] leading-none underline-offset-4 hover:underline max-md:min-h-11 max-md:gap-1.5 max-md:text-[13.5px]"
    >
      <span
        aria-hidden="true"
        className={cn(
          "size-[13px] rounded-full border-[1.5px] border-ink",
          on && mark === "black" && "bg-black",
          on && mark === "white" && "bg-white",
          on && !mark && "bg-ink",
        )}
      />
      {children}
    </button>
  );
}

export default function App() {
  usePageTone();
  const header = useRef<HTMLElement>(null);
  const [headerHeight, setHeaderHeight] = useState(60);
  const [options, setOptions] = useState<SceneOptions>(() => ({
    electric: true,
    magnetic: true,
    circular: false,
    playing: !prefersLessMotion(),
  }));
  const flip = (key: keyof SceneOptions) => () =>
    setOptions((current) => ({ ...current, [key]: !current[key] }));

  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setHeaderHeight(entry.target.clientHeight));
    observer.observe(header.current!);
    return () => observer.disconnect();
  }, []);

  // Arrow keys tune from anywhere except a text field. The sliders handle their own.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing = event.target instanceof HTMLInputElement;
      const shortcut = event.metaKey || event.altKey || event.ctrlKey;
      if (!typing && !shortcut && !event.defaultPrevented) stepWithKey(event);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <main className="grid h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)_auto_auto] overflow-hidden bg-page text-ink">
      <section className="relative min-h-0" style={{ "--header": `${headerHeight}px` } as CSSProperties}>
        <BandTitle top={headerHeight} />
        <Scene options={options} />
        <header
          ref={header}
          className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-center justify-between gap-x-8 px-(--margin) pt-3 pb-3 max-md:pb-1 short:pt-1 short:pb-0.5"
        >
          <h1 className="text-[17px] leading-tight font-bold max-md:text-[15px]">
            The electromagnetic spectrum
          </h1>
          <div className="flex flex-wrap items-center gap-x-6 max-md:w-full max-md:justify-between max-md:gap-x-3">
            <Toggle on={options.electric} onClick={flip("electric")} mark="black">
              <span>
                Electric<span className="max-md:hidden short:hidden"> field</span>
              </span>
            </Toggle>
            <Toggle on={options.magnetic} onClick={flip("magnetic")} mark="white">
              <span>
                Magnetic<span className="max-md:hidden short:hidden"> field</span>
              </span>
            </Toggle>
            <Toggle on={options.circular} onClick={flip("circular")}>
              <span>
                Circular<span className="max-md:hidden short:hidden"> polarization</span>
              </span>
            </Toggle>
            <button
              type="button"
              onClick={flip("playing")}
              className="pointer-events-auto min-h-9 w-[3.2em] cursor-pointer text-right text-[15px] leading-none underline-offset-4 hover:underline max-md:min-h-11 max-md:text-[13.5px]"
            >
              {options.playing ? "Pause" : "Play"}
            </button>
          </div>
        </header>
      </section>

      {/* A fixed height, so the scene above never resizes while the dial is moving. */}
      <section
        aria-label="About this wavelength"
        className="grid grid-cols-1 items-start gap-y-2.5 px-(--margin) md:h-[224px] md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] md:gap-x-[clamp(28px,4.5vw,76px)] md:pt-2 short:pt-0! min-[60rem]:h-[166px] min-[60rem]:grid-cols-[minmax(0,1.15fr)_minmax(0,1.2fr)_minmax(0,0.95fr)] short:h-auto"
      >
        <Readouts />
        <BandNotes />
      </section>

      <Dial />
    </main>
  );
}
