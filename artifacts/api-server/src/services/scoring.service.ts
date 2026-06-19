import { logger } from "../lib/logger.js";

export interface IndicatorScore {
  id: string;
  pdcaScore: number;
  kpiScore: number;
  finalScore: number;
  maturityLevel: number;
}

export interface ScoringResult {
  globalScore: number;
  maturityLevel: number;
  scores: Record<string, IndicatorScore>;
  axisScores: { org: number; tech: number; cult: number };
  capacityC?: number;
}

function getMaturityLevel(score: number): number {
  if (score <= 20) return 1;
  if (score <= 40) return 2;
  if (score <= 60) return 3;
  if (score <= 80) return 4;
  return 5;
}

function computePDCAScore(
  questions: Array<{ id: string; phase: string; weight: number }>,
  responses: Record<string, unknown>
): number {
  let score = 0;
  for (const q of questions) {
    const answer = responses[q.id];
    if (answer === "YES" || answer === true || answer === "true") {
      score += q.weight;
    }
  }
  return Math.min(1, score);
}

function normalizeKPI(rawValue: number, min = 0, max = 100): number {
  if (rawValue <= min) return 0;
  if (rawValue >= max) return 100;
  return ((rawValue - min) / (max - min)) * 100;
}

function computeKPIScore(indicatorId: string, responses: Record<string, unknown>): number {
  const kpiKey = `${indicatorId}-KPI`;
  const rawValue = Number(responses[kpiKey] ?? 0);
  if (isNaN(rawValue) || rawValue < 0) return 0;
  return Math.min(100, Math.max(0, rawValue));
}

function isKPIEntered(indicatorId: string, responses: Record<string, unknown>): boolean {
  const kpiKey = `${indicatorId}-KPI`;
  const raw = responses[kpiKey];
  return raw !== undefined && raw !== null && raw !== "" && Number(raw) > 0;
}

/**
 * finalScore:
 *  - KPI saisi > 0 → pdcaScore × kpiScore (0-100)
 *  - KPI absent → pdcaScore × 100 (score basé uniquement sur PDCA)
 */
function computeFinalScore(pdcaScore: number, kpiScore: number, kpiEntered: boolean): number {
  return kpiEntered ? pdcaScore * kpiScore : pdcaScore * 100;
}

