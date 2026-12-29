import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/netlify-db";

const db = drizzle();

export async function countVisit(session: string) {
  const result = await db.execute<{ visits: string }>(
    sql`select public.register_visit(${session}::uuid) as visits`,
  );
  return Number(result.rows[0].visits);
}
