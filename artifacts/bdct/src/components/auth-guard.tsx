import { ReactNode, useEffect } from "react";
import { useLocation } from "wouter";
import { useAuthStore } from "../store/auth";

export function AuthGuard({ children, adminOnly = false }: { children: ReactNode, adminOnly?: boolean }) {
  const { isAuthenticated, user } = useAuthStore();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isAuthenticated()) {
      setLocation("/login");
    } else if (adminOnly && user?.role !== "SUPER_ADMIN") {
      setLocation("/");
    }
  }, [isAuthenticated, adminOnly, user, setLocation]);

  if (!isAuthenticated() || (adminOnly && user?.role !== "SUPER_ADMIN")) {
    return null;
  }

  return <>{children}</>;
}
