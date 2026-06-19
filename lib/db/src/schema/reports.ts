import { pgTable, text, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const reportTypeEnum = pgEnum("report_type", ["MATURITY", "RECOMMENDATIONS"]);
export const reportStatusEnum = pgEnum("report_status", ["PENDING", "GENERATING", "READY", "FAILED"]);

export const reportsTable = pgTable("reports", {
  id: text("id").primaryKey(),
  sessionId: text("session_id").notNull(),
  type: reportTypeEnum("type").notNull(),
  pdfUrl: text("pdf_url"),
  status: reportStatusEnum("status").notNull().default("PENDING"),
  generatedAt: timestamp("generated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertReportSchema = createInsertSchema(reportsTable).omit({ generatedAt: true });
export type InsertReport = z.infer<typeof insertReportSchema>;
export type Report = typeof reportsTable.$inferSelect;
