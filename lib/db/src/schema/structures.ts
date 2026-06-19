import { pgTable, text, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const structureTypeEnum = pgEnum("structure_type", [
  "COMMUNE",
  "PME",
  "TPE",
  "ONG",
  "ORG_PUB",
  "EDUC",
  "ENT_PUB",
]);

export const statusEnum = pgEnum("status", ["ACTIVE", "SUSPENDED"]);

export const structuresTable = pgTable("structures", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  type: structureTypeEnum("type").notNull(),
  status: statusEnum("status").notNull().default("ACTIVE"),
  assignedModels: text("assigned_models").array().notNull().default([]),
  city: text("city"),
  region: text("region"),
  phone: text("phone"),
  size: text("size"),
  referentEmail: text("referent_email"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertStructureSchema = createInsertSchema(structuresTable).omit({ createdAt: true, updatedAt: true });
export type InsertStructure = z.infer<typeof insertStructureSchema>;
export type Structure = typeof structuresTable.$inferSelect;
