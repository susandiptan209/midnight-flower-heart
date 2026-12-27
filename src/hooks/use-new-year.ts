import { useEffect, useRef, useState } from "react";
import { countdownParts, isNewYear, shouldCelebrate } from "@/lib/newyear";
import { hasCelebrated, markCelebrated } from "@/lib/visitor";

type NewYearState = { arrived: boolean; parts: readonly string[]; celebrating: boolean };

/** Ticks on each whole second; `offset` corrects a device clock that is wrong. */
export function useNewYear(offset: number): NewYearState | null {
  const [state, setState] = useState<NewYearState | null>(null);
  const previous = useRef<number | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      clearTimeout(timer);
      const now = Date.now() + offset;
      const celebrate = shouldCelebrate(previous.current ?? now, now, hasCelebrated());
      previous.current = now;
      if (celebrate) markCelebrated();
      const arrived = isNewYear(now);
      setState((s) => ({
        arrived,
        parts: countdownParts(now),
        celebrating: celebrate || (s?.celebrating ?? false),
      }));
      if (!arrived) timer = setTimeout(tick, 1000 - (now % 1000) + 4);
    };
    tick();
    const wake = () => {
      if (!document.hidden) tick();
    };
    document.addEventListener("visibilitychange", wake);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [offset]);

  return state;
}
