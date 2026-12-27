import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** Counts this visitor once and returns the shared total, with the server's clock. */
export const registerVisit = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ session: z.uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: visits, error } = await supabaseAdmin.rpc("register_visit", {
      p_session: data.session,
    });
    if (error) {
      console.error("register_visit failed", error);
      return { visits: null, now: Date.now() };
    }
    return { visits: Number(visits), now: Date.now() };
  });
