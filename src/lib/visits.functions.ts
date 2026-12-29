import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** Counts this visitor once and returns the shared total, with the server's clock. */
export const registerVisit = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ session: z.uuid() }).parse(d))
  .handler(async ({ data }) => {
    try {
      const { countVisit } = await import("../../db/visits.server");
      const visits = await countVisit(data.session);
      return { visits, now: Date.now() };
    } catch {
      console.error("register_visit failed");
      return { visits: null, now: Date.now() };
    }
  });
