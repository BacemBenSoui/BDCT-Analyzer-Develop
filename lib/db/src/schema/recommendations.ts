import { pgTable, text, timestamp, integer, pgEnum, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const priorityEnum = pgEnum("priority", ["HIGH", "MEDIUM", "LOW"]);
export const recStatusEnum = pgEnum("rec_status", ["GENERATING", "READY", "FAILED"]);

export const recommendationsTable = pgTable("recommendations", {
  id: text("id").primaryKey(),
  sessionId: text("session_id").notNull(),
  indicatorId: text("indicator_id").notNull(),
  indicatorName: text("indicator_name").notNull(),
  maturityLevel: integer("maturity_level").notNull(),
  priority: priorityEnum("priority").notNull().default("MEDIUM"),
  diagnosis: text("diagnosis").notNull().default(""),
  quickWins: jsonb("quick_wins").notNull().default([]),
  mediumTerm: jsonb("medium_term").notNull().default([]),
  longTerm: jsonb("long_term").notNull().default([]),
  kpis: jsonb("kpis").notNull().default([]),
  references: jsonb("references").notNull().default([]),
  targetLevel: text("target_level").notNull().default(""),
  status: recStatusEnum("status").notNull().default("GENERATING"),
  generatedAt: timestamp("generated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertRecommendationSchema = createInsertSchema(recommendationsTable).omit({ generatedAt: true });
export type InsertRecommendation = z.infer<typeof insertRecommendationSchema>;
export type Recommendation = typeof recommendationsTable.$inferSelect;
