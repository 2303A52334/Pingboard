import { pgTable, uuid, varchar, timestamp, integer, text, pgEnum } from "drizzle-orm/pg-core";

export const statusEnum = pgEnum("status", ["up", "down"]);
export const failureTypeEnum = pgEnum("failure_type", [
  "dns_error",
  "ssl_error",
  "timeout",
  "connection_refused",
  "http_5xx",
  "rate_limited",
  "none",
]);

export const endpoints = pgTable("endpoints", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 100 }).notNull(),
  url: varchar("url", { length: 500 }).notNull(),
  interval_minutes: integer("interval_minutes").notNull().default(1),
  created_at: timestamp("created_at").defaultNow().notNull(),
  updated_at: timestamp("updated_at").defaultNow().notNull(),
});

export const healthChecks = pgTable("health_checks", {
  id: uuid("id").primaryKey().defaultRandom(),
  endpoint_id: uuid("endpoint_id")
    .references(() => endpoints.id, { onDelete: "cascade" })
    .notNull(),
  status: statusEnum("status").notNull(),
  failure_category: failureTypeEnum("failure_category"),
  status_code: integer("status_code"),
  response_time_ms: integer("response_time_ms").notNull(),
  diagnosis: text("diagnosis"),
  checked_at: timestamp("checked_at").defaultNow().notNull(),
});
