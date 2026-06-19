import { Router } from "express";
import { z } from "zod";
import { eq, desc, count, and, like, sql, inArray, type SQL } from "drizzle-orm";
import { db, structuresTable, usersTable, sessionsTable } from "@workspace/db";
import { authenticate, requireRole, type AuthenticatedRequest } from "../middlewares/authenticate.js";
import { hashPassword } from "../lib/auth.js";
import { v4 as uuidv4 } from "uuid";

const router = Router();
router.use(authenticate);
router.use(requireRole("SUPER_ADMIN"));

const structureInputSchema = z.object({
  name: z.string().min(1),
  type: z.enum(["COMMUNE", "PME", "TPE", "ONG", "ORG_PUB", "EDUC", "ENT_PUB"]),
  referentEmail: z.string().email(),
  assignedModels: z.array(z.enum(["M1", "M2", "M3"])),
  city: z.string().optional(),
  region: z.string().optional(),
  phone: z.string().optional(),
  size: z.string().optional(),
});

const structureUpdateSchema = z.object({
  name: z.string().min(1).optional(),
  status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
  assignedModels: z.array(z.enum(["M1", "M2", "M3"])).optional(),
  city: z.string().optional(),
  region: z.string().optional(),
  phone: z.string().optional(),
  size: z.string().optional(),
});

const inviteSchema = z.object({
  email: z.string().email(),
  role: z.enum(["ORG_ADMIN", "STRUCTURE_USER"]),
  password: z.string().min(6),
});

async function findStructure(id: string) {
  const rows = await db.select().from(structuresTable).where(eq(structuresTable.id, id)).limit(1);
  return rows[0] ?? null;
}

router.get("/structures", async (req: AuthenticatedRequest, res): Promise<void> => {
  const page = Math.max(1, Number(req.query.page ?? 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 20)));
  const offset = (page - 1) * limit;

  const conditions: SQL<unknown>[] = [];
  const qStatus = req.query.status;
  const qType = req.query.type;
  const qSearch = req.query.search;
  if (typeof qStatus === "string") conditions.push(eq(structuresTable.status, qStatus as "ACTIVE" | "SUSPENDED"));
  if (typeof qType === "string") conditions.push(eq(structuresTable.type, qType as "COMMUNE" | "PME" | "TPE" | "ONG" | "ORG_PUB" | "EDUC" | "ENT_PUB"));
  if (typeof qSearch === "string") conditions.push(like(structuresTable.name, `%${qSearch}%`));

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const [structures, totalResult] = await Promise.all([
    db.select().from(structuresTable).where(whereClause).orderBy(desc(structuresTable.createdAt)).limit(limit).offset(offset),
    db.select({ count: count() }).from(structuresTable).where(whereClause),
  ]);

  res.json({ structures, total: Number(totalResult[0]?.count ?? 0), page, limit });
});

router.post("/structures", async (req: AuthenticatedRequest, res): Promise<void> => {
  const parsed = structureInputSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Données invalides", details: parsed.error.flatten() }); return; }
  const { referentEmail, name, type, assignedModels, city, region, phone, size } = parsed.data;
  const id = uuidv4();
  const [structure] = await db.insert(structuresTable).values({ id, name, type, assignedModels, city, region, phone, size }).returning();

  const userId = uuidv4();
  const tempPassword = `BDCT${Math.random().toString(36).slice(2, 8).toUpperCase()}!`;
  const passwordHash = await hashPassword(tempPassword);
  await db.insert(usersTable).values({
    id: userId, email: referentEmail.toLowerCase(), passwordHash,
    role: "STRUCTURE_USER", structureId: id, mustChangePassword: "true",
  }).onConflictDoNothing();

  req.log.info({ structureId: id, name }, "Structure created");
  res.status(201).json(structure);
});

router.get("/structures/:id", async (req: AuthenticatedRequest, res): Promise<void> => {
  const id = req.params.id as string;
  const structure = await findStructure(id);
  if (!structure) { res.status(404).json({ error: "Structure introuvable" }); return; }
  const [users, sessions] = await Promise.all([
    db.select({ id: usersTable.id, email: usersTable.email, role: usersTable.role, structureId: usersTable.structureId, createdAt: usersTable.createdAt })
      .from(usersTable).where(eq(usersTable.structureId, id)),
    db.select().from(sessionsTable).where(eq(sessionsTable.structureId, id)).orderBy(desc(sessionsTable.startedAt)).limit(20),
  ]);
  res.json({ ...structure, users, sessions });
});

