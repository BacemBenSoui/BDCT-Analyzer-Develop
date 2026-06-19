import { useGetDashboard } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip as RechartsTooltip, 
  ResponsiveContainer 
} from "recharts";

export default function Dashboard() {
  const { data: dashboard, isLoading } = useGetDashboard();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-3">
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-32 rounded-xl" />)}
        </div>
        <Skeleton className="h-[400px] rounded-xl" />
      </div>
    );
  }

  if (!dashboard) {
    return <div>Erreur de chargement du tableau de bord.</div>;
  }

  const { structure, currentMaturityLevel, currentScore, totalCompleted, sessionsInProgress, completedSessions, progressionHistory } = dashboard;

  const getMaturityLabel = (level?: number | null) => {
    switch(level) {
      case 1: return "Initial";
      case 2: return "Géré";
      case 3: return "Structuré";
      case 4: return "Intégré";
      case 5: return "Optimisé";
      default: return "Non évalué";
    }
  };

  const getMaturityColor = (level?: number | null) => {
    switch(level) {
      case 1: return "text-red-600 bg-red-100";
      case 2: return "text-orange-600 bg-orange-100";
      case 3: return "text-yellow-600 bg-yellow-100";
      case 4: return "text-blue-600 bg-blue-100";
      case 5: return "text-green-600 bg-green-100";
      default: return "text-gray-600 bg-gray-100";
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Tableau de Bord</h1>
        <p className="text-muted-foreground mt-1">Structure: {structure.name} ({structure.type})</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Niveau de Maturité Actuel</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold mb-2">
              {currentMaturityLevel ? `Niveau ${currentMaturityLevel}` : "-"}
            </div>
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${getMaturityColor(currentMaturityLevel)}`}>
              {getMaturityLabel(currentMaturityLevel)}
            </span>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Score Global</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{currentScore ? `${currentScore}%` : "-"}</div>
            {currentScore !== null && currentScore !== undefined && (
              <Progress value={currentScore} className="mt-3" />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Tests Complétés</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{totalCompleted}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {sessionsInProgress.length} en cours
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="col-span-1">
          <CardHeader>
            <CardTitle>Évolution de la Maturité</CardTitle>
            <CardDescription>Progression des scores dans le temps</CardDescription>
          </CardHeader>
          <CardContent className="h-[300px]">
            {progressionHistory.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={progressionHistory}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="date" />
                  <YAxis domain={[0, 100]} />
                  <RechartsTooltip />
                  <Bar dataKey="score" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-muted-foreground text-sm">
                Pas assez de données pour afficher l'évolution
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="col-span-1">
          <CardHeader>
            <CardTitle>Tests en cours</CardTitle>
            <CardDescription>Reprendre l'évaluation</CardDescription>
          </CardHeader>
          <CardContent>
            {sessionsInProgress.length > 0 ? (
              <div className="space-y-4">
                {sessionsInProgress.map((session: any) => (
                  <div key={session.id} className="flex items-center justify-between border-b pb-4 last:border-0">
                    <div>
                      <p className="font-medium text-sm">Modèle {session.modelType}</p>
                      <p className="text-xs text-muted-foreground">Démarré le {new Date(session.startedAt).toLocaleDateString('fr-TN')}</p>
                    </div>
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/tests/${session.id}`}>Continuer</Link>
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-col h-[200px] items-center justify-center space-y-4 text-center">
                <p className="text-muted-foreground text-sm">Aucun test en cours</p>
                <Button asChild>
                  <Link href="/tests/new">Démarrer une évaluation</Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
