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

function extractJson(text: string): string {
  const stripped = text.trim();
  const fenceMatch = stripped.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenceMatch) return fenceMatch[1].trim();
  const start = stripped.indexOf("{");
  const end = stripped.lastIndexOf("}");
  if (start !== -1 && end !== -1 && end > start) return stripped.slice(start, end + 1);
  return stripped;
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
  const systemPrompt = `Tu es un expert en transformation digitale des organisations tunisiennes. Tu maîtrises le cadre BDCT basé sur ISO 38505, CMMI V3.0, ITIL 4. Réponds UNIQUEMENT avec un objet JSON valide, sans markdown ni backticks.`;

  const userPrompt = `Structure: ${structureName} (${structureType})
Indicateur: ${indicatorName} (${indicatorId})
Maturité: ${maturityLevel}/5 | PDCA: ${Math.round(pdcaScore * 100)}% | KPI: ${Math.round(kpiScore)}%
Refs: ${indicatorRefs.slice(0, 3).join(", ")}

JSON à retourner (champs courts, max 80 chars par item):
{"diagnosis":"...","priority":"HIGH|MEDIUM|LOW","quickWins":["..."],"mediumTerm":["..."],"longTerm":["..."],"kpis":["..."],"references":["..."],"targetLevel":"Niveau X/5"}`;

  try {
    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-5",
      max_tokens: 800,
      system: systemPrompt,
      messages: [{ role: "user", content: userPrompt }],
    });

    const text = response.content[0].type === "text" ? response.content[0].text : "";
    const clean = extractJson(text);
    const parsed = JSON.parse(clean);

    const priority = ["HIGH", "MEDIUM", "LOW"].includes(parsed.priority) ? parsed.priority : "MEDIUM";
    return {
      diagnosis: String(parsed.diagnosis ?? ""),
      priority,
      quickWins: Array.isArray(parsed.quickWins) ? parsed.quickWins.map(String) : [],
      mediumTerm: Array.isArray(parsed.mediumTerm) ? parsed.mediumTerm.map(String) : [],
      longTerm: Array.isArray(parsed.longTerm) ? parsed.longTerm.map(String) : [],
      kpis: Array.isArray(parsed.kpis) ? parsed.kpis.map(String) : [],
      references: Array.isArray(parsed.references) ? parsed.references.map(String) : indicatorRefs,
      targetLevel: String(parsed.targetLevel ?? `Niveau ${Math.min(5, maturityLevel + 1)}/5`),
    };
  } catch (err) {
    logger.error({ err, indicatorId }, "Failed to generate AI recommendation");
    return {
      diagnosis: `Niveau ${maturityLevel}/5 — Des améliorations sont possibles sur cet indicateur.`,
      priority: maturityLevel <= 2 ? "HIGH" : maturityLevel <= 3 ? "MEDIUM" : "LOW",
      quickWins: ["Analyser les lacunes PDCA et définir un responsable pour cet indicateur"],
      mediumTerm: ["Mettre en place un plan d'amélioration structuré avec jalons mensuels"],
      longTerm: ["Atteindre la conformité aux référentiels applicables et viser la certification"],
      kpis: ["Score PDCA mensuel", "Taux de conformité aux exigences"],
      references: indicatorRefs,
      targetLevel: `Niveau ${Math.min(5, maturityLevel + 1)}/5`,
    };
  }
}
