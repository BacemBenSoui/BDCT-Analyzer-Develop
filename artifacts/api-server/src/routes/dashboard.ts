import { Router } from "express";
import { eq, desc, and } from "drizzle-orm";
import { db, sessionsTable, structuresTable } from "@workspace/db";
import { authenticate, type AuthenticatedRequest } from "../middlewares/authenticate.js";

const router = Router();
router.use(authenticate);

router.get("/", async (req: AuthenticatedRequest, res): Promise<void> => {
  const user = req.user!;
  if (!user.structureId) {
    res.status(400).json({ error: "Aucune structure associée" });
    return;
  }

  const structure = await db.query.structuresTable.findFirst({ where: eq(structuresTable.id, user.structureId) });
  if (!structure) { res.status(404).json({ error: "Structure introuvable" }); return; }

  const sessions = await db.select().from(sessionsTable)
    .where(eq(sessionsTable.structureId, user.structureId))
    .orderBy(desc(sessionsTable.startedAt));

  const sessionsInProgress = sessions.filter(s => s.status === "IN_PROGRESS");
  const completedSessions = sessions.filter(s => s.status === "SUBMITTED");

  // Latest maturity
  const latest = completedSessions[0];
  const currentMaturityLevel = latest?.maturityLevel ?? null;
  const currentScore = latest?.globalScore ? Number(latest.globalScore) : null;

  // Progression history
  const progressionHistory = completedSessions
    .filter(s => s.maturityLevel && s.globalScore)
    .reverse()
    .map(s => ({
      date: s.submittedAt?.toISOString() ?? s.startedAt.toISOString(),
      score: Number(s.globalScore),
      maturityLevel: s.maturityLevel!,
      modelType: s.modelType,
    }));

  res.json({
    structure,
    currentMaturityLevel,
    currentScore,
    totalCompleted: completedSessions.length,
    sessionsInProgress,
    completedSessions,
    progressionHistory,
  });
});

export default router;
