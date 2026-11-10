export default function DashboardLoading() {
  return (
    <div
      role="status"
      aria-label="Cargando sección"
      className="mx-auto max-w-7xl animate-pulse space-y-6 px-5 py-8 md:px-8 lg:px-10 lg:py-10"
    >
      <div className="space-y-3">
        <div className="h-3 w-28 rounded-full bg-brand-100" />
        <div className="h-8 w-64 rounded-lg bg-brand-100" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="surface-card h-28 bg-surface" />
        ))}
      </div>
      <div className="surface-card h-72 bg-surface" />
    </div>
  );
}
