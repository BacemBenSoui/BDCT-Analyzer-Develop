import { useGetAnalytics } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell,
} from "recharts";

const STRUCTURE_TYPE_LABELS: Record<string, string> = {
  COMMUNE: "Commune", PME: "PME", TPE: "TPE", ONG: "ONG",
  ORG_PUB: "Org. Publique", EDUC: "Éducation", ENT_PUB: "Ent. Publique",
};

const CHART_COLORS = ["#2E75B6", "#6B46C1", "#059669", "#D97706", "#DC2626", "#0891B2", "#7C3AED"];

export default function AdminAnalytics() {
  const { data: analytics, isLoading } = useGetAnalytics();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-72" />
        <div className="grid md:grid-cols-2 gap-6">
          {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-72 rounded-xl" />)}
        </div>
      </div>
    );
  }

  const data = analytics as any;
  if (!data) return <div className="text-destructive">Erreur de chargement.</div>;

  const typeData = (data.structuresByType ?? []).map((r: any, i: number) => ({
    name: STRUCTURE_TYPE_LABELS[r.key] ?? r.key,
    value: r.count,
    fill: CHART_COLORS[i % CHART_COLORS.length],
  }));

  const modelData = (data.sessionsByModel ?? []).map((r: any, i: number) => ({
    name: r.key,
    count: r.count,
    fill: CHART_COLORS[i % CHART_COLORS.length],
  }));

  const monthData = (data.sessionsByMonth ?? []).map((r: any) => ({
    name: r.key.slice(5),
    count: r.count,
  }));

  const maturityColors = ["#C00000", "#C55A11", "#F5C518", "#2E75B6", "#1D7044"];
  const maturityData = (data.maturityDistribution ?? []).map((r: any) => ({
    name: `Niv. ${r.key}`,
    count: r.count,
    fill: maturityColors[(Number(r.key) - 1) % maturityColors.length],
  }));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Analytiques Globales</h1>
        <p className="text-muted-foreground mt-1">Statistiques agrégées à l'échelle nationale</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {[
          { label: "Structures enregistrées", value: data.totalStructures },
          { label: "Tests soumis", value: data.sessionsSubmitted },
          { label: "Niveau moyen", value: data.avgMaturityLevel ? Number(data.avgMaturityLevel).toFixed(1) : "—" },
        ].map((kpi) => (
          <Card key={kpi.label}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{kpi.label}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{kpi.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Structures par type</CardTitle>
            <CardDescription>Répartition des types de structures</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {typeData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={typeData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label={({ name, value }) => `${name}: ${value}`}>
                    {typeData.map((entry: any, i: number) => (
                      <Cell key={i} fill={entry.fill} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-muted-foreground text-sm">Aucune structure</div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Distribution des niveaux de maturité</CardTitle>
            <CardDescription>Tests soumis par niveau obtenu</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {maturityData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={maturityData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                    {maturityData.map((entry: any, i: number) => (
                      <Cell key={i} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-muted-foreground text-sm">Aucun test complété</div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Évolution mensuelle des tests</CardTitle>
            <CardDescription>Nombre de tests démarrés par mois</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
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
              <div className="flex h-full items-center justify-center text-muted-foreground text-sm">Pas de données</div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Tests par modèle</CardTitle>
            <CardDescription>Répartition des évaluations M1 / M2 / M3</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {modelData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={modelData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} />
                  <YAxis type="category" dataKey="name" tick={{ fontSize: 14, fontWeight: 600 }} />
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
      </div>
    </div>
  );
}
