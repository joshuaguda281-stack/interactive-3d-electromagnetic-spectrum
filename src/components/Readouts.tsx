import { useEffect, useRef, useState } from "react";
import { cyclesPerSecond } from "../scene/stage";
import { parse, read, slowdown, type Quantity } from "../lib/physics";
import { tuner } from "../lib/tuner";
import { cn } from "../utils/cn";

const FIELDS: readonly { kind: Quantity; label: string }[] = [
  { kind: "wavelength", label: "Wavelength" },
  { kind: "frequency", label: "Frequency" },
  { kind: "energy", label: "Photon energy" },
];

/** The three ways of naming one point on the spectrum. Each can be typed into. */
export function Readouts() {
  const inputs = useRef<Partial<Record<Quantity, HTMLInputElement>>>({});
  const [editing, setEditing] = useState(false);
  const [problem, setProblem] = useState("");
  const slowed = useRef<HTMLSpanElement>(null);

  useEffect(
    () =>
      tuner.onTune((log) => {
        for (const { kind } of FIELDS) {
          const input = inputs.current[kind];
          if (input && input !== document.activeElement) input.value = read(kind, log);
        }
        if (slowed.current) slowed.current.textContent = slowdown(log, cyclesPerSecond(log));
      }),
    [],
  );

  const commit = (kind: Quantity, input: HTMLInputElement) => {
    const result = parse(input.value, read(kind, tuner.log));
    if (!result.ok) {
      setProblem(result.reason);
      return;
    }
    input.blur();
    tuner.glideTo(result.log);
  };

  return (
    <div className="@container relative">
      {/* Sized by the column, so the longest reading ("99.9 MHz") always fits. */}
      <div className="grid grid-cols-[1.72fr_1fr_1fr] items-end gap-x-4 lg:gap-x-5">
        {FIELDS.map(({ kind, label }, i) => (
          <label key={kind} className="block min-w-0 cursor-text">
            <span className="block text-[13px] leading-tight whitespace-nowrap font-stretch-[74%]">
              {label}
            </span>
            <input
              ref={(element) => {
                if (element) inputs.current[kind] = element;
              }}
              type="text"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              enterKeyHint="go"
              aria-describedby="readout-note"
              className={cn(
                "w-full min-w-0 rounded-none border-b border-ink/35 bg-transparent font-medium text-ink outline-none hover:border-ink focus:border-ink focus:shadow-[0_1px_0_var(--ink)]",
                i === 0
                  ? "h-[1.3em] text-[min(10.8cqw,56px)] font-stretch-[68%] short:text-[30px]"
                  : "h-[1.6em] text-[min(5.3cqw,27px)] font-stretch-[72%] short:text-[19px]",
              )}
              onFocus={(event) => {
                setEditing(true);
                event.target.select();
              }}
              onBlur={(event) => {
                setEditing(false);
                setProblem("");
                event.target.value = read(kind, tuner.log);
              }}
              onChange={() => setProblem("")}
              onKeyDown={(event) => {
                if (event.key === "Enter") commit(kind, event.currentTarget);
                if (event.key === "Escape") event.currentTarget.blur();
                event.stopPropagation();
              }}
            />
          </label>
        ))}
      </div>
      <p
        id="readout-note"
        aria-live="polite"
        className={cn(
          "mt-2 text-[14px] leading-snug",
          // On phones there is only room for this while someone is typing, on top of what's below.
          problem || editing
            ? "max-md:absolute max-md:inset-x-0 max-md:top-full max-md:z-10 max-md:mt-0 max-md:min-h-28 max-md:bg-page max-md:pt-2.5 short:absolute short:left-full short:top-0 short:mt-0 short:w-[80%] short:pl-6"
            : "max-md:hidden short:hidden",
        )}
      >
        <span hidden={!problem}>{problem}</span>
        <span hidden={Boolean(problem) || !editing}>
          Type any wavelength, frequency or energy, then press Enter.
        </span>
        <span hidden={Boolean(problem) || editing} aria-live="off">
          The wave is slowed down about <span ref={slowed} /> times.
        </span>
      </p>
    </div>
  );
}
