/**
 * Counts one browser through the `register_visit` database function and returns the total.
 * It needs only the public key, so it works on hosts that never receive the private one.
 */
export async function countVisit(session: string): Promise<number> {
  let url = process.env["SUPABASE_URL"];
  let key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) {
    // Other hosts (Netlify) have no runtime values; these are written in at build time.
    url = import.meta.env["VITE_SUPABASE_URL"] as string | undefined;
    key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined;
  }
  if (!url || !key) throw new Error("Visit counter: backend address is not configured");

  const res = await fetch(`${url.replace(/\/+$/, "")}/rest/v1/rpc/register_visit`, {
    method: "POST",
    headers: { apikey: key, "content-type": "application/json" },
    body: JSON.stringify({ p_session: session }),
  });
  if (!res.ok) throw new Error(`Visit counter: ${res.status} ${await res.text()}`);
  const visits: unknown = await res.json();
  if (typeof visits !== "number") throw new Error("Visit counter: unexpected reply");
  return visits;
}
