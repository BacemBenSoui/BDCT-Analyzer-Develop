import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useLocation } from "wouter";
import { useGetSession, useGetIndicators, useSaveResponses, useSubmitSession } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";

const PHASE_LABELS: Record<string, { label: string; color: string }> = {
  P: { label: "Plan", color: "bg-blue-100 text-blue-800 border-blue-200" },
  D: { label: "Do", color: "bg-green-100 text-green-800 border-green-200" },
  C: { label: "Check", color: "bg-yellow-100 text-yellow-800 border-yellow-200" },
  A: { label: "Act", color: "bg-orange-100 text-orange-800 border-orange-200" },
};

const AXIS_LABELS: Record<number, string> = {
  1: "Organisationnel",
  2: "Technologique",
  3: "Culturel",
};

function YesNoToggle({
  value,
  onChange,
}: {
  value: string | null;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={() => onChange("YES")}
        className={`px-4 py-1.5 text-sm rounded-md border font-medium transition-colors ${
          value === "YES"
            ? "bg-green-600 text-white border-green-600"
            : "bg-white text-muted-foreground border-input hover:bg-green-50"
        }`}
      >
        Oui
      </button>
      <button
        type="button"
        onClick={() => onChange("NO")}
        className={`px-4 py-1.5 text-sm rounded-md border font-medium transition-colors ${
          value === "NO"
            ? "bg-red-600 text-white border-red-600"
            : "bg-white text-muted-foreground border-input hover:bg-red-50"
        }`}
      >
        Non
      </button>
    </div>
  );
}

