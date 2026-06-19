import { useParams } from "wouter";
import { Button } from "@/components/ui/button";

export default function AdminStructureDetail() {
  const params = useParams();

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Structure {params.id}</h1>
      <div className="border p-6 rounded-lg">
        <p>Détails, Utilisateurs, Sessions</p>
        <Button className="mt-4">Modifier</Button>
      </div>
    </div>
  );
}
