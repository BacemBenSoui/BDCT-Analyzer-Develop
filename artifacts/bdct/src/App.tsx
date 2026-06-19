import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthGuard } from "@/components/auth-guard";
import { Layout } from "@/components/layout";
import NotFound from "@/pages/not-found";
import Login from "@/pages/login";
import Dashboard from "@/pages/dashboard";

import Tests from "@/pages/tests";
import TestsNew from "@/pages/tests-new";
import TestRunner from "@/pages/test-runner";
import TestResults from "@/pages/test-results";
import Reports from "@/pages/reports";

import AdminDashboard from "@/pages/admin/dashboard";
import AdminStructures from "@/pages/admin/structures";
import AdminStructureDetail from "@/pages/admin/structure-detail";
import AdminSessions from "@/pages/admin/sessions";
import AdminAnalytics from "@/pages/admin/analytics";

const queryClient = new QueryClient();

function AppRouter() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      
      {/* Protected Routes - Structure User */}
      <Route path="/">
        <AuthGuard>
          <Layout>
            <Dashboard />
          </Layout>
        </AuthGuard>
      </Route>
      
      <Route path="/tests">
        <AuthGuard>
          <Layout>
            <Tests />
          </Layout>
        </AuthGuard>
      </Route>
      
      <Route path="/tests/new">
        <AuthGuard>
          <Layout>
            <TestsNew />
          </Layout>
        </AuthGuard>
      </Route>
      
      <Route path="/tests/:id">
        <AuthGuard>
          <Layout>
            <TestRunner />
          </Layout>
        </AuthGuard>
      </Route>

      <Route path="/tests/:id/results">
        <AuthGuard>
          <Layout>
            <TestResults />
          </Layout>
        </AuthGuard>
      </Route>

      <Route path="/reports">
        <AuthGuard>
          <Layout>
            <Reports />
          </Layout>
        </AuthGuard>
      </Route>
      
      {/* Protected Routes - Admin */}
      <Route path="/admin">
        <AuthGuard adminOnly>
          <Layout>
            <AdminDashboard />
          </Layout>
        </AuthGuard>
      </Route>

      <Route path="/admin/structures">
        <AuthGuard adminOnly>
          <Layout>
            <AdminStructures />
          </Layout>
        </AuthGuard>
      </Route>

      <Route path="/admin/structures/:id">
        <AuthGuard adminOnly>
          <Layout>
            <AdminStructureDetail />
          </Layout>
        </AuthGuard>
      </Route>

      <Route path="/admin/sessions">
        <AuthGuard adminOnly>
          <Layout>
            <AdminSessions />
          </Layout>
        </AuthGuard>
      </Route>

      <Route path="/admin/analytics">
        <AuthGuard adminOnly>
          <Layout>
            <AdminAnalytics />
          </Layout>
        </AuthGuard>
      </Route>

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AppRouter />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
