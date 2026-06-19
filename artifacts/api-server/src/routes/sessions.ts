import { Router } from "express";
import { z } from "zod";
import { eq, desc, and, count, inArray, type SQL } from "drizzle-orm";
import { db, sessionsTable, structuresTable, recommendationsTable, reportsTable } from "@workspace/db";
import { authenticate, type AuthenticatedRequest } from "../middlewares/authenticate.js";
import { v4 as uuidv4 } from "uuid";
import { calculateScore } from "../services/scoring.service.js";
import { generateIndicatorRecommendation } from "../services/ai.service.js";
import { readFileSync, existsSync } from "fs";
import path from "path";

const router = Router();
router.use(authenticate);

const workspaceRoot = (() => {
  const cwd = process.cwd();
  if (cwd.includes(path.join("artifacts", "api-server"))) {
    return path.resolve(cwd, "../..");
  }
  return cwd;
})();

function loadIndicators(modelType: string): any[] {
  try {
    const configPath = path.resolve(workspaceRoot, `artifacts/api-server/src/config/indicators-${modelType.toLowerCase()}.json`);
    if (existsSync(configPath)) {
      return JSON.parse(readFileSync(configPath, "utf-8"));
    }
  } catch { /* ignore */ }
  return [];
}

async function findSession(id: string) {
  const rows = await db.select().from(sessionsTable).where(eq(sessionsTable.id, id)).limit(1);
  return rows[0] ?? null;
}

async function findStructure(id: string) {
  const rows = await db.select().from(structuresTable).where(eq(structuresTable.id, id)).limit(1);
  return rows[0] ?? null;
}

// GET /api/sessions
router.get("/", async (req: AuthenticatedRequest, res): Promise<void> => {
  const user = req.user!;
  const page = Math.max(1, Number(req.query.page ?? 1));
  const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 20)));
  const offset = (page - 1) * limit;

  const conditions: SQL<unknown>[] = [];
  const qStructureId = req.query.structureId;
  const qStatus = req.query.status;
  const qModelType = req.query.modelType;
  if (user.role !== "SUPER_ADMIN") {
    if (!user.structureId) { res.json({ sessions: [], total: 0, page, limit }); return; }
    conditions.push(eq(sessionsTable.structureId, user.structureId));
  } else if (typeof qStructureId === "string") {
    conditions.push(eq(sessionsTable.structureId, qStructureId));
  }
  if (typeof qStatus === "string") conditions.push(eq(sessionsTable.status, qStatus as "DRAFT" | "IN_PROGRESS" | "SUBMITTED"));
  if (typeof qModelType === "string") conditions.push(eq(sessionsTable.modelType, qModelType as "M1" | "M2" | "M3"));

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
  const [sessions, totalResult] = await Promise.all([
    db.select().from(sessionsTable).where(whereClause).orderBy(desc(sessionsTable.startedAt)).limit(limit).offset(offset),
    db.select({ count: count() }).from(sessionsTable).where(whereClause),
  ]);

  const uniqueIds = [...new Set(sessions.map(s => s.structureId))];
  const structures = uniqueIds.length > 0
    ? await db.select().from(structuresTable).where(inArray(structuresTable.id, uniqueIds))
    : [];
  const structureMap = new Map(structures.map(s => [s.id, s]));
  const enriched = sessions.map(s => ({ ...s, structure: structureMap.get(s.structureId) ?? null }));

  res.json({ sessions: enriched, total: Number(totalResult[0]?.count ?? 0), page, limit });
});

// POST /api/sessions
router.post("/", async (req: AuthenticatedRequest, res): Promise<void> => {
  const user = req.user!;
  if (!user.structureId) { res.status(400).json({ error: "Aucune structure associée" }); return; }

  const parsed = z.object({ modelType: z.enum(["M1", "M2", "M3"]) }).safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Modèle invalide" }); return; }
  const { modelType } = parsed.data;

  const structure = await findStructure(user.structureId);
  if (!structure) { res.status(404).json({ error: "Structure introuvable" }); return; }
  if (!structure.assignedModels.includes(modelType)) {
    res.status(403).json({ error: `Le modèle ${modelType} n'est pas assigné à votre structure` }); return;
  }

  const existingRows = await db.select().from(sessionsTable).where(
    and(eq(sessionsTable.structureId, user.structureId), eq(sessionsTable.modelType, modelType), eq(sessionsTable.status, "IN_PROGRESS"))
  ).limit(1);
  if (existingRows[0]) {
    res.status(409).json({ error: `Un test ${modelType} est déjà en cours`, sessionId: existingRows[0].id }); return;
  }

  const id = uuidv4();
  const [session] = await db.insert(sessionsTable).values({ id, structureId: user.structureId, modelType, status: "IN_PROGRESS", responses: {} }).returning();
  res.status(201).json(session);
});

// GET /api/sessions/:id
router.get("/:id", async (req: AuthenticatedRequest, res): Promise<void> => {
  const id = req.params.id as string;
  const user = req.user!;
  const session = await findSession(id);
  if (!session) { res.status(404).json({ error: "Session introuvable" }); return; }
  if (user.role !== "SUPER_ADMIN" && session.structureId !== user.structureId) {
    res.status(403).json({ error: "Accès refusé" }); return;
  }
  const structure = await findStructure(session.structureId);
  res.json({ ...session, structure });
});

