import { useState } from "react";
import { useParams, Link } from "wouter";
import {
  useGetStructure, useUpdateStructure, useDeleteStructure,
  useInviteUser, useResetStructureUserPassword,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { useQueryClient } from "@tanstack/react-query";
import { getGetStructureQueryKey } from "@workspace/api-client-react";

export default function AdminStructureDetail() {
  const params = useParams<{ id: string }>();
  const id = params.id as string;
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: structure, isLoading } = useGetStructure(id);
  const updateStructure = useUpdateStructure();
  const inviteUser = useInviteUser();
  const resetPassword = useResetStructureUserPassword();

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [invitePassword, setInvitePassword] = useState("");

  const s = structure as any;

  const handleToggleStatus = () => {
    const newStatus = s.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    updateStructure.mutate(
      { id, data: { status: newStatus } },
      {
        onSuccess: () => {
          toast({ title: "Statut mis à jour" });
          queryClient.invalidateQueries({ queryKey: getGetStructureQueryKey(id) });
        },
        onError: () => toast({ variant: "destructive", title: "Erreur", description: "Impossible de mettre à jour le statut." }),
      }
    );
  };

  const handleInvite = () => {
    if (!inviteEmail || !invitePassword) return;
    inviteUser.mutate(
      { id, data: { email: inviteEmail, role: "STRUCTURE_USER", password: invitePassword } },
      {
        onSuccess: () => {
          toast({ title: "Utilisateur invité", description: `Compte créé pour ${inviteEmail}` });
          setInviteOpen(false);
          setInviteEmail("");
          setInvitePassword("");
          queryClient.invalidateQueries({ queryKey: getGetStructureQueryKey(id) });
        },
        onError: (err: any) => toast({
          variant: "destructive", title: "Erreur",
          description: err?.response?.data?.error ?? "Impossible de créer l'utilisateur.",
        }),
      }
    );
  };

  const handleResetPassword = (userId: string, email: string) => {
    const newPassword = `BDCT${Math.random().toString(36).slice(2, 8).toUpperCase()}!`;
    resetPassword.mutate(
      { id, data: { userId, newPassword } },
      {
        onSuccess: () => toast({
          title: "Mot de passe réinitialisé",
          description: `Nouveau mot de passe pour ${email} : ${newPassword}`,
        }),
        onError: () => toast({ variant: "destructive", title: "Erreur", description: "Réinitialisation échouée." }),
      }
    );
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-48 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  if (!s) return <div className="text-destructive">Structure introuvable.</div>;

  const STATUS_LABELS: Record<string, string> = { ACTIVE: "Active", SUSPENDED: "Suspendue" };

  return (
    <div className="space-y-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Button variant="ghost" size="sm" asChild className="mb-2 -ml-2">
            <Link href="/admin/structures">← Retour aux structures</Link>
          </Button>
          <h1 className="text-3xl font-bold tracking-tight">{s.name}</h1>
          <div className="flex items-center gap-2 mt-2">
            <Badge variant="outline">{s.type}</Badge>
            <Badge variant={s.status === "ACTIVE" ? "default" : "destructive"}>
              {STATUS_LABELS[s.status] ?? s.status}
            </Badge>
            {s.city && <span className="text-sm text-muted-foreground">{s.city}</span>}
          </div>
        </div>
        <Button
          variant={s.status === "ACTIVE" ? "outline" : "default"}
          onClick={handleToggleStatus}
          disabled={updateStructure.isPending}
        >
          {s.status === "ACTIVE" ? "Suspendre" : "Réactiver"}
        </Button>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Informations</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Type</span>
              <span className="font-medium">{s.type}</span>
            </div>
            {s.region && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Région</span>
                <span className="font-medium">{s.region}</span>
              </div>
            )}
            {s.phone && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">Téléphone</span>
                <span className="font-medium">{s.phone}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-muted-foreground">Modèles assignés</span>
              <div className="flex gap-1">
                {(s.assignedModels ?? []).map((m: string) => (
                  <Badge key={m} variant="secondary" className="text-xs">{m}</Badge>
                ))}
              </div>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Créée le</span>
              <span className="font-medium">{new Date(s.createdAt).toLocaleDateString("fr-TN")}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Sessions de test</CardTitle>
              <CardDescription>{(s.sessions ?? []).length} test(s) enregistré(s)</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {(s.sessions ?? []).map((sess: any) => (
                <div key={sess.id} className="flex items-center justify-between text-sm border-b pb-2 last:border-0">
                  <div>
                    <span className="font-medium">Modèle {sess.modelType}</span>
                    <span className="text-muted-foreground ml-2">
                      {sess.status === "SUBMITTED" ? `Score: ${Number(sess.globalScore ?? 0).toFixed(1)}%` : sess.status}
                    </span>
                  </div>
                  {sess.status === "SUBMITTED" && (
                    <Button variant="ghost" size="sm" asChild>
                      <Link href={`/tests/${sess.id}/results`}>Résultats</Link>
                    </Button>
                  )}
                </div>
              ))}
              {!(s.sessions ?? []).length && (
                <p className="text-muted-foreground text-sm">Aucun test pour cette structure</p>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Utilisateurs</CardTitle>
            <CardDescription>{(s.users ?? []).length} compte(s) associé(s)</CardDescription>
          </div>
          <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
            <DialogTrigger asChild>
              <Button size="sm">Ajouter un utilisateur</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Inviter un utilisateur</DialogTitle>
                <DialogDescription>Créer un compte utilisateur pour cette structure.</DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label>Email</Label>
                  <Input
                    type="email"
                    placeholder="utilisateur@exemple.tn"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                  />
                </div>
                <div>
                  <Label>Mot de passe temporaire</Label>
                  <Input
                    type="text"
                    placeholder="Minimum 6 caractères"
                    value={invitePassword}
                    onChange={(e) => setInvitePassword(e.target.value)}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setInviteOpen(false)}>Annuler</Button>
                <Button onClick={handleInvite} disabled={inviteUser.isPending}>
                  {inviteUser.isPending ? "Création…" : "Créer le compte"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {(s.users ?? []).map((user: any) => (
              <div key={user.id} className="flex items-center justify-between p-3 border rounded-lg">
                <div>
                  <p className="text-sm font-medium">{user.email}</p>
                  <p className="text-xs text-muted-foreground">{user.role} — Créé le {new Date(user.createdAt).toLocaleDateString("fr-TN")}</p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleResetPassword(user.id, user.email)}
                  disabled={resetPassword.isPending}
                >
                  Réinitialiser MDP
                </Button>
              </div>
            ))}
            {!(s.users ?? []).length && (
              <p className="text-muted-foreground text-sm">Aucun utilisateur</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
