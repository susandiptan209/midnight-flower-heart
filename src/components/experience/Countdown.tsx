import { useNewYear } from "@/hooks/use-new-year";
import { Fireworks } from "./Fireworks";

export function Countdown({ offset }: { offset: number }) {
  const state = useNewYear(offset);
  if (!state) return null;

  if (state.arrived) {
    return (
      <>
        {state.celebrating && <Fireworks />}
        <p
          key="arrived"
          role="status"
          className="flex animate-in items-center gap-1.5 text-[0.6875rem] tracking-[0.12em] whitespace-nowrap text-gold duration-[2500ms] fade-in sm:text-xs"
        >
          <svg
            viewBox="0 0 20 20"
            aria-hidden
            className="star-twinkle size-2.5 shrink-0 fill-current"
          >
            <path d="M10 0c.7 6 3.3 9 10 10-6.7 1-9.3 4-10 10-.7-6-3.3-9-10-10C6.7 9 9.3 6 10 0Z" />
          </svg>
          HAPPY NEW YEAR ❤️✨️
        </p>
      </>
    );
  }

  const [d, h, m, s] = state.parts;
  return (
    <p
      role="timer"
      aria-label={`${d} days, ${h} hours, ${m} minutes and ${s} seconds until 2027`}
      className="text-[0.8125rem] tracking-[0.1em] whitespace-nowrap text-foreground/85 tabular-nums sm:text-sm"
    >
      {state.parts.join(" : ")}
    </p>
  );
}
