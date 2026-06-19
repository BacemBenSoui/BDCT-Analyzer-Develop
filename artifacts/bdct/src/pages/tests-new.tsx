import { useGetMe } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

export default function TestsNew() {
  const { data: user, isLoading } = useGetMe();

  if (isLoading) return <div>Chargement...</div>;

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Démarrer un nouveau test</h1>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="border p-6 rounded-lg">
          <h2 className="text-xl font-bold">M1: Niveau de base</h2>
          <p className="mt-2">9 indicateurs</p>
          <Button className="mt-4 w-full">Sélectionner</Button>
        </div>
        <div className="border p-6 rounded-lg">
          <h2 className="text-xl font-bold">M2: Niveau intermédiaire</h2>
          <p className="mt-2">25 indicateurs</p>
          <Button className="mt-4 w-full" disabled>Sélectionner</Button>
        </div>
        <div className="border p-6 rounded-lg">
          <h2 className="text-xl font-bold">M3: Niveau avancé</h2>
          <p className="mt-2">49 indicateurs</p>
          <Button className="mt-4 w-full" disabled>Sélectionner</Button>
        </div>
      </div>
    </div>
  );
}
