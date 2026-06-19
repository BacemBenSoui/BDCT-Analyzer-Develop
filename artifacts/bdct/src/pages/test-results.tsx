import { useParams, Link } from "wouter";
import { useGetSessionResults, useGetRecommendations, useGenerateRecommendations } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar,
  ResponsiveContainer,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Cell,
} from "recharts";

const MATURITY_INFO: Record<number, { label: string; color: string; bg: string; border: string; hex: string; desc: string }> = {
  1: { label: "Initial", color: "text-red-700", bg: "bg-red-50", border: "border-red-200", hex: "#C00000",
       desc: "Pratiques informelles, peu ou pas de processus établis" },
  2: { label: "Géré", color: "text-orange-700", bg: "bg-orange-50", border: "border-orange-200", hex: "#C55A11",
       desc: "Processus basiques en place, gestion réactive" },
  3: { label: "Structuré", color: "text-yellow-700", bg: "bg-yellow-50", border: "border-yellow-200", hex: "#D4A017",
       desc: "Processus documentés, approche proactive" },
  4: { label: "Intégré", color: "text-blue-700", bg: "bg-blue-50", border: "border-blue-200", hex: "#2E75B6",
       desc: "Processus mesurés, amélioration continue" },
  5: { label: "Optimisé", color: "text-green-700", bg: "bg-green-50", border: "border-green-200", hex: "#1D7044",
       desc: "Excellence, innovation et leadership digital" },
};

const AXIS_LABELS: Record<string, string> = {
  org: "Organisationnel",
  tech: "Technologique",
  cult: "Culturel",
};

const PRIORITY_ORDER = ["HIGH", "MEDIUM", "LOW"];
const PRIORITY_LABELS: Record<string, string> = {
  HIGH: "Haute priorité",
  MEDIUM: "Priorité moyenne",
  LOW: "Faible priorité",
};
const PRIORITY_COLORS: Record<string, string> = {
  HIGH: "bg-red-100 text-red-800 border-red-200",
  MEDIUM: "bg-orange-100 text-orange-800 border-orange-200",
  LOW: "bg-gray-100 text-gray-800 border-gray-200",
};

