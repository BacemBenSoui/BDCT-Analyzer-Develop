import { useGetAnalytics } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from "recharts";

const MATURITY_LABELS: Record<string, string> = {
  "1": "Initial", "2": "Géré", "3": "Structuré", "4": "Intégré", "5": "Optimisé",
};
const MATURITY_COLORS = ["#C00000", "#C55A11", "#F5C518", "#2E75B6", "#1D7044"];
const MODEL_COLORS: Record<string, string> = { M1: "#2E75B6", M2: "#6B46C1", M3: "#059669" };

export default function AdminDashboard() {
  const { data: analytics, isLoading } = useGetAnalytics();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-72" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
        </div>
        <div className="grid md:grid-cols-2 gap-6">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      </div>
    );
  }

  const data = analytics as any;
  if (!data) return <div className="text-destructive">Erreur de chargement.</div>;

  const maturityData = (data.maturityDistribution ?? []).map((r: any) => ({
    name: MATURITY_LABELS[r.key] ?? `Niveau ${r.key}`,
    value: r.count,
    fill: MATURITY_COLORS[(Number(r.key) - 1) % MATURITY_COLORS.length],
  }));

  const modelData = (data.sessionsByModel ?? []).map((r: any) => ({
    name: r.key,
    count: r.count,
    fill: MODEL_COLORS[r.key] ?? "#8884d8",
  }));

  const monthData = (data.sessionsByMonth ?? []).map((r: any) => ({
    name: r.key,
    count: r.count,
  }));

  const avgLevel = data.avgMaturityLevel ? Number(data.avgMaturityLevel).toFixed(1) : "—";

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Tableau de Bord Admin</h1>
        <p className="text-muted-foreground mt-1">Vue d'ensemble de la plateforme BDCT</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Structures", value: data.totalStructures, sub: `${data.activeStructures} actives` },
          { label: "Sessions totales", value: data.totalSessions, sub: `${data.sessionsThisMonth} ce mois` },
          { label: "En cours", value: data.sessionsInProgress, sub: "tests actifs" },
          { label: "Maturité moy.", value: avgLevel, sub: "sur les tests soumis" },
        ].map((kpi) => (
          <Card key={kpi.label}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{kpi.label}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{kpi.value}</div>
              <p className="text-xs text-muted-foreground mt-1">{kpi.sub}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Tests par mois</CardTitle>
            <CardDescription>Activité des 6 derniers mois</CardDescription>
          </CardHeader>
          <CardContent className="h-56">
            {monthData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-muted-foreground text-sm">Pas encore de données</div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Distribution des niveaux de maturité</CardTitle>
            <CardDescription>Tests complétés par niveau</CardDescription>
          </CardHeader>
          <CardContent className="h-56">
            {maturityData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={maturityData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name, value }) => `${name}: ${value}`} labelLine={false}>
                    {maturityData.map((entry: any, i: number) => (
                      <Cell key={i} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-muted-foreground text-sm">Aucun test complété</div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Tests par modèle</CardTitle>
            <CardDescription>Répartition M1 / M2 / M3</CardDescription>
          </CardHeader>
          <CardContent className="h-48">
            {modelData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={modelData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 13 }} />
                  <Tooltip />
                  <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                    {modelData.map((entry: any, i: number) => (
                      <Cell key={i} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-muted-foreground text-sm">Aucune session</div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Activité récente</CardTitle>
            <CardDescription>10 dernières actions sur la plateforme</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3 max-h-48 overflow-y-auto">
              {(data.recentActivity ?? []).map((act: any) => (
                <div key={act.id} className="flex items-start gap-3 text-sm border-b pb-2 last:border-0">
                  <Badge variant={act.type === "session_submitted" ? "default" : "secondary"} className="mt-0.5 shrink-0 text-xs">
                    {act.type === "session_submitted" ? "Soumis" : "Démarré"}
                  </Badge>
                  <div className="min-w-0">
                    <p className="font-medium truncate">{act.structureName}</p>
                    <p className="text-muted-foreground text-xs">{act.description} — {new Date(act.timestamp).toLocaleDateString("fr-TN")}</p>
                  </div>
                </div>
              ))}
              {!(data.recentActivity ?? []).length && (
                <p className="text-muted-foreground text-sm">Aucune activité récente</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
