import { Router } from "express";
import { authenticate } from "../middlewares/authenticate.js";
import path from "path";
import { existsSync, readFileSync } from "fs";

const router = Router();
router.use(authenticate);

const workspaceRoot = process.cwd().endsWith(path.join("artifacts", "api-server"))
  ? path.resolve(process.cwd(), "../..")
  : process.cwd();

router.get("/:modelType", (req, res): void => {
  const modelType = (req.params.modelType as string).toLowerCase();
  const valid = ["m1", "m2", "m3"];
  if (!valid.includes(modelType)) {
    res.status(400).json({ error: "Modèle invalide" });
    return;
  }
  try {
    const configPath = path.resolve(workspaceRoot, `artifacts/api-server/src/config/indicators-${modelType}.json`);
    if (!existsSync(configPath)) {
      res.status(404).json({ error: `Fichier indicateurs ${modelType.toUpperCase()} introuvable` });
      return;
    }
    const data = JSON.parse(readFileSync(configPath, "utf-8"));
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: "Erreur lecture indicateurs", detail: String(err) });
  }
});

export default router;
