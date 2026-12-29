import { pgTable, uuid } from "drizzle-orm/pg-core";

export const visitSessions = pgTable("visit_sessions", {
  session: uuid("session").primaryKey(),
});
