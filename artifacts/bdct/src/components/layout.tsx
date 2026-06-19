import { ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { useAuthStore } from "../store/auth";
import { useLogout } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { LogOut, LayoutDashboard, FileText, BarChart2, Building, Settings, FileBox } from "lucide-react";

interface LayoutProps {
  children: ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const { user, clearAuth } = useAuthStore();
  const [, setLocation] = useLocation();
  const logoutMutation = useLogout();

  const handleLogout = () => {
    logoutMutation.mutate(undefined, {
      onSettled: () => {
        clearAuth();
        setLocation("/login");
      }
    });
  };

  const isAdmin = user?.role === "SUPER_ADMIN";

  const navItems = isAdmin ? [
    { label: "Tableau de Bord", href: "/admin", icon: LayoutDashboard },
    { label: "Structures", href: "/admin/structures", icon: Building },
    { label: "Sessions", href: "/admin/sessions", icon: FileText },
    { label: "Analytiques", href: "/admin/analytics", icon: BarChart2 },
  ] : [
    { label: "Tableau de Bord", href: "/", icon: LayoutDashboard },
    { label: "Tests de Maturité", href: "/tests", icon: FileText },
    { label: "Rapports", href: "/reports", icon: FileBox },
  ];

  return (
    <div className="flex min-h-screen bg-gray-50 dark:bg-gray-900">
      <aside className="w-64 bg-primary text-primary-foreground flex flex-col">
        <div className="p-6">
          <h1 className="text-2xl font-bold tracking-tight">BDCT</h1>
          <p className="text-xs opacity-80 mt-1">Baromètre Digital</p>
        </div>
        
        <nav className="flex-1 px-4 space-y-1">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center gap-3 px-3 py-2 rounded-md hover:bg-primary-foreground/10 transition-colors"
            >
              <item.icon className="h-4 w-4" />
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
        
        <div className="p-4 border-t border-primary-foreground/10">
          <div className="mb-4 px-2">
            <p className="text-sm font-medium truncate">{user?.email}</p>
            <p className="text-xs opacity-80">{isAdmin ? 'Administrateur' : 'Utilisateur'}</p>
          </div>
          <Button 
            variant="ghost" 
            className="w-full justify-start text-primary-foreground hover:text-primary-foreground hover:bg-primary-foreground/10"
            onClick={handleLogout}
          >
            <LogOut className="h-4 w-4 mr-2" />
            Déconnexion
          </Button>
        </div>
      </aside>
      
      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white dark:bg-gray-950 border-b flex items-center px-8 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-200">
            Plateforme de Mesure de Maturité Digitale
          </h2>
        </header>
        <div className="flex-1 p-8 overflow-y-auto">
          {children}
        </div>
      </main>
    </div>
  );
}
