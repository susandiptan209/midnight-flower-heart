import { cn } from "@/lib/utils";

/** The quiet before the tap: a greeting, an invitation, three glimmers. */
export function Opening({ leaving, onTap }: { leaving: boolean; onTap: () => void }) {
  return (
    <div
      className={cn(
        "fixed inset-0 z-40 grid place-content-center justify-items-center gap-2 bg-background text-center font-hello transition-opacity duration-1000",
        leaving && "pointer-events-none opacity-0",
      )}
    >
      <span
        aria-hidden
        className="glimmer absolute top-[27%] left-[22%] size-1 rounded-full bg-gold text-gold"
      />
      <span
        aria-hidden
        className="glimmer absolute top-[36%] right-[19%] size-[5px] rounded-full bg-blossom text-blossom [animation-delay:-1.8s]"
      />
      <span
        aria-hidden
        className="glimmer absolute bottom-[26%] left-[35%] size-[3px] rounded-full bg-foreground text-foreground [animation-delay:-3.3s]"
      />
      <h1 className={cn("text-6xl font-bold text-foreground", leaving && "tape-slip")}>Hey!</h1>
      <button
        type="button"
        onClick={onTap}
        disabled={leaving}
        className="cursor-pointer rounded-full px-6 py-3 text-2xl text-foreground/85 transition-[color,scale] duration-300 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:scale-95"
      >
        Tap here 🐨🎀
      </button>
    </div>
  );
}
