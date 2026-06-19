import { useState } from "react";
import { useListStructures, useCreateStructure } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useQueryClient } from "@tanstack/react-query";
import { getListStructuresQueryKey } from "@workspace/api-client-react";

const STATUS_VARIANTS: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  ACTIVE: "default",
  SUSPENDED: "destructive",
};

const STRUCTURE_TYPES = [
  { value: "COMMUNE", label: "Commune" },
  { value: "PME", label: "PME" },
  { value: "TPE", label: "TPE" },
  { value: "ONG", label: "ONG" },
  { value: "ORG_PUB", label: "Organisation Publique" },
  { value: "EDUC", label: "Éducation" },
  { value: "ENT_PUB", label: "Entreprise Publique" },
];

const MODELS = ["M1", "M2", "M3"];

export default function AdminStructures() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  const [form, setForm] = useState({
    name: "",
    type: "COMMUNE",
    referentEmail: "",
    city: "",
    region: "",
    assignedModels: ["M1"] as string[],
  });

  const { data, isLoading } = useListStructures({ search: searchTerm || undefined });
  const createStructure = useCreateStructure();

  const structures = (data as any)?.structures ?? [];

  const handleCreate = () => {
    if (!form.name || !form.referentEmail || form.assignedModels.length === 0) {
      toast({ variant: "destructive", title: "Champs requis", description: "Nom, email référent et au moins un modèle sont obligatoires." });
      return;
    }
    createStructure.mutate(
      {
        data: {
          name: form.name,
          type: form.type as any,
          referentEmail: form.referentEmail,
          assignedModels: form.assignedModels as any,
          city: form.city || undefined,
          region: form.region || undefined,
        },
      },
      {
        onSuccess: () => {
          toast({ title: "Structure créée", description: `${form.name} a été créée avec succès.` });
          setCreateOpen(false);
          setForm({ name: "", type: "COMMUNE", referentEmail: "", city: "", region: "", assignedModels: ["M1"] });
          queryClient.invalidateQueries({ queryKey: getListStructuresQueryKey() });
        },
        onError: (err: any) => toast({
          variant: "destructive", title: "Erreur",
          description: err?.response?.data?.error ?? "Impossible de créer la structure.",
        }),
      }
    );
  };

  const toggleModel = (model: string) => {
    setForm(prev => ({
      ...prev,
      assignedModels: prev.assignedModels.includes(model)
        ? prev.assignedModels.filter(m => m !== model)
        : [...prev.assignedModels, model],
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Structures</h1>
          <p className="text-muted-foreground mt-1">{(data as any)?.total ?? 0} structure(s) enregistrée(s)</p>
        </div>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button>Ajouter une structure</Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Nouvelle structure</DialogTitle>
              <DialogDescription>
                Un compte utilisateur sera automatiquement créé pour le référent.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label>Nom de la structure *</Label>
                <Input
                  placeholder="ex. Commune de Tunis"
                  value={form.name}
                  onChange={e => setForm(p => ({ ...p, name: e.target.value }))}
                />
              </div>
              <div>
                <Label>Type *</Label>
                <Select value={form.type} onValueChange={v => setForm(p => ({ ...p, type: v }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STRUCTURE_TYPES.map(t => (
                      <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Email du référent *</Label>
                <Input
                  type="email"
                  placeholder="referent@structure.tn"
                  value={form.referentEmail}
                  onChange={e => setForm(p => ({ ...p, referentEmail: e.target.value }))}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Ville</Label>
                  <Input
                    placeholder="ex. Tunis"
                    value={form.city}
                    onChange={e => setForm(p => ({ ...p, city: e.target.value }))}
                  />
                </div>
                <div>
                  <Label>Région</Label>
                  <Input
                    placeholder="ex. Grand Tunis"
                    value={form.region}
                    onChange={e => setForm(p => ({ ...p, region: e.target.value }))}
                  />
                </div>
              </div>
              <div>
                <Label className="mb-2 block">Modèles assignés *</Label>
                <div className="flex gap-4">
                  {MODELS.map(m => (
                    <div key={m} className="flex items-center gap-2">
                      <Checkbox
                        id={`model-${m}`}
                        checked={form.assignedModels.includes(m)}
                        onCheckedChange={() => toggleModel(m)}
                      />
                      <label htmlFor={`model-${m}`} className="text-sm font-medium cursor-pointer">{m}</label>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setCreateOpen(false)}>Annuler</Button>
              <Button onClick={handleCreate} disabled={createStructure.isPending}>
                {createStructure.isPending ? "Création…" : "Créer la structure"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <div className="max-w-sm">
        <Input
          placeholder="Rechercher une structure…"
          value={searchTerm}
          onChange={e => setSearchTerm(e.target.value)}
        />
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => <Skeleton key={i} className="h-20 rounded-lg" />)}
        </div>
      ) : structures.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">Aucune structure trouvée.</CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {structures.map((s: any) => (
            <div key={s.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/20 transition-colors">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{s.name}</span>
                  <Badge variant="outline" className="text-xs">{s.type}</Badge>
                  <Badge variant={STATUS_VARIANTS[s.status] ?? "outline"} className="text-xs">
                    {s.status === "ACTIVE" ? "Active" : "Suspendue"}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">
                  {s.city && `${s.city} · `}Modèles : {(s.assignedModels ?? []).join(", ")}
                </p>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link href={`/admin/structures/${s.id}`}>Gérer</Link>
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
