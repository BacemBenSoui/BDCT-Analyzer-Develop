export default function AdminDashboard() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold">Tableau de bord Admin</h1>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="border p-6 rounded-lg">KPIs</div>
        <div className="border p-6 rounded-lg">Graphes</div>
        <div className="border p-6 rounded-lg">Activité récente</div>
      </div>
    </div>
  );
}
