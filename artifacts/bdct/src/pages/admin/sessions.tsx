import { useState } from "react";
import { useListAllSessions } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";

const STATUS_LABELS: Record<string, string> = {
  DRAFT: "Brouillon",
  IN_PROGRESS: "En cours",
  SUBMITTED: "Soumis",
};

const STATUS_VARIANTS: Record<string, "default" | "secondary" | "outline"> = {
  DRAFT: "outline",
  IN_PROGRESS: "secondary",
  SUBMITTED: "default",
};

export default function AdminSessions() {
  const [modelFilter, setModelFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [page, setPage] = useState(1);

  const params = {
    ...(modelFilter !== "all" ? { modelType: modelFilter } : {}),
    ...(statusFilter !== "all" ? { status: statusFilter } : {}),
    page,
    limit: 20,
  };

  const { data, isLoading } = useListAllSessions(params);
  const sessions = (data as any)?.sessions ?? [];
  const total = (data as any)?.total ?? 0;
  const totalPages = Math.ceil(total / 20);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Toutes les Sessions</h1>
        <p className="text-muted-foreground mt-1">Liste globale de toutes les évaluations</p>
      </div>

      <div className="flex gap-3 flex-wrap">
        <Select value={modelFilter} onValueChange={(v) => { setModelFilter(v); setPage(1); }}>
          <SelectTrigger className="w-36">
            <SelectValue placeholder="Modèle" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les modèles</SelectItem>
            <SelectItem value="M1">M1</SelectItem>
            <SelectItem value="M2">M2</SelectItem>
            <SelectItem value="M3">M3</SelectItem>
          </SelectContent>
        </Select>

        <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Statut" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les statuts</SelectItem>
            <SelectItem value="IN_PROGRESS">En cours</SelectItem>
            <SelectItem value="SUBMITTED">Soumis</SelectItem>
          </SelectContent>
        </Select>

        <span className="text-sm text-muted-foreground self-center">{total} session{total !== 1 ? "s" : ""}</span>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-20 rounded-lg" />)}
        </div>
      ) : sessions.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">Aucune session trouvée.</CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {sessions.map((s: any) => (
            <div key={s.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/30 transition-colors">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm">Modèle {s.modelType}</span>
                  <Badge variant={STATUS_VARIANTS[s.status] ?? "outline"} className="text-xs">
                    {STATUS_LABELS[s.status] ?? s.status}
                  </Badge>
                  {s.maturityLevel && (
                    <Badge variant="outline" className="text-xs">Niveau {s.maturityLevel}</Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground truncate">
                  {s.structure?.name ?? "Structure inconnue"}
                  {s.globalScore && ` — Score: ${Number(s.globalScore).toFixed(1)}%`}
                </p>
                <p className="text-xs text-muted-foreground">
                  Démarré le {new Date(s.startedAt).toLocaleDateString("fr-TN", { dateStyle: "medium" })}
                  {s.submittedAt && ` — Soumis le ${new Date(s.submittedAt).toLocaleDateString("fr-TN", { dateStyle: "medium" })}`}
                </p>
              </div>
              {s.status === "SUBMITTED" && (
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/tests/${s.id}/results`}>Voir résultats</Link>
                </Button>
              )}
            </div>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex justify-center gap-2 pt-4">
          <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>
            Précédent
          </Button>
          <span className="self-center text-sm text-muted-foreground">Page {page} / {totalPages}</span>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>
            Suivant
          </Button>
        </div>
      )}
    </div>
  );
}
