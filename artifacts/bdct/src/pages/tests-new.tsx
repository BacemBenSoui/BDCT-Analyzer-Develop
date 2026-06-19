import { useState } from "react";
import { useLocation } from "wouter";
import { useGetMe, useCreateSession } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";

const MODEL_INFO = {
  M1: {
    label: "M1 — Initiation Digitale",
    count: 9,
    description: "Évaluation des fondations numériques : gouvernance IT, équipements de base, compétences numériques essentielles.",
    axes: ["Organisationnel", "Technologique", "Culturel"],
    color: "bg-blue-50 border-blue-200",
    badgeVariant: "secondary" as const,
  },
  M2: {
    label: "M2 — Structuration Digitale",
    count: 25,
    description: "Évaluation de la stratégie numérique, sécurité avancée, gestion des données et agilité organisationnelle.",
    axes: ["Organisationnel", "Technologique", "Culturel"],
    color: "bg-indigo-50 border-indigo-200",
    badgeVariant: "secondary" as const,
  },
  M3: {
    label: "M3 — Excellence Digitale",
    count: 49,
    description: "Évaluation approfondie : cloud, intelligence artificielle, économie de données, résilience avancée.",
    axes: ["Organisationnel", "Technologique", "Culturel"],
    color: "bg-purple-50 border-purple-200",
    badgeVariant: "secondary" as const,
  },
};

export default function TestsNew() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { data: user, isLoading } = useGetMe();
  const createSession = useCreateSession();
  const [creating, setCreating] = useState<string | null>(null);

  const assignedModels: string[] = (user as any)?.structure?.assignedModels ?? [];

  const handleSelect = (modelType: string) => {
    setCreating(modelType);
    createSession.mutate(
      { data: { modelType } },
      {
        onSuccess: (session: any) => {
          setLocation(`/tests/${session.id}`);
        },
        onError: (err: any) => {
          setCreating(null);
          const body = err?.response?.data ?? err;
          if (body?.sessionId) {
            toast({
              title: "Test déjà en cours",
              description: `Un test ${modelType} est déjà en cours. Redirection…`,
            });
            setTimeout(() => setLocation(`/tests/${body.sessionId}`), 800);
          } else {
            toast({
              variant: "destructive",
              title: "Erreur",
              description: body?.error ?? "Impossible de créer le test.",
            });
          }
        },
      }
    );
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-72" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-64 rounded-xl" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Démarrer un nouveau test</h1>
        <p className="text-muted-foreground mt-2">
          Sélectionnez le modèle d'évaluation correspondant au niveau de maturité de votre structure.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {(Object.entries(MODEL_INFO) as [string, typeof MODEL_INFO["M1"]][]).map(([key, info]) => {
          const isAssigned = assignedModels.includes(key);
          const isCreating = creating === key;

          return (
            <Card
              key={key}
              className={`border-2 transition-all ${isAssigned ? info.color : "opacity-60 border-muted"}`}
            >
              <CardHeader>
                <div className="flex items-start justify-between">
                  <CardTitle className="text-lg">{info.label}</CardTitle>
                  {!isAssigned && (
                    <Badge variant="outline" className="text-xs">Non assigné</Badge>
                  )}
                </div>
                <CardDescription className="text-sm mt-1">{info.description}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1">
                  <p className="text-sm font-medium">{info.count} indicateurs PDCA</p>
                  <div className="flex flex-wrap gap-1">
                    {info.axes.map((ax) => (
                      <Badge key={ax} variant="outline" className="text-xs">{ax}</Badge>
                    ))}
                  </div>
                </div>
                <Button
                  className="w-full"
                  disabled={!isAssigned || !!creating}
                  onClick={() => handleSelect(key)}
                >
                  {isCreating ? "Création en cours…" : "Sélectionner"}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="rounded-lg border bg-muted/30 p-4 text-sm text-muted-foreground">
        <p className="font-medium mb-1">Méthodologie PDCA</p>
        <p>
          Chaque indicateur est évalué selon 4 dimensions : <strong>Plan</strong> (Planifier),{" "}
          <strong>Do</strong> (Déployer), <strong>Check</strong> (Contrôler), <strong>Act</strong> (Améliorer).
          Vos réponses génèrent un score de maturité de 1 (Initial) à 5 (Optimisé).
        </p>
      </div>
    </div>
  );
}