router.patch("/structures/:id", async (req: AuthenticatedRequest, res): Promise<void> => {
  const id = req.params.id as string;
  const parsed = structureUpdateSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Données invalides" }); return; }
  const [structure] = await db.update(structuresTable).set(parsed.data).where(eq(structuresTable.id, id)).returning();
  if (!structure) { res.status(404).json({ error: "Structure introuvable" }); return; }
  res.json(structure);
});

router.delete("/structures/:id", async (req: AuthenticatedRequest, res): Promise<void> => {
  const id = req.params.id as string;
  await db.delete(structuresTable).where(eq(structuresTable.id, id));
  res.json({ success: true });
});

router.post("/structures/:id/invite", async (req: AuthenticatedRequest, res): Promise<void> => {
  const id = req.params.id as string;
  const parsed = inviteSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Données invalides" }); return; }
  const structure = await findStructure(id);
  if (!structure) { res.status(404).json({ error: "Structure introuvable" }); return; }
  const userId = uuidv4();
  const passwordHash = await hashPassword(parsed.data.password);
  const [user] = await db.insert(usersTable).values({
    id: userId, email: parsed.data.email.toLowerCase(), passwordHash,
    role: parsed.data.role as "ORG_ADMIN" | "STRUCTURE_USER", structureId: id, mustChangePassword: "false",
  }).returning();
  res.status(201).json({ id: user.id, email: user.email, role: user.role, structureId: user.structureId, createdAt: user.createdAt });
});

router.get("/structures/:id/users", async (req: AuthenticatedRequest, res): Promise<void> => {
  const id = req.params.id as string;
  const users = await db.select({ id: usersTable.id, email: usersTable.email, role: usersTable.role, structureId: usersTable.structureId, createdAt: usersTable.createdAt })
    .from(usersTable).where(eq(usersTable.structureId, id));
  res.json(users);
});

router.post("/structures/:id/reset-password", async (req: AuthenticatedRequest, res): Promise<void> => {
  const parsed = z.object({ userId: z.string(), newPassword: z.string().min(6) }).safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Données invalides" }); return; }
  const passwordHash = await hashPassword(parsed.data.newPassword);
  await db.update(usersTable).set({ passwordHash, mustChangePassword: "true" }).where(eq(usersTable.id, parsed.data.userId));
  res.json({ success: true });
});

router.get("/sessions", async (req: AuthenticatedRequest, res): Promise<void> => {
  const page = Math.max(1, Number(req.query.page ?? 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 20)));
  const offset = (page - 1) * limit;
  const conditions: SQL<unknown>[] = [];
  const qStatus = req.query.status;
  const qModelType = req.query.modelType;
  const qStructureId = req.query.structureId;
  if (typeof qStatus === "string") conditions.push(eq(sessionsTable.status, qStatus as "DRAFT" | "IN_PROGRESS" | "SUBMITTED"));
  if (typeof qModelType === "string") conditions.push(eq(sessionsTable.modelType, qModelType as "M1" | "M2" | "M3"));
  if (typeof qStructureId === "string") conditions.push(eq(sessionsTable.structureId, qStructureId));
  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const [sessions, totalResult] = await Promise.all([
    db.select().from(sessionsTable).where(whereClause).orderBy(desc(sessionsTable.startedAt)).limit(limit).offset(offset),
    db.select({ count: count() }).from(sessionsTable).where(whereClause),
  ]);
  const structureIds = [...new Set(sessions.map(s => s.structureId))];
  const structures = structureIds.length > 0
    ? await db.select().from(structuresTable).where(inArray(structuresTable.id, structureIds))
    : [];
  const structureMap = new Map(structures.map(s => [s.id, s]));
  const enriched = sessions.map(s => ({ ...s, structure: structureMap.get(s.structureId) ?? null }));
  res.json({ sessions: enriched, total: Number(totalResult[0]?.count ?? 0), page, limit });
});

