import { useListStructures } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

export default function AdminStructures() {
  const { data, isLoading } = useListStructures();

  if (isLoading) return <div>Chargement...</div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold">Structures</h1>
        <Button>Ajouter une structure</Button>
      </div>
      <div className="grid gap-4">
        {data?.structures.map((s: any) => (
          <div key={s.id} className="p-4 border rounded shadow-sm flex justify-between">
            <div>
              <h3 className="font-bold">{s.name} ({s.type})</h3>
              <p>{s.city} - {s.status}</p>
            </div>
            <Button variant="outline" asChild>
              <Link href={`/admin/structures/${s.id}`}>Voir</Link>
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}