// PATCH /api/sessions/:id/responses
router.patch("/:id/responses", async (req: AuthenticatedRequest, res): Promise<void> => {
  const id = req.params.id as string;
  const user = req.user!;
  const session = await findSession(id);
  if (!session) { res.status(404).json({ error: "Session introuvable" }); return; }
  if (user.role !== "SUPER_ADMIN" && session.structureId !== user.structureId) {
    res.status(403).json({ error: "Accès refusé" }); return;
  }
  if (session.status === "SUBMITTED") {
    res.status(400).json({ error: "Session déjà soumise — modification impossible" }); return;
  }
  const { responses } = req.body as { responses: Record<string, unknown> };
  if (!responses || typeof responses !== "object") {
    res.status(400).json({ error: "Réponses invalides" }); return;
  }
  const merged = { ...(session.responses as object), ...responses };
  const [updated] = await db.update(sessionsTable).set({ responses: merged, status: "IN_PROGRESS" })
    .where(eq(sessionsTable.id, id)).returning();
  res.json(updated);
});

// POST /api/sessions/:id/submit
router.post("/:id/submit", async (req: AuthenticatedRequest, res): Promise<void> => {
  const id = req.params.id as string;
  const user = req.user!;
  const session = await findSession(id);
  if (!session) { res.status(404).json({ error: "Session introuvable" }); return; }
  if (user.role !== "SUPER_ADMIN" && session.structureId !== user.structureId) {
    res.status(403).json({ error: "Accès refusé" }); return;
  }
  if (session.status === "SUBMITTED") { res.status(400).json({ error: "Session déjà soumise" }); return; }

  const indicators = loadIndicators(session.modelType);
  const responses = session.responses as Record<string, unknown>;
  const result = calculateScore(session.modelType, indicators, responses);

  const [updated] = await db.update(sessionsTable).set({
    status: "SUBMITTED", submittedAt: new Date(),
    scores: result as any, maturityLevel: result.maturityLevel, globalScore: String(result.globalScore),
  }).where(eq(sessionsTable.id, id)).returning();

  const reportId = uuidv4();
  await db.insert(reportsTable).values({ id: reportId, sessionId: id, type: "MATURITY", status: "READY" });

  const structure = await findStructure(session.structureId);
  if (structure) generateRecommendationsAsync(id, session.modelType, indicators, result, structure).catch(req.log.error.bind(req.log));

  res.json({ ...updated, scores: result, maturityLevel: result.maturityLevel, globalScore: result.globalScore, axisScores: result.axisScores });
});

async function generateRecommendationsAsync(sessionId: string, modelType: string, indicators: any[], result: any, structure: any) {
  for (const ind of indicators) {
    const score = result.scores[ind.id];
    if (!score) continue;
    const recId = uuidv4();
    try {
      await db.insert(recommendationsTable).values({
        id: recId, sessionId, indicatorId: ind.id, indicatorName: ind.subdimension,
        maturityLevel: score.maturityLevel, status: "GENERATING", priority: "MEDIUM",
        diagnosis: "", quickWins: [], mediumTerm: [], longTerm: [], kpis: [], references: [], targetLevel: "",
      });
      const content = await generateIndicatorRecommendation(
        structure.name, structure.type, ind.id, ind.subdimension,
        score.maturityLevel, score.pdcaScore, score.kpiScore, score.finalScore, ind.references ?? []
      );
      await db.update(recommendationsTable).set({
        diagnosis: content.diagnosis, priority: content.priority, quickWins: content.quickWins,
        mediumTerm: content.mediumTerm, longTerm: content.longTerm, kpis: content.kpis,
        references: content.references, targetLevel: content.targetLevel, status: "READY",
      }).where(eq(recommendationsTable.id, recId));
    } catch {
      await db.update(recommendationsTable).set({ status: "FAILED" }).where(eq(recommendationsTable.id, recId));
    }
  }
}

