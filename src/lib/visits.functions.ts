import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { countVisit } from "./visits.server";

/** Counts this visitor once and returns the shared total, with the server's clock. */
export const registerVisit = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ session: z.uuid() }).parse(d))
  .handler(async ({ data }) => {
    let visits: number | null = null;
    try {
      visits = await countVisit(data.session);
    } catch (error) {
      console.error(error);
    }
    return { visits, now: Date.now() };
  });
