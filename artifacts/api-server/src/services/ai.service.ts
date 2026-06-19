import Anthropic from "@anthropic-ai/sdk";
import { logger } from "../lib/logger.js";

const anthropic = new Anthropic({
  apiKey: process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL,
});

export interface RecommendationContent {
  diagnosis: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
  quickWins: string[];
  mediumTerm: string[];
  longTerm: string[];
  kpis: string[];
  references: string[];
  targetLevel: string;
}

export async function generateIndicatorRecommendation(
  structureName: string,
  structureType: string,
  indicatorId: string,
  indicatorName: string,
  maturityLevel: number,
  pdcaScore: number,
  kpiScore: number,
  finalScore: number,
  indicatorRefs: string[]
): Promise<RecommendationContent> {
  const systemPrompt = `Tu es un expert en transformation digitale des organisations publiques et privées tunisiennes.
Tu maîtrises le cadre méthodologique BDCT (Baromètre Digital Communal Tunisien),
basé sur les référentiels ISO 38505, CMMI V3.0, ISO 8000, DAMA-DMBOK, ITIL 4.
Tu dois formuler des recommandations concrètes, actionnables et priorisées.
Adapte le ton et le vocabulaire au type de structure.
Réponds UNIQUEMENT en JSON valide (sans markdown, sans backticks).`;

  const userPrompt = `Structure : ${structureName} (Type: ${structureType})
Indicateur évalué : ${indicatorName} (Code: ${indicatorId})
Niveau de maturité actuel : ${maturityLevel}/5 (Score: ${Math.round(finalScore)}%)
Score PDCA : ${Math.round(pdcaScore * 100)}%
Score KPI quantitatif : ${Math.round(kpiScore)}%
Références normatives : ${indicatorRefs.join(", ")}

Génère un objet JSON avec exactement ces champs :
{
  "diagnosis": "Diagnostic en 2 phrases maximum",
  "priority": "HIGH" ou "MEDIUM" ou "LOW",
  "quickWins": ["Action rapide 1 (< 1 mois)", "Action rapide 2"],
  "mediumTerm": ["Action moyen terme 1 (1-6 mois)"],
  "longTerm": ["Action long terme 1 (> 6 mois)"],
  "kpis": ["KPI de suivi 1", "KPI de suivi 2"],
  "references": ["Norme/référentiel 1"],
  "targetLevel": "Niveau cible recommandé : X/5"
}`;

  try {
    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1000,
      system: systemPrompt,
      messages: [{ role: "user", content: userPrompt }],
    });

    const text = response.content[0].type === "text" ? response.content[0].text : "";
    const parsed = JSON.parse(text);
    return parsed as RecommendationContent;
  } catch (err) {
    logger.error({ err, indicatorId }, "Failed to generate AI recommendation");
    return {
      diagnosis: "Recommandations temporairement indisponibles. Veuillez réessayer ultérieurement.",
      priority: "MEDIUM",
      quickWins: ["Analyser les résultats PDCA pour identifier les lacunes prioritaires"],
      mediumTerm: ["Mettre en place un plan d'action structuré basé sur les référentiels applicables"],
      longTerm: ["Viser l'amélioration continue et la certification selon les normes CMMI"],
      kpis: ["Taux d'amélioration du score PDCA", "Progression du niveau de maturité"],
      references: indicatorRefs,
      targetLevel: `Niveau cible recommandé : ${Math.min(5, maturityLevel + 1)}/5`,
    };
  }
}
