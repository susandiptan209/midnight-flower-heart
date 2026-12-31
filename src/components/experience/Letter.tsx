import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { HeartBloom } from "./HeartBloom";

type FadeInProps = { children: ReactNode; className?: string; slip?: boolean };

/** Fades its words in once; with `slip`, they also slip once like old tape. */
function FadeIn({ children, className, slip = false }: FadeInProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setSeen(true);
          watch.disconnect();
        }
      },
      { rootMargin: "0px 0px -14% 0px" },
    );
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, []);
  return (
    <div
      ref={ref}
      className={cn(
        "transition-[opacity,translate] duration-[1800ms] ease-out motion-reduce:transition-opacity",
        seen ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0 motion-reduce:translate-y-0",
        className,
        seen && slip && "tape-slip [animation-delay:2.1s]",
      )}
    >
      {children}
    </div>
  );
}

export function Letter() {
  const [tapped, setTapped] = useState(false);
  return (
    <article
      id="letter"
      className="relative z-10 mx-auto max-w-[37rem] px-7 pt-16 pb-44 text-foreground sm:px-6 sm:pt-20"
    >
      <FadeIn slip>
        <h2 className="text-center text-[clamp(1.2rem,5.4vw,1.75rem)] leading-relaxed font-normal tracking-[0.09em] text-balance">
          HAPPIESTTT NEW YEAR ❤️✨️
        </h2>
      </FadeIn>
      <FadeIn className="mt-14 sm:mt-16">
        <p className="text-[1.1875rem] leading-[1.85] font-light text-pretty sm:text-xl sm:leading-[1.85]">
          May the coming year be gentle with you, may it bring you reasons to smile even on the days
          that feel a little heavier, and may life surprise you with beautiful things you never knew
          to ask for. May you find happiness in the smallest moments, courage in the uncertain ones,
          and fulfilment in everything your heart quietly hopes for. Wherever the coming days take
          you, may you always have something to look forward to, somewhere to belong, and countless
          reasons to believe that the best is yet to come. And not just this year, but in the years
          that follow, may life continue to be kind to you, in ways both big and small.
        </p>
      </FadeIn>
      <FadeIn className="mt-10">
        <p className="text-[1.1875rem] leading-[1.85] font-light text-pretty italic sm:text-xl sm:leading-[1.85]">
          Lots of love and lots of best wishes for the year ahead, and for all the beautiful years
          yet to come. <HeartBloom onTap={() => setTapped(true)} />
        </p>
        <p
          className={cn(
            "mt-6 -rotate-2 text-center font-hello text-lg text-foreground/70 transition-opacity duration-1000",
            tapped && "opacity-0",
          )}
        >
          tap the heart
        </p>
      </FadeIn>
    </article>
  );
}