export default function TestRunner() {
  const params = useParams<{ id: string }>();
  const id = params.id as string;
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const { data: session, isLoading: sessionLoading } = useGetSession(id);
  const { data: rawIndicators, isLoading: indLoading } = useGetIndicators(
    (session as any)?.modelType ?? "m1",
    { query: { enabled: !!(session as any)?.modelType } }
  );

  const saveResponses = useSaveResponses();
  const submitSession = useSubmitSession();

  const [responses, setResponses] = useState<Record<string, unknown>>({});
  const [dirty, setDirty] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const indicators: any[] = Array.isArray(rawIndicators) ? rawIndicators : [];

  useEffect(() => {
    if ((session as any)?.responses) {
      setResponses((session as any).responses as Record<string, unknown>);
    }
  }, [(session as any)?.id]);

  useEffect(() => {
    if ((session as any)?.status === "SUBMITTED") {
      setLocation(`/tests/${id}/results`);
    }
  }, [(session as any)?.status]);

  const save = useCallback(
    (currentResponses: Record<string, unknown>) => {
      saveResponses.mutate(
        { id, data: { responses: currentResponses } },
        {
          onError: () => {
            toast({ variant: "destructive", title: "Sauvegarde échouée", description: "Vos réponses n'ont pas pu être sauvegardées." });
          },
        }
      );
      setDirty(false);
    },
    [id, saveResponses, toast]
  );

  const handleAnswer = (key: string, value: unknown) => {
    const next = { ...responses, [key]: value };
    setResponses(next);
    setDirty(true);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => save(next), 1500);
  };

  const handleSubmit = () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    const doSubmit = () => {
      submitSession.mutate(
        { id },
        {
          onSuccess: () => {
            toast({ title: "Test soumis !", description: "Calcul du score en cours…" });
            setLocation(`/tests/${id}/results`);
          },
          onError: (err: any) => {
            toast({
              variant: "destructive",
              title: "Erreur",
              description: err?.response?.data?.error ?? "Impossible de soumettre le test.",
            });
          },
        }
      );
    };
    if (dirty) {
      save(responses);
      setTimeout(doSubmit, 500);
    } else {
      doSubmit();
    }
  };

  const totalQuestions = indicators.reduce((acc: number, ind: any) => acc + (ind.questions?.length ?? 0), 0);
  const answeredQuestions = Object.keys(responses).filter(k => !k.endsWith("-KPI")).length;
  const progressPct = totalQuestions > 0 ? Math.round((answeredQuestions / totalQuestions) * 100) : 0;

  const groupedByAxis = indicators.reduce((acc: Record<number, any[]>, ind: any) => {
    const axis = ind.axis ?? 1;
    if (!acc[axis]) acc[axis] = [];
    acc[axis].push(ind);
    return acc;
  }, {} as Record<number, any[]>);

  if (sessionLoading || indLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-80" />
        <Skeleton className="h-4 w-full" />
        {[1, 2, 3].map((i) => <Skeleton key={i} className="h-48 rounded-xl" />)}
      </div>
    );
  }

  if (!session) {
    return <div className="text-destructive">Session introuvable.</div>;
  }

  const modelType = (session as any).modelType;

  return (
    <div className="space-y-8 pb-16">
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur border-b pb-4 pt-2 -mx-6 px-6">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h1 className="text-2xl font-bold">Évaluation {modelType}</h1>
            <p className="text-sm text-muted-foreground">
              {answeredQuestions} / {totalQuestions} questions répondues
              {dirty && <span className="ml-2 text-orange-500">• Sauvegarde en attente…</span>}
            </p>
          </div>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button disabled={submitSession.isPending || progressPct < 30}>
                {submitSession.isPending ? "Soumission…" : "Soumettre le test"}
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Confirmer la soumission</AlertDialogTitle>
                <AlertDialogDescription>
                  Une fois soumis, vous ne pourrez plus modifier vos réponses. Le score sera calculé
                  et les recommandations IA seront générées.
                  {progressPct < 100 && (
                    <span className="block mt-2 text-orange-600 font-medium">
                      Attention : {100 - progressPct}% des questions PDCA n'ont pas été répondues.
                    </span>
                  )}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Annuler</AlertDialogCancel>
                <AlertDialogAction onClick={handleSubmit}>Confirmer la soumission</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
        <Progress value={progressPct} className="h-2" />
      </div>

      {Object.entries(groupedByAxis).map(([axisNum, axisIndicators]) => (
        <div key={axisNum} className="space-y-4">
          <h2 className="text-xl font-semibold flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-primary text-primary-foreground text-sm font-bold">
              {axisNum}
            </span>
            Axe {AXIS_LABELS[Number(axisNum)] ?? `Axe ${axisNum}`}
          </h2>

          {(axisIndicators as any[]).map((ind: any) => (
            <Card key={ind.id} className="border">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="text-xs text-muted-foreground font-mono">{ind.id}</span>
                    <CardTitle className="text-base mt-1">{ind.subdimension}</CardTitle>
                    {ind.definition && (
                      <p className="text-sm text-muted-foreground mt-1">{ind.definition}</p>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  {(ind.questions ?? []).map((q: any) => {
                    const phaseInfo = PHASE_LABELS[q.phase] ?? { label: q.phase, color: "" };
                    const answer = responses[q.id] as string | undefined;
                    return (
                      <div key={q.id} className="flex items-start gap-3 p-3 rounded-lg border bg-muted/20">
                        <Badge variant="outline" className={`mt-0.5 shrink-0 text-xs ${phaseInfo.color}`}>
                          {phaseInfo.label}
                        </Badge>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium mb-1">{q.label}</p>
                          {q.proof && (
                            <p className="text-xs text-muted-foreground mb-2">Preuve : {q.proof}</p>
                          )}
                          <YesNoToggle
                            value={answer ?? null}
                            onChange={(v) => handleAnswer(q.id, v)}
                          />
                        </div>
                        <span className="text-xs text-muted-foreground shrink-0 mt-1">
                          ×{q.weight}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {ind.kpiField && (
                  <div className="p-3 rounded-lg border bg-blue-50/50">
                    <p className="text-sm font-medium text-blue-900 mb-1">
                      KPI : {ind.kpiField.label}
                    </p>
                    {ind.kpiField.helpText && (
                      <p className="text-xs text-muted-foreground mb-2">{ind.kpiField.helpText}</p>
                    )}
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={1}
                        className="w-24 px-3 py-1.5 text-sm border rounded-md bg-white"
                        value={(responses[`${ind.id}-KPI`] as number | undefined) ?? ""}
                        placeholder="0–100"
                        onChange={(e) => {
                          const v = e.target.value === "" ? undefined : Number(e.target.value);
                          if (v !== undefined) handleAnswer(`${ind.id}-KPI`, v);
                        }}
                      />
                      <span className="text-sm text-muted-foreground">{ind.kpiField.unit}</span>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      ))}
    </div>
  );
}
