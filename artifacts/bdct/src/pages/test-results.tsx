import { useParams } from "wouter";
import { Button } from "@/components/ui/button";

export default function TestResults() {
  const params = useParams();

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Résultats du Test {params.id}</h1>
      <div className="border p-6 rounded-lg min-h-[400px]">
        <p>Score global, Radar Chart, etc.</p>
        <Button className="mt-4">Télécharger le rapport</Button>
      </div>
    </div>
  );
}
