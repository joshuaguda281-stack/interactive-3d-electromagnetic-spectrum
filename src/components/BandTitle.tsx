import { useEffect, useRef } from "react";
import { bandAt } from "../lib/bands";
import { LONGEST, SPAN } from "../lib/physics";
import { mix } from "../lib/tone";
import { tuner } from "../lib/tuner";

// From the font's metrics, in ems.
const CAP_HEIGHT = 0.7;
const SPACE_ABOVE_CAPS = 0.15;

/**
 * The name of the band, set as large as it will go. Its letters are squeezed
 * along with the wave: 200% wide at 100 km, 50% wide at 1 fm.
 */
export function BandTitle({ top }: { top: number }) {
  const ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const title = ref.current!;
    const stage = title.parentElement!;
    let width = 0;
    let height = 0;

    const draw = (log: number) => {
      const band = bandAt(log);
      const t = (log - band.from) / (band.to - band.from);
      const ink = mix(band.ink[0], band.ink[1], t);
      const bearing = mix(band.bearing[0], band.bearing[1], t);
      const size = Math.min(width / ink, (height * 0.35) / CAP_HEIGHT);
      if (title.textContent !== band.name) title.textContent = band.name;
      title.style.fontSize = `${size.toFixed(1)}px`;
      title.style.fontStretch = `${(200 * 0.25 ** ((LONGEST - log) / SPAN)).toFixed(1)}%`;
      title.style.transform = `translate(${(-bearing * size).toFixed(1)}px, ${(-SPACE_ABOVE_CAPS * size).toFixed(1)}px)`;
    };

    const observer = new ResizeObserver(() => {
      width = stage.clientWidth - title.offsetLeft * 2;
      height = stage.clientHeight;
      draw(tuner.log);
    });
    observer.observe(stage);
    const stop = tuner.onTune((log) => width && draw(log));
    return () => {
      observer.disconnect();
      stop();
    };
  }, []);

  return (
    <h2
      ref={ref}
      style={{ top }}
      className="absolute left-(--margin) origin-top-left leading-none font-semibold whitespace-nowrap select-none"
    />
  );
}
