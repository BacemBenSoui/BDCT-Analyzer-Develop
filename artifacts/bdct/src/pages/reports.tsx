import { useListSessions, useGetMaturityReport, useGetRecommendationsReport } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const MATURITY_LABELS: Record<number, string> = {
  1: "Initial", 2: "Géré", 3: "Structuré", 4: "Intégré", 5: "Optimisé",
};

function ReportRow({ session }: { session: any }) {
  const { data: matReport } = useGetMaturityReport(session.id);
  const { data: recoReport } = useGetRecommendationsReport(session.id);

  const mr = matReport as any;
  const rr = recoReport as any;

  return (
    <div className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/20 transition-colors">
      <div className="space-y-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-semibold">Modèle {session.modelType}</span>
          {session.maturityLevel && (
            <Badge variant="secondary" className="text-xs">
              Niveau {session.maturityLevel} — {MATURITY_LABELS[session.maturityLevel] ?? ""}
            </Badge>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          Score global : {session.globalScore ? `${Number(session.globalScore).toFixed(1)}%` : "—"}
        </p>
        <p className="text-xs text-muted-foreground">
          Soumis le {new Date(session.submittedAt ?? session.startedAt).toLocaleDateString("fr-TN", { dateStyle: "long" })}
        </p>
      </div>
      <div className="flex gap-2 shrink-0">
        <Button variant="outline" size="sm" asChild>
          <Link href={`/tests/${session.id}/results`}>Voir résultats</Link>
        </Button>
        {mr?.status === "READY" && mr?.pdfUrl ? (
          <Button size="sm" asChild>
            <a href={mr.pdfUrl} target="_blank" rel="noopener noreferrer">Rapport PDF</a>
          </Button>
        ) : (
          <Button size="sm" variant="outline" disabled title="PDF non disponible dans cette version">
            Rapport PDF
          </Button>
        )}
      </div>
    </div>
  );
}

export default function Reports() {
  const { data, isLoading } = useListSessions({ status: "SUBMITTED" });
  const sessions = (data as any)?.sessions ?? [];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Rapports</h1>
        <p className="text-muted-foreground mt-1">
          Tous vos tests complétés avec leurs résultats et rapports PDF.
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-24 rounded-lg" />)}
        </div>
      ) : sessions.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16 text-center space-y-4">
            <p className="text-muted-foreground">Aucun rapport disponible.</p>
            <p className="text-sm text-muted-foreground">
              Les rapports sont générés automatiquement après la soumission d'un test.
            </p>
            <Button asChild>
              <Link href="/tests/new">Démarrer une évaluation</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {sessions.map((s: any) => (
            <ReportRow key={s.id} session={s} />
          ))}
        </div>
      )}

      <Card className="border-dashed bg-muted/20">
        <CardHeader>
          <CardTitle className="text-base">À propos des rapports PDF</CardTitle>
          <CardDescription>
            La génération automatique de PDF sera disponible dans une prochaine version.
            Vous pouvez consulter les résultats détaillés et les recommandations IA directement dans l'interface.
          </CardDescription>
        </CardHeader>
      </Card>
    </div>
  );
}