// GET /api/sessions/:id/results
router.get("/:id/results", async (req: AuthenticatedRequest, res): Promise<void> => {
  const id = req.params.id as string;
  const user = req.user!;
  const session = await findSession(id);
  if (!session) { res.status(404).json({ error: "Session introuvable" }); return; }
  if (user.role !== "SUPER_ADMIN" && session.structureId !== user.structureId) {
    res.status(403).json({ error: "Accès refusé" }); return;
  }
  const structure = await findStructure(session.structureId);

  // Load indicators and recalculate scores fresh from responses (ensures correct formula for all sessions)
  const indicators = loadIndicators(session.modelType as string);
  const responses = (session.responses ?? {}) as Record<string, unknown>;

  // Build indicator metadata map from config (id → name/axisLabel/axis)
  const configFile = path.resolve(workspaceRoot, `artifacts/api-server/src/config/indicators-${(session.modelType as string).toLowerCase()}.json`);
  const indicatorMeta: Record<string, { name: string; axisLabel: string; axis: number }> = {};
  try {
    const config = JSON.parse(readFileSync(configFile, "utf-8")) as Record<string, { id: string; subdimension: string; axisLabel: string; axis: number }>;
    for (const ind of Object.values(config)) {
      indicatorMeta[ind.id] = { name: ind.subdimension, axisLabel: ind.axisLabel, axis: ind.axis };
    }
  } catch {}

  // Recalculate with current formula (fixes legacy sessions where kpiScore=0 caused finalScore=0)
  let computedResult = (session.scores as any) ?? {};
  if (indicators.length > 0 && Object.keys(responses).length > 0) {
    try {
      computedResult = calculateScore(session.modelType as string, indicators, responses);
    } catch { /* fallback to stored scores */ }
  }

  const rawScores: Record<string, unknown> = computedResult?.scores ?? {};
  const enrichedScores: Record<string, unknown> = {};
  for (const [indId, score] of Object.entries(rawScores)) {
    const meta = indicatorMeta[indId];
    enrichedScores[indId] = { ...(score as object), name: meta?.name ?? indId, axisLabel: meta?.axisLabel ?? "", axis: meta?.axis ?? 0 };
  }

  const maturityInfo: Record<number, { label: string; color: string }> = {
    1: { label: "Initial", color: "#C00000" }, 2: { label: "Géré", color: "#C55A11" },
    3: { label: "Structuré", color: "#F5C518" }, 4: { label: "Intégré", color: "#2E75B6" },
    5: { label: "Optimisé", color: "#1D7044" },
  };
  const globalScore = computedResult?.globalScore ?? (session.globalScore ? Number(session.globalScore) : null);
  const matLevel = computedResult?.maturityLevel ?? session.maturityLevel;
  const matInfo = matLevel ? maturityInfo[matLevel as number] : null;
  res.json({
    id: session.id, modelType: session.modelType, status: session.status,
    maturityLevel: matLevel, globalScore,
    scores: enrichedScores, axisScores: computedResult?.axisScores ?? { org: 0, tech: 0, cult: 0 },
    maturityLabel: matInfo?.label ?? null, maturityColor: matInfo?.color ?? null,
    structure, submittedAt: session.submittedAt?.toISOString() ?? null,
  });
});

// GET /api/sessions/:id/recommendations
router.get("/:id/recommendations", async (req: AuthenticatedRequest, res): Promise<void> => {
  const id = req.params.id as string;
  const user = req.user!;
  const session = await findSession(id);
  if (!session) { res.status(404).json({ error: "Session introuvable" }); return; }
  if (user.role !== "SUPER_ADMIN" && session.structureId !== user.structureId) {
    res.status(403).json({ error: "Accès refusé" }); return;
  }
  const recs = await db.select().from(recommendationsTable)
    .where(eq(recommendationsTable.sessionId, id)).orderBy(recommendationsTable.indicatorId);
  res.json(recs.map(r => ({
    ...r, quickWins: r.quickWins as string[], mediumTerm: r.mediumTerm as string[],
    longTerm: r.longTerm as string[], kpis: r.kpis as string[], references: r.references as string[],
    generatedAt: r.generatedAt.toISOString(),
  })));
});

// POST /api/sessions/:id/recommendations/generate
router.post("/:id/recommendations/generate", async (req: AuthenticatedRequest, res): Promise<void> => {
  const id = req.params.id as string;
  if (req.user!.role !== "SUPER_ADMIN") { res.status(403).json({ error: "Accès refusé" }); return; }
  const session = await findSession(id);
  if (!session || session.status !== "SUBMITTED") {
    res.status(400).json({ error: "Session non soumise" }); return;
  }
  res.json({ success: true, message: "Génération de recommandations déclenchée" });
});

// GET /api/sessions/:id/report/maturity
router.get("/:id/report/maturity", async (req: AuthenticatedRequest, res): Promise<void> => {
  const id = req.params.id as string;
  const rows = await db.select().from(reportsTable)
    .where(and(eq(reportsTable.sessionId, id), eq(reportsTable.type, "MATURITY"))).limit(1);
  const report = rows[0];
  if (!report) {
    res.json({ id: uuidv4(), sessionId: id, type: "MATURITY", status: "PENDING", pdfUrl: null, generatedAt: new Date().toISOString() });
    return;
  }
  res.json({ ...report, generatedAt: report.generatedAt.toISOString() });
});

// GET /api/sessions/:id/report/recommendations
router.get("/:id/report/recommendations", async (req: AuthenticatedRequest, res): Promise<void> => {
  const id = req.params.id as string;
  const rows = await db.select().from(reportsTable)
    .where(and(eq(reportsTable.sessionId, id), eq(reportsTable.type, "RECOMMENDATIONS"))).limit(1);
  const report = rows[0];
  if (!report) {
    res.json({ id: uuidv4(), sessionId: id, type: "RECOMMENDATIONS", status: "PENDING", pdfUrl: null, generatedAt: new Date().toISOString() });
    return;
  }
  res.json({ ...report, generatedAt: report.generatedAt.toISOString() });
});

export default router;
