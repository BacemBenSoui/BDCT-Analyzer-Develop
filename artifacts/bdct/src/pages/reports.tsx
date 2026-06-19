import { useListSessions } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";

export default function Reports() {
  const { data, isLoading } = useListSessions({ status: 'SUBMITTED' });

  if (isLoading) return <div>Chargement...</div>;

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Rapports</h1>
      <div className="grid gap-4">
        {data?.sessions.map((s: any) => (
          <div key={s.id} className="p-4 border rounded shadow-sm flex justify-between">
            <div>
              <h3 className="font-bold">Modèle {s.modelType} - {new Date(s.startedAt).toLocaleDateString()}</h3>
              <p>Score: {s.globalScore}%</p>
            </div>
            <Button>Télécharger</Button>
          </div>
        ))}
        {!data?.sessions.length && <p>Aucun rapport trouvé.</p>}
      </div>
    </div>
  );
}