router.get("/analytics", async (_req: AuthenticatedRequest, res): Promise<void> => {
  const [
    totalStructures, activeStructures,
    totalSessions, sessionsInProgress, sessionsSubmitted,
  ] = await Promise.all([
    db.select({ count: count() }).from(structuresTable),
    db.select({ count: count() }).from(structuresTable).where(eq(structuresTable.status, "ACTIVE")),
    db.select({ count: count() }).from(sessionsTable),
    db.select({ count: count() }).from(sessionsTable).where(eq(sessionsTable.status, "IN_PROGRESS")),
    db.select({ count: count() }).from(sessionsTable).where(eq(sessionsTable.status, "SUBMITTED")),
  ]);

  const now = new Date();
  const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const [thisMonthResult, avgMaturityResult] = await Promise.all([
    db.select({ count: count() }).from(sessionsTable).where(sql`${sessionsTable.startedAt} >= ${firstOfMonth}`),
    db.select({ avg: sql<number>`AVG(${sessionsTable.maturityLevel})` }).from(sessionsTable).where(eq(sessionsTable.status, "SUBMITTED")),
  ]);

  const [structuresByType, sessionsByModel, maturityDistribution, sessionsByMonth] = await Promise.all([
    db.select({ key: structuresTable.type, count: count() }).from(structuresTable).groupBy(structuresTable.type),
    db.select({ key: sessionsTable.modelType, count: count() }).from(sessionsTable).groupBy(sessionsTable.modelType),
    db.select({ key: sql<string>`${sessionsTable.maturityLevel}::text`, count: count() }).from(sessionsTable).where(eq(sessionsTable.status, "SUBMITTED")).groupBy(sessionsTable.maturityLevel),
    db.select({ key: sql<string>`TO_CHAR(${sessionsTable.startedAt}, 'YYYY-MM')`, count: count() })
      .from(sessionsTable).where(sql`${sessionsTable.startedAt} >= NOW() - INTERVAL '6 months'`)
      .groupBy(sql`TO_CHAR(${sessionsTable.startedAt}, 'YYYY-MM')`)
      .orderBy(sql`TO_CHAR(${sessionsTable.startedAt}, 'YYYY-MM')`),
  ]);

  const recentSessions = await db.select({
    id: sessionsTable.id, status: sessionsTable.status, modelType: sessionsTable.modelType,
    startedAt: sessionsTable.startedAt, submittedAt: sessionsTable.submittedAt, structureId: sessionsTable.structureId,
  }).from(sessionsTable).orderBy(desc(sessionsTable.startedAt)).limit(10);

  const recentStructureIds = [...new Set(recentSessions.map(s => s.structureId))];
  const recentStructures = recentStructureIds.length > 0
    ? await db.select({ id: structuresTable.id, name: structuresTable.name }).from(structuresTable).where(inArray(structuresTable.id, recentStructureIds))
    : [];
  const recentMap = new Map(recentStructures.map(s => [s.id, s.name]));
  const recentActivity = recentSessions.map(s => ({
    id: s.id,
    type: s.status === "SUBMITTED" ? "session_submitted" : "session_started",
    description: `Test ${s.modelType} ${s.status === "SUBMITTED" ? "soumis" : "démarré"}`,
    structureName: recentMap.get(s.structureId) ?? "Structure inconnue",
    timestamp: (s.submittedAt ?? s.startedAt)?.toISOString() ?? new Date().toISOString(),
  }));

  res.json({
    totalStructures: Number(totalStructures[0]?.count ?? 0),
    activeStructures: Number(activeStructures[0]?.count ?? 0),
    totalSessions: Number(totalSessions[0]?.count ?? 0),
    sessionsInProgress: Number(sessionsInProgress[0]?.count ?? 0),
    sessionsSubmitted: Number(sessionsSubmitted[0]?.count ?? 0),
    sessionsThisMonth: Number(thisMonthResult[0]?.count ?? 0),
    avgMaturityLevel: avgMaturityResult[0]?.avg ? Number(avgMaturityResult[0].avg) : null,
    structuresByType: structuresByType.map(r => ({ key: r.key, count: Number(r.count) })),
    sessionsByModel: sessionsByModel.map(r => ({ key: r.key, count: Number(r.count) })),
    maturityDistribution: maturityDistribution.map(r => ({ key: r.key, count: Number(r.count) })),
    sessionsByMonth: sessionsByMonth.map(r => ({ key: r.key, count: Number(r.count) })),
    recentActivity,
  });
});

router.get("/export", async (_req: AuthenticatedRequest, res): Promise<void> => {
  res.json({ success: true, message: "Export CSV non disponible dans cette version demo" });
});

export default router;
