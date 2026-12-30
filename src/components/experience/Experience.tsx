import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown, Music2, RotateCcw } from "lucide-react";
import { useSoundtrack } from "@/hooks/use-soundtrack";
import { formatVisits, mergeVisit, type Visit } from "@/lib/newyear";
import { visitorSession } from "@/lib/visitor";
import { registerVisit } from "@/lib/visits.functions";
import { cn } from "@/lib/utils";
import { Countdown } from "./Countdown";
import { GardenStage, type GardenHandle } from "./GardenStage";
import { Letter } from "./Letter";
import { Opening } from "./Opening";

type Phase = "opening" | "flowers" | "calm";

const quiet =
  "flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full px-1 text-xs tracking-wide text-foreground/75 outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring";

export function Experience() {
  const [phase, setPhase] = useState<Phase>("opening");
  const [openingGone, setOpeningGone] = useState(false);
  const garden = useRef<GardenHandle>(null);
  const music = useSoundtrack();
  const register = useServerFn(registerVisit);

  const visit = useQuery({
    queryKey: ["visit"],
    enabled: phase !== "opening",
    // Try again soon after a failure; otherwise keep the total live across devices.
    refetchInterval: (q) => (q.state.data?.visits == null ? 10_000 : 30_000),
    retry: 2,
    queryFn: async (): Promise<Visit> => {
      const sent = Date.now();
      const { visits, now } = await register({ data: { session: visitorSession() } });
      const drift = now - (sent + Date.now()) / 2;
      // Small differences are network noise; larger ones mean the device clock is off.
      return { visits, offset: Math.abs(drift) > 2000 ? Math.round(drift) : 0 };
    },
    structuralSharing: (old, fresh) => mergeVisit(old as Visit | undefined, fresh as Visit),
  });

  // The page stays still while the flowers perform.
  useEffect(() => {
    if (phase === "calm") return;
    const root = document.documentElement;
    history.scrollRestoration = "manual";
    if (phase === "opening") window.scrollTo(0, 0);
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = "";
    };
  }, [phase]);

  const open = () => {
    void music.start();
    setPhase("flowers");
    garden.current?.play();
    setTimeout(() => setOpeningGone(true), 1100);
  };

  const replay = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    setPhase("flowers");
    garden.current?.replay();
  };

  const onCalm = useCallback(() => setPhase("calm"), []);
  const calm = phase === "calm";
  const opened = phase !== "opening";

  return (
    <main className="relative">
      <audio ref={music.ref} src="/soundtrack.mp3" preload="metadata" />

      <section className="relative">
        <GardenStage ref={garden} onCalm={onCalm} />
        <div
          className={cn(
            "transition-opacity duration-[1600ms]",
            calm ? "opacity-100" : "invisible opacity-0",
          )}
        >
          <button
            type="button"
            onClick={replay}
            className={cn(quiet, "corner-left corner-top absolute z-20")}
          >
            <RotateCcw aria-hidden className="size-3" strokeWidth={1.5} />
            replay
          </button>
          <a
            href="#letter"
            aria-label="Read the letter"
            onClick={(e) => {
              e.preventDefault();
              document.getElementById("letter")?.scrollIntoView({ behavior: "smooth" });
            }}
            className="absolute bottom-10 left-1/2 z-20 grid size-11 -translate-x-1/2 place-items-center rounded-full text-foreground/70 outline-none focus-visible:ring-2 focus-visible:ring-ring motion-safe:animate-[glimmer_3.4s_ease-in-out_infinite]"
          >
            <ChevronDown aria-hidden className="size-5" strokeWidth={1.25} />
          </a>
        </div>
      </section>

      <div className={cn(!calm && "invisible")}>
        <Letter />
      </div>

      {opened && (
        <>
          <div
            aria-hidden
            className={cn(
              "pointer-events-none fixed inset-x-0 bottom-0 z-20 h-24 bg-linear-to-t from-background from-35% to-transparent transition-opacity duration-1000",
              calm ? "opacity-100" : "opacity-0",
            )}
          />
          <div className="corner-right corner-top fixed z-30 animate-in duration-1000 fade-in">
            <button
              type="button"
              onClick={music.toggle}
              aria-pressed={music.playing}
              className={quiet}
            >
              <Music2 aria-hidden className="size-3" strokeWidth={1.5} />
              {music.playing ? "music on" : "music off"}
            </button>
          </div>
          {(visit.isSuccess || visit.isError) && (
            <p className="corner-bottom corner-left fixed z-30 animate-in text-[0.6875rem] tracking-[0.1em] whitespace-nowrap text-foreground/70 tabular-nums duration-1000 fade-in">
              <span aria-hidden>👁 </span>
              {visit.data?.visits == null ? (
                "Visits unavailable"
              ) : (
                <span key={visit.data.visits} className="new-visit">
                  {formatVisits(visit.data.visits)}
                </span>
              )}
            </p>
          )}
          <div className="corner-bottom corner-right fixed z-30 animate-in duration-1000 fade-in">
            <Countdown offset={visit.data?.offset ?? 0} />
          </div>
        </>
      )}

      {!openingGone && <Opening leaving={opened} onTap={open} />}
    </main>
  );
}
