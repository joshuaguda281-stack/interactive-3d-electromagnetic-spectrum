import { useEffect, useState } from "react";
import type { Band } from "../lib/bands";
import { shortLength } from "../lib/physics";
import { tuner, useBand } from "../lib/tuner";
import { cn } from "../utils/cn";

/** Waits for the dial to linger in a band, so the text doesn't flicker while sweeping past. */
function useLingeringBand(): Band {
  const band = useBand();
  const [shown, setShown] = useState(band);
  useEffect(() => {
    const timer = setTimeout(() => setShown(band), 110);
    return () => clearTimeout(timer);
  }, [band]);
  return shown;
}

export function BandNotes() {
  const band = useLingeringBand();
  const [current, setCurrent] = useState(-1);

  useEffect(
    () =>
      tuner.onTune((log) =>
        setCurrent(band.stations.findIndex(({ meters }) => Math.abs(Math.log10(meters) - log) < 0.004)),
      ),
    [band],
  );

  return (
    <>
      <p
        key={band.id}
        className="notes max-w-[46ch] text-pretty max-md:min-h-[5lh] max-md:text-[15px] max-md:leading-[1.4] short:hidden"
      >
        {band.text}
      </p>
      <nav
        key={`${band.id}-stations`}
        aria-label={`Examples of ${band.name} wavelengths`}
        className="notes min-w-0 max-md:-mx-(--margin) md:max-[60rem]:col-start-2 md:max-[60rem]:row-span-2 md:max-[60rem]:row-start-1 short:hidden"
      >
        <h3 className="mb-1 text-[13px] leading-tight max-md:sr-only">Tune to</h3>
        <ul
          data-scrolls
          className="max-md:flex max-md:gap-x-5 max-md:overflow-x-auto max-md:px-(--margin) max-md:[scrollbar-width:none]"
        >
          {band.stations.map(({ name, meters }, i) => (
            <li key={name} className="shrink-0">
              <button
                type="button"
                aria-current={i === current || undefined}
                onClick={() => tuner.glideTo(Math.log10(meters))}
                className={cn(
                  "flex w-full cursor-pointer items-baseline justify-between gap-x-4 py-[3px] text-left text-[15px] leading-[1.35] underline-offset-4 hover:underline max-md:min-h-11 max-md:flex-col max-md:justify-center max-md:gap-0 max-md:whitespace-nowrap",
                  i === current && "font-bold",
                )}
              >
                <span>{name}</span>
                <span className="whitespace-nowrap max-md:text-[13px]">{shortLength(meters)}</span>
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
