import { useParams } from "wouter";
import { Button } from "@/components/ui/button";

export default function TestRunner() {
  const params = useParams();

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Questionnaire - Test {params.id}</h1>
      <div className="border p-6 rounded-lg min-h-[400px]">
        <p>Questions du test ici</p>
        <Button className="mt-4">Soumettre</Button>
      </div>
    </div>
  );
}