export function calculateM1Score(
  indicators: Array<{
    id: string;
    axis: number;
    questions: Array<{ id: string; phase: string; weight: number }>;
  }>,
  responses: Record<string, unknown>
): ScoringResult {
  const scores: Record<string, IndicatorScore> = {};
  const axisRaw: Record<string, number[]> = { "1": [], "2": [], "3": [] };

  for (const ind of indicators) {
    const pdcaScore = computePDCAScore(ind.questions, responses);
    const kpiScore = computeKPIScore(ind.id, responses);
    const kpiEntered = isKPIEntered(ind.id, responses);
    const finalScore = computeFinalScore(pdcaScore, kpiScore, kpiEntered);

    const matLevel = getMaturityLevel(finalScore);
    scores[ind.id] = { id: ind.id, pdcaScore, kpiScore, finalScore, maturityLevel: matLevel };

    const axisKey = String(ind.axis);
    if (!axisRaw[axisKey]) axisRaw[axisKey] = [];
    axisRaw[axisKey].push(finalScore);
  }

  const allScores = Object.values(scores).map((s) => s.finalScore);
  const globalScore = allScores.length > 0 ? allScores.reduce((a, b) => a + b, 0) / allScores.length : 0;

  const avg = (arr: number[]) => (arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
  const axisScores = {
    org: avg(axisRaw["1"] ?? []),
    tech: avg(axisRaw["2"] ?? []),
    cult: avg(axisRaw["3"] ?? []),
  };

  // M1 capacity formula: C = 0.25R + 0.25K + 0.30P + 0.20T
  const R = Number(responses["R_ressources"] ?? axisScores.org) / 100;
  const K = Number(responses["K_competences"] ?? axisScores.cult) / 100;
  const P = Number(responses["P_processus"] ?? axisScores.org) / 100;
  const T = Number(responses["T_technologie"] ?? axisScores.tech) / 100;
  const capacityC = (0.25 * R + 0.25 * K + 0.30 * P + 0.20 * T) * 100;

  logger.info({ globalScore, maturityLevel: getMaturityLevel(globalScore) }, "M1 score calculated");

  return {
    globalScore: Math.round(globalScore * 100) / 100,
    maturityLevel: getMaturityLevel(globalScore),
    scores,
    axisScores,
    capacityC,
  };
}

export function calculateM2Score(
  indicators: Array<{
    id: string;
    axis: number;
    questions: Array<{ id: string; phase: string; weight: number }>;
  }>,
  responses: Record<string, unknown>
): ScoringResult {
  const scores: Record<string, IndicatorScore> = {};
  const axisRaw: Record<string, number[]> = { "1": [], "2": [], "3": [] };

  for (const ind of indicators) {
    const pdcaScore = computePDCAScore(ind.questions, responses);
    const kpiScore = computeKPIScore(ind.id, responses);
    const kpiEntered = isKPIEntered(ind.id, responses);
    const finalScore = computeFinalScore(pdcaScore, kpiScore, kpiEntered);
    const matLevel = getMaturityLevel(finalScore);
    scores[ind.id] = { id: ind.id, pdcaScore, kpiScore, finalScore, maturityLevel: matLevel };
    const axisKey = String(ind.axis);
    if (!axisRaw[axisKey]) axisRaw[axisKey] = [];
    axisRaw[axisKey].push(finalScore);
  }

  const avg = (arr: number[]) => (arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
  const axisScores = {
    org: avg(axisRaw["1"] ?? []),
    tech: avg(axisRaw["2"] ?? []),
    cult: avg(axisRaw["3"] ?? []),
  };

  // M2 Cobb-Douglas: C = R^0.20 × K^0.25 × P^0.25 × T^0.20 × U^0.10
  const normalize = (v: number) => Math.max(0.001, Math.min(1, v / 100));
  const R = normalize(axisScores.org);
  const K = normalize(axisScores.cult);
  const P = normalize(avg([axisScores.org, axisScores.cult]));
  const T = normalize(axisScores.tech);
  const U = normalize(Number(responses["citizen_needs_score"] ?? 50));
  const C = Math.pow(R, 0.20) * Math.pow(K, 0.25) * Math.pow(P, 0.25) * Math.pow(T, 0.20) * Math.pow(U, 0.10);
  const Nc = Number(responses["citizen_needs_score"] ?? 50) / 100;
  const S = 0.60 * C + 0.40 * Nc;
  const globalScore = S * 100;

  return {
    globalScore: Math.round(globalScore * 100) / 100,
    maturityLevel: getMaturityLevel(globalScore),
    scores,
    axisScores,
  };
}

export function calculateM3Score(
  indicators: Array<{
    id: string;
    axis: number;
    questions: Array<{ id: string; phase: string; weight: number }>;
  }>,
  responses: Record<string, unknown>
): ScoringResult {
  const scores: Record<string, IndicatorScore> = {};
  const axisRaw: Record<string, number[]> = { "1": [], "2": [], "3": [] };
  const I: Record<string, number> = {};

  for (const ind of indicators) {
    const pdcaScore = computePDCAScore(ind.questions, responses);
    const kpiScore = computeKPIScore(ind.id, responses);
    const kpiEntered = isKPIEntered(ind.id, responses);
    const finalScore = computeFinalScore(pdcaScore, kpiScore, kpiEntered);
    const matLevel = getMaturityLevel(finalScore);
    scores[ind.id] = { id: ind.id, pdcaScore, kpiScore, finalScore, maturityLevel: matLevel };
    const shortCode = ind.id.replace("M3-", "");
    I[shortCode] = finalScore;
    const axisKey = String(ind.axis);
    if (!axisRaw[axisKey]) axisRaw[axisKey] = [];
    axisRaw[axisKey].push(finalScore);
  }

  const avg = (arr: number[]) => (arr.length > 0 ? arr.reduce((a, b) => a + b, 0) / arr.length : 0);
  const axisScores = {
    org: avg(axisRaw["1"] ?? []),
    tech: avg(axisRaw["2"] ?? []),
    cult: avg(axisRaw["3"] ?? []),
  };

  const get = (k: string) => (I[k] ?? avg(Object.values(I))) / 100;

  const R = (get("1.1") + (1 - get("2.4")) + get("4.2") + get("6.2")) / 4;
  const K = avg([get("1.2"), get("1.3"), get("2.1"), get("2.2"), get("2.3"), get("3.3")]);
  const P = avg([get("1.1"), get("1.2"), get("1.3"), get("2.1"), get("2.2"), get("5.1"), get("5.2"), get("6.1"), get("6.2"), get("6.3")]);
  const T = avg([get("2.3"), get("3.2"), get("5.1"), get("5.3"), get("6.1"), get("6.3"), get("7.3")]);

  const C = 0.20 * R + 0.25 * K + 0.25 * P + 0.20 * T + 0.10 * get("3.1");
  const Nc = Number(responses["citizen_satisfaction"] ?? 50) / 100;
  const S = 0.40 * C + 0.40 * avg([get("7.1"), get("7.2")]) + 0.20 * Nc;
  const Fs = Number(responses["stakeholder_satisfaction"] ?? 50) / 100;
  const V = 0.35 * S + 0.45 * (0.60 * get("4.1") + 0.40 * get("4.3")) + 0.20 * Fs;
  const globalScore = V * 100;

  return {
    globalScore: Math.round(globalScore * 100) / 100,
    maturityLevel: getMaturityLevel(globalScore),
    scores,
    axisScores,
  };
}

export function calculateScore(
  modelType: string,
  indicators: Array<{ id: string; axis: number; questions: Array<{ id: string; phase: string; weight: number }> }>,
  responses: Record<string, unknown>
): ScoringResult {
  switch (modelType) {
    case "M1":
      return calculateM1Score(indicators, responses);
    case "M2":
      return calculateM2Score(indicators, responses);
    case "M3":
      return calculateM3Score(indicators, responses);
    default:
      return calculateM1Score(indicators, responses);
  }
}
