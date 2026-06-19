import { pgTable, text, timestamp, integer, numeric, pgEnum, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const modelTypeEnum = pgEnum("model_type", ["M1", "M2", "M3"]);
export const sessionStatusEnum = pgEnum("session_status", ["DRAFT", "IN_PROGRESS", "SUBMITTED"]);

export const sessionsTable = pgTable("sessions", {
  id: text("id").primaryKey(),
  structureId: text("structure_id").notNull(),
  modelType: modelTypeEnum("model_type").notNull(),
  status: sessionStatusEnum("status").notNull().default("IN_PROGRESS"),
  responses: jsonb("responses").notNull().default({}),
  scores: jsonb("scores"),
  maturityLevel: integer("maturity_level"),
  globalScore: numeric("global_score", { precision: 5, scale: 2 }),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
  lastSavedAt: timestamp("last_saved_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertSessionSchema = createInsertSchema(sessionsTable).omit({ startedAt: true, lastSavedAt: true });
export type InsertSession = z.infer<typeof insertSessionSchema>;
export type Session = typeof sessionsTable.$inferSelect;
