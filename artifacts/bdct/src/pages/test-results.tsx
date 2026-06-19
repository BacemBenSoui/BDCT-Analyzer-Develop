import { useParams, Link } from "wouter";
import { useGetSessionResults, useGetRecommendations, useGenerateRecommendations } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  Radar,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

const MATURITY_INFO: Record<number, { label: string; color: string; bg: string }> = {
  1: { label: "Initial", color: "text-red-700", bg: "bg-red-100" },
  2: { label: "Géré", color: "text-orange-700", bg: "bg-orange-100" },
  3: { label: "Structuré", color: "text-yellow-700", bg: "bg-yellow-100" },
  4: { label: "Intégré", color: "text-blue-700", bg: "bg-blue-100" },
  5: { label: "Optimisé", color: "text-green-700", bg: "bg-green-100" },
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
        onSuccess: () => {
          toast({ title: "Recommandations générées", description: "Les recommandations IA ont été créées avec succès." });
        },
        onError: () => {
          toast({ variant: "destructive", title: "Erreur", description: "Impossible de générer les recommandations." });
        },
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
      </div>
    );
  }

  if (!results) {
    return <div className="text-destructive">Résultats introuvables.</div>;
  }

  const res = results as any;
  const matInfo = res.maturityLevel ? MATURITY_INFO[res.maturityLevel as number] : null;
  const axisScores = res.axisScores ?? { org: 0, tech: 0, cult: 0 };

  const radarData = [
    { axis: "Organisationnel", score: Math.round((axisScores.org ?? 0) * 100) / 100 },
    { axis: "Technologique", score: Math.round((axisScores.tech ?? 0) * 100) / 100 },
    { axis: "Culturel", score: Math.round((axisScores.cult ?? 0) * 100) / 100 },
  ];

  const globalScore = typeof res.globalScore === "number" ? Math.round(res.globalScore) : null;

  const recos: any[] = Array.isArray(recommendations) ? recommendations : [];
  const recosByPriority = PRIORITY_ORDER.reduce(
    (acc, p) => {
      acc[p] = recos.filter((r: any) => r.priority === p && r.status === "READY");
      return acc;
    },
    {} as Record<string, any[]>
  );

  const pendingRecos = recos.filter((r: any) => r.status === "GENERATING");
  const noRecos = recos.length === 0;

  return (
    <div className="space-y-8 pb-16">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Résultats — Modèle {res.modelType}</h1>
          {res.submittedAt && (
            <p className="text-muted-foreground text-sm mt-1">
              Soumis le {new Date(res.submittedAt).toLocaleDateString("fr-TN", { dateStyle: "long" })}
            </p>
          )}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" asChild>
            <Link href={`/reports`}>Voir les rapports</Link>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Score Global</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-4xl font-bold mb-2">
              {globalScore !== null ? `${globalScore}%` : "—"}
            </div>
            {globalScore !== null && <Progress value={globalScore} className="h-2" />}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Niveau de Maturité</CardTitle>
          </CardHeader>
          <CardContent>
            {matInfo ? (
              <>
                <div className="text-4xl font-bold mb-2">{res.maturityLevel}</div>
                <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-sm font-semibold ${matInfo.bg} ${matInfo.color}`}>
                  {matInfo.label}
                </span>
              </>
            ) : (
              <div className="text-muted-foreground">Non évalué</div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Axes Évalués</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {radarData.map((d) => (
              <div key={d.axis} className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground w-28 truncate">{d.axis}</span>
                <Progress value={d.score} className="h-1.5 flex-1" />
                <span className="text-xs font-medium w-10 text-right">{d.score.toFixed(1)}%</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Profil de Maturité par Axe</CardTitle>
          <CardDescription>Radar des scores organisationnel, technologique et culturel</CardDescription>
        </CardHeader>
        <CardContent className="h-72">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart data={radarData}>
              <PolarGrid />
              <PolarAngleAxis dataKey="axis" tick={{ fontSize: 13 }} />
              <Radar
                name="Score"
                dataKey="score"
                stroke="hsl(var(--primary))"
                fill="hsl(var(--primary))"
                fillOpacity={0.25}
              />
              <Tooltip formatter={(v: number) => [`${v.toFixed(1)}%`, "Score"]} />
            </RadarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">Recommandations IA</h2>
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
                Les recommandations sont générées automatiquement après soumission. Si elles n'apparaissent pas, cliquez sur "Générer".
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
                <span className="text-muted-foreground font-normal">({group.length} indicateur{group.length > 1 ? "s" : ""})</span>
              </h3>
              {group.map((reco: any) => (
                <Card key={reco.id} className="border">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium">{reco.indicatorName}</CardTitle>
                    <CardDescription className="text-xs">
                      Indicateur {reco.indicatorId} — Niveau actuel : {reco.maturityLevel} → Cible : {reco.targetLevel}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    {reco.diagnosis && (
                      <p className="text-muted-foreground">{reco.diagnosis}</p>
                    )}
                    {reco.quickWins?.length > 0 && (
                      <div>
                        <p className="font-medium text-green-700 mb-1">Actions rapides (Quick Wins)</p>
                        <ul className="list-disc list-inside space-y-0.5 text-muted-foreground">
                          {reco.quickWins.map((w: string, i: number) => <li key={i}>{w}</li>)}
                        </ul>
                      </div>
                    )}
                    {reco.mediumTerm?.length > 0 && (
                      <div>
                        <p className="font-medium text-blue-700 mb-1">Actions moyen terme</p>
                        <ul className="list-disc list-inside space-y-0.5 text-muted-foreground">
                          {reco.mediumTerm.map((w: string, i: number) => <li key={i}>{w}</li>)}
                        </ul>
                      </div>
                    )}
                    {reco.kpis?.length > 0 && (
                      <div>
                        <p className="font-medium mb-1">KPIs de suivi</p>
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
