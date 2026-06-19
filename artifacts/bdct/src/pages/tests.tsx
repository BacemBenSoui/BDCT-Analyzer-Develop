import { useListSessions } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

export default function Tests() {
  const { data, isLoading } = useListSessions();

  if (isLoading) return <div>Chargement...</div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">Tests de Maturité</h1>
        <Button asChild>
          <Link href="/tests/new">Démarrer un test</Link>
        </Button>
      </div>
      <div className="grid gap-4">
        {data?.sessions.map((s: any) => (
          <div key={s.id} className="p-4 border rounded shadow-sm">
            <h3 className="font-bold">Modèle {s.modelType}</h3>
            <p>Statut: {s.status}</p>
            <Button variant="outline" asChild className="mt-2">
              <Link href={`/tests/${s.id}`}>Voir</Link>
            </Button>
          </div>
        ))}
        {!data?.sessions.length && <p>Aucun test trouvé.</p>}
      </div>
    </div>
  );
}