function MaturityScale({ current }: { current: number }) {
  return (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Échelle de maturité PDCA</p>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((level) => {
          const info = MATURITY_INFO[level];
          const isCurrent = level === current;
          return (
            <div key={level} className="flex-1">
              <div
                className={`h-8 rounded flex items-center justify-center text-xs font-bold transition-all
                  ${isCurrent ? "ring-2 ring-offset-1 ring-gray-800 scale-105 shadow-md" : "opacity-60"}`}
                style={{ backgroundColor: info.hex, color: "#fff" }}
              >
                N{level}
              </div>
              <p className={`text-center text-[10px] mt-1 font-medium ${isCurrent ? "text-gray-900" : "text-muted-foreground"}`}>
                {info.label}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ScoreBadge({ score, level }: { score: number; level: number }) {
  const info = MATURITY_INFO[level] ?? MATURITY_INFO[1];
  return (
    <span
      className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold"
      style={{ backgroundColor: info.hex + "22", color: info.hex, border: `1px solid ${info.hex}44` }}
    >
      {Math.round(score)}% · N{level}
    </span>
  );
}

export default function TestResults() {
  const params = useParams<{ id: string }>();
  const id = params.id as string;
  const { toast } = useToast();

  const { data: results, isLoading: resultsLoading } = useGetSessionResults(id);
  const { data: recommendations, isLoading: recoLoading } = useGetRecommendations(id);
  const generateReco = useGenerateRecommendations();

  const handleGenerateReco = () => {
    generateReco.mutate(
      { id },
      {
        onSuccess: () => toast({ title: "Recommandations générées", description: "Les recommandations IA ont été créées avec succès." }),
        onError: () => toast({ variant: "destructive", title: "Erreur", description: "Impossible de générer les recommandations." }),
      }
    );
  };

  if (resultsLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-72" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-32 rounded-xl" />)}
        </div>
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  if (!results) {
    return <div className="text-destructive">Résultats introuvables.</div>;
  }

  const res = results as any;
  const globalScore = typeof res.globalScore === "number" ? res.globalScore : 0;
  const maturityLevel = res.maturityLevel ?? 1;
  const matInfo = MATURITY_INFO[maturityLevel] ?? MATURITY_INFO[1];
  const axisScores = res.axisScores ?? { org: 0, tech: 0, cult: 0 };
  const scoresMap: Record<string, any> = res.scores ?? {};

  // Build axis groups from scores
  const axisByKey: Record<string, { key: string; label: string; scores: any[]; avg: number; level: number }> = {};
  for (const score of Object.values(scoresMap) as any[]) {
    const axisNum: number = score.axis ?? 0;
    const key = axisNum === 1 ? "org" : axisNum === 2 ? "tech" : "cult";
    const label = score.axisLabel || (key === "org" ? "Organisationnel" : key === "tech" ? "Technologique" : "Culturel");
    if (!axisByKey[key]) axisByKey[key] = { key, label, scores: [], avg: 0, level: 1 };
    axisByKey[key].scores.push(score);
  }

  for (const ax of Object.values(axisByKey)) {
    const raw = axisScores[ax.key] ?? 0;
    ax.avg = Math.round(raw * 100) / 100;
    ax.level = raw <= 20 ? 1 : raw <= 40 ? 2 : raw <= 60 ? 3 : raw <= 80 ? 4 : 5;
  }

  // Sort axes deterministically
  const axisOrder = ["org", "tech", "cult"];
  const axes = axisOrder.map((k) => axisByKey[k]).filter(Boolean);

  const radarData = [
    { axis: "Organisationnel", score: Math.round((axisScores.org ?? 0) * 10) / 10 },
    { axis: "Technologique", score: Math.round((axisScores.tech ?? 0) * 10) / 10 },
    { axis: "Culturel", score: Math.round((axisScores.cult ?? 0) * 10) / 10 },
  ];

  const barData = Object.values(scoresMap).map((s: any) => ({
    id: s.id,
    name: s.name ?? s.id,
    score: Math.round((s.finalScore ?? 0) * 10) / 10,
    level: s.maturityLevel ?? 1,
  }));

  const recos: any[] = Array.isArray(recommendations) ? recommendations : [];
  const recosByPriority = PRIORITY_ORDER.reduce((acc, p) => {
    acc[p] = recos.filter((r: any) => r.priority === p && r.status === "READY");
    return acc;
  }, {} as Record<string, any[]>);
  const pendingRecos = recos.filter((r: any) => r.status === "GENERATING");
  const noRecos = recos.length === 0;

  return (
    <div className="space-y-8 pb-20">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Rapport de Maturité Digitale</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Modèle {res.modelType}
            {res.structure?.name && <> · <span className="font-medium text-foreground">{res.structure.name}</span></>}
            {res.submittedAt && <> · Soumis le {new Date(res.submittedAt).toLocaleDateString("fr-TN", { dateStyle: "long" })}</>}
          </p>
        </div>
        <Button variant="outline" asChild size="sm">
          <Link href="/reports">← Rapports</Link>
        </Button>
      </div>

      {/* Score Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className={`${matInfo.bg} ${matInfo.border} border-2`}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Score Global</CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-5xl font-black mb-2 ${matInfo.color}`}>
              {Math.round(globalScore)}%
            </div>
            <Progress value={globalScore} className="h-2 mb-2" />
            <p className="text-xs text-muted-foreground">{scoresMap ? Object.keys(scoresMap).length : 0} indicateurs évalués</p>
          </CardContent>
        </Card>

        <Card className={`${matInfo.bg} ${matInfo.border} border-2`}>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Niveau de Maturité Global</CardTitle>
          </CardHeader>
          <CardContent>
            <div className={`text-5xl font-black mb-1 ${matInfo.color}`}>N{maturityLevel}</div>
            <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold ${matInfo.bg} ${matInfo.color} border ${matInfo.border}`}>
              {matInfo.label}
            </span>
            <p className="text-xs text-muted-foreground mt-2">{matInfo.desc}</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Scores par Axe</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {radarData.map((d) => {
              const lv = d.score <= 20 ? 1 : d.score <= 40 ? 2 : d.score <= 60 ? 3 : d.score <= 80 ? 4 : 5;
              const inf = MATURITY_INFO[lv];
              return (
                <div key={d.axis}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-muted-foreground">{d.axis}</span>
                    <span className="text-xs font-semibold" style={{ color: inf.hex }}>{d.score.toFixed(1)}% · N{lv}</span>
                  </div>
                  <Progress value={d.score} className="h-1.5" />
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {/* Maturity Scale */}
      <Card>
        <CardContent className="pt-6">
          <MaturityScale current={maturityLevel} />
          <p className="text-sm text-muted-foreground mt-3 text-center">
            Votre structure se situe au <strong className={matInfo.color}>Niveau {maturityLevel} — {matInfo.label}</strong>.
            {maturityLevel < 5 && ` Objectif : atteindre le Niveau ${maturityLevel + 1} — ${MATURITY_INFO[maturityLevel + 1]?.label}.`}
          </p>
        </CardContent>
      </Card>

      {/* Radar Chart + Bar Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Profil de Maturité par Axe</CardTitle>
            <CardDescription>Radar — Organisationnel, Technologique, Culturel</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData}>
                <PolarGrid />
                <PolarAngleAxis dataKey="axis" tick={{ fontSize: 12 }} />
                <Radar name="Score" dataKey="score" stroke={matInfo.hex} fill={matInfo.hex} fillOpacity={0.25} />
                <Tooltip formatter={(v: number) => [`${v.toFixed(1)}%`, "Score"]} />
              </RadarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Scores par Indicateur</CardTitle>
            <CardDescription>Score final PDCA par indicateur ({barData.length} indicateurs)</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData} layout="vertical" margin={{ left: 8, right: 24, top: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" domain={[0, 100]} tickFormatter={(v) => `${v}%`} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="id" tick={{ fontSize: 11 }} width={60} />
                <Tooltip formatter={(v: number) => [`${v.toFixed(1)}%`, "Score"]} />
                <Bar dataKey="score" radius={[0, 4, 4, 0]}>
                  {barData.map((entry) => (
                    <Cell key={entry.id} fill={MATURITY_INFO[entry.level]?.hex ?? "#888"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Detailed Axis Breakdown */}
      <div className="space-y-4">
        <h2 className="text-xl font-bold">Détail par Axe</h2>
        {axes.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="py-8 text-center text-muted-foreground">Aucun détail d'indicateur disponible.</CardContent>
          </Card>
        ) : (
          axes.map((ax) => {
            const axInfo = MATURITY_INFO[ax.level] ?? MATURITY_INFO[1];
            return (
              <Card key={ax.key} className={`${axInfo.border} border-l-4`} style={{ borderLeftColor: axInfo.hex }}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <CardTitle className="text-base">{ax.label}</CardTitle>
                      <span
                        className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold"
                        style={{ backgroundColor: axInfo.hex + "22", color: axInfo.hex }}
                      >
                        N{ax.level} — {axInfo.label}
                      </span>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-black" style={{ color: axInfo.hex }}>{ax.avg.toFixed(1)}%</p>
                      <p className="text-xs text-muted-foreground">{ax.scores.length} indicateur{ax.scores.length > 1 ? "s" : ""}</p>
                    </div>
                  </div>
                  <Progress value={ax.avg} className="h-2 mt-2" />
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b text-xs text-muted-foreground uppercase tracking-wider">
                          <th className="text-left py-2 pr-4 font-medium">Indicateur</th>
                          <th className="text-left py-2 pr-4 font-medium">Nom</th>
                          <th className="text-center py-2 pr-3 font-medium">PDCA</th>
                          <th className="text-center py-2 pr-3 font-medium">KPI</th>
                          <th className="text-center py-2 pr-3 font-medium">Score</th>
                          <th className="text-center py-2 font-medium">Niveau</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {ax.scores
                          .sort((a, b) => a.id.localeCompare(b.id))
                          .map((s: any) => {
                            const lvl = s.maturityLevel ?? 1;
                            const lvlInfo = MATURITY_INFO[lvl] ?? MATURITY_INFO[1];
                            const pdcaPct = Math.round((s.pdcaScore ?? 0) * 100);
                            const kpiVal = Math.round(s.kpiScore ?? 0);
                            const finalPct = Math.round(s.finalScore ?? 0);
                            return (
                              <tr key={s.id} className="hover:bg-gray-50/50">
                                <td className="py-2.5 pr-4">
                                  <code className="text-xs font-mono bg-gray-100 px-1.5 py-0.5 rounded">{s.id}</code>
                                </td>
                                <td className="py-2.5 pr-4 text-xs text-muted-foreground max-w-[200px]">
                                  <span className="line-clamp-2">{s.name ?? "—"}</span>
                                </td>
                                <td className="py-2.5 pr-3 text-center">
                                  <div className="flex flex-col items-center gap-1">
                                    <span className="font-semibold">{pdcaPct}%</span>
                                    <Progress value={pdcaPct} className="h-1 w-12" />
                                  </div>
                                </td>
                                <td className="py-2.5 pr-3 text-center">
                                  {kpiVal > 0 ? (
                                    <div className="flex flex-col items-center gap-1">
                                      <span className="font-semibold">{kpiVal}</span>
                                      <Progress value={kpiVal} className="h-1 w-12" />
                                    </div>
                                  ) : (
                                    <span className="text-muted-foreground text-xs">—</span>
                                  )}
                                </td>
                                <td className="py-2.5 pr-3 text-center">
                                  <div className="flex flex-col items-center gap-1">
                                    <span className="font-bold text-sm">{finalPct}%</span>
                                    <Progress value={finalPct} className="h-1.5 w-16" />
                                  </div>
                                </td>
                                <td className="py-2.5 text-center">
                                  <span
                                    className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold whitespace-nowrap"
                                    style={{ backgroundColor: lvlInfo.hex + "20", color: lvlInfo.hex }}
                                  >
                                    N{lvl} {lvlInfo.label}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      <Separator />

      {/* Recommendations */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">Recommandations IA</h2>
          {noRecos && (
            <Button onClick={handleGenerateReco} disabled={generateReco.isPending} size="sm">
              {generateReco.isPending ? "Génération…" : "Générer les recommandations"}
            </Button>
          )}
          {pendingRecos.length > 0 && (
            <Badge variant="outline" className="text-orange-600 border-orange-300">
              {pendingRecos.length} en cours de génération…
            </Badge>
          )}
        </div>

        {!recoLoading && noRecos && (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-12 text-center gap-3">
              <p className="text-muted-foreground">Aucune recommandation disponible.</p>
              <p className="text-sm text-muted-foreground">
                Les recommandations IA sont générées automatiquement après soumission. Cliquez sur "Générer" si elles n'apparaissent pas.
              </p>
            </CardContent>
          </Card>
        )}

        {PRIORITY_ORDER.map((priority) => {
          const group = recosByPriority[priority] ?? [];
          if (group.length === 0) return null;
          return (
            <div key={priority} className="space-y-3">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <Badge variant="outline" className={`text-xs ${PRIORITY_COLORS[priority]}`}>
                  {PRIORITY_LABELS[priority]}
                </Badge>
                <span className="text-muted-foreground font-normal">
                  ({group.length} indicateur{group.length > 1 ? "s" : ""})
                </span>
              </h3>
              {group.map((reco: any) => (
                <Card key={reco.id} className="border">
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="text-sm font-semibold">{reco.indicatorName}</CardTitle>
                      <Badge variant="outline" className="text-xs shrink-0">
                        N{reco.maturityLevel} → N{reco.targetLevel}
                      </Badge>
                    </div>
                    <CardDescription className="text-xs">Indicateur {reco.indicatorId}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    {reco.diagnosis && <p className="text-muted-foreground">{reco.diagnosis}</p>}
                    {reco.quickWins?.length > 0 && (
                      <div>
                        <p className="font-medium text-green-700 mb-1 text-xs uppercase tracking-wide">Quick Wins</p>
                        <ul className="list-disc list-inside space-y-0.5 text-muted-foreground text-sm">
                          {reco.quickWins.map((w: string, i: number) => <li key={i}>{w}</li>)}
                        </ul>
                      </div>
                    )}
                    {reco.mediumTerm?.length > 0 && (
                      <div>
                        <p className="font-medium text-blue-700 mb-1 text-xs uppercase tracking-wide">Moyen terme</p>
                        <ul className="list-disc list-inside space-y-0.5 text-muted-foreground text-sm">
                          {reco.mediumTerm.map((w: string, i: number) => <li key={i}>{w}</li>)}
                        </ul>
                      </div>
                    )}
                    {reco.kpis?.length > 0 && (
                      <div>
                        <p className="font-medium mb-1 text-xs uppercase tracking-wide">KPIs de suivi</p>
                        <div className="flex flex-wrap gap-1">
                          {reco.kpis.map((k: string, i: number) => (
                            <Badge key={i} variant="outline" className="text-xs">{k}</Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          );
        })}
      </div>

      <div className="flex justify-between items-center pt-4 border-t">
        <Button variant="outline" asChild>
          <Link href="/tests">← Retour aux tests</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/reports">Télécharger le rapport PDF</Link>
        </Button>
      </div>
    </div>
  );
}
