import { Router } from "express";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db, usersTable, structuresTable } from "@workspace/db";
import { signToken, hashPassword, comparePassword } from "../lib/auth.js";
import { authenticate, type AuthenticatedRequest } from "../middlewares/authenticate.js";
import { v4 as uuidv4 } from "uuid";

const router = Router();

const loginSchema = z.object({ email: z.string().email(), password: z.string().min(1) });
const forgotSchema = z.object({ email: z.string().email() });
const resetSchema = z.object({ token: z.string(), newPassword: z.string().min(6) });
const changeSchema = z.object({ currentPassword: z.string().min(1), newPassword: z.string().min(6) });

router.post("/login", async (req, res): Promise<void> => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Email ou mot de passe invalide" });
    return;
  }
  const { email, password } = parsed.data;
  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.email, email.toLowerCase()) });
  if (!user) {
    res.status(401).json({ error: "Email ou mot de passe incorrect" });
    return;
  }
  const valid = await comparePassword(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Email ou mot de passe incorrect" });
    return;
  }
  let structure = null;
  if (user.structureId) {
    structure = await db.query.structuresTable.findFirst({ where: eq(structuresTable.id, user.structureId) });
  }
  const token = signToken({ userId: user.id, email: user.email, role: user.role, structureId: user.structureId });
  res.json({
    token,
    user: { id: user.id, email: user.email, role: user.role, structureId: user.structureId, createdAt: user.createdAt },
    structure,
  });
});

router.post("/logout", (_req, res) => {
  res.json({ success: true });
});

router.get("/me", authenticate, async (req: AuthenticatedRequest, res): Promise<void> => {
  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.id, req.user!.userId) });
  if (!user) { res.status(404).json({ error: "Utilisateur introuvable" }); return; }
  let structure = null;
  if (user.structureId) {
    structure = await db.query.structuresTable.findFirst({ where: eq(structuresTable.id, user.structureId) });
  }
  res.json({ id: user.id, email: user.email, role: user.role, structureId: user.structureId, structure, createdAt: user.createdAt });
});

router.post("/forgot-password", async (req, res): Promise<void> => {
  const parsed = forgotSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Email invalide" }); return; }
  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.email, parsed.data.email.toLowerCase()) });
  if (user) {
    const resetToken = uuidv4();
    const expiry = new Date(Date.now() + 3600 * 1000);
    await db.update(usersTable).set({ resetToken, resetTokenExpiry: expiry }).where(eq(usersTable.id, user.id));
    req.log.info({ email: parsed.data.email, resetToken }, "Password reset requested");
  }
  res.json({ success: true, message: "Si cet email existe, un lien de réinitialisation a été envoyé." });
});

router.post("/reset-password", async (req, res): Promise<void> => {
  const parsed = resetSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Données invalides" }); return; }
  const { token, newPassword } = parsed.data;
  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.resetToken, token) });
  if (!user || !user.resetTokenExpiry || user.resetTokenExpiry < new Date()) {
    res.status(400).json({ error: "Token invalide ou expiré" }); return;
  }
  const passwordHash = await hashPassword(newPassword);
  await db.update(usersTable).set({ passwordHash, resetToken: null, resetTokenExpiry: null }).where(eq(usersTable.id, user.id));
  res.json({ success: true, message: "Mot de passe réinitialisé avec succès" });
});

router.post("/change-password", authenticate, async (req: AuthenticatedRequest, res): Promise<void> => {
  const parsed = changeSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Données invalides" }); return; }
  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.id, req.user!.userId) });
  if (!user) { res.status(404).json({ error: "Utilisateur introuvable" }); return; }
  const valid = await comparePassword(parsed.data.currentPassword, user.passwordHash);
  if (!valid) { res.status(401).json({ error: "Mot de passe actuel incorrect" }); return; }
  const passwordHash = await hashPassword(parsed.data.newPassword);
  await db.update(usersTable).set({ passwordHash, mustChangePassword: "false" }).where(eq(usersTable.id, user.id));
  res.json({ success: true });
});

export default router;
