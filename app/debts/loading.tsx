export default function Loading() {
  return (
    <div aria-label="Loading debts" className="space-y-4 animate-pulse">
      <div className="h-12 rounded-xl bg-muted" />
      <div className="h-32 rounded-xl bg-muted" />
      <div className="h-64 rounded-xl bg-muted" />
    </div>
  );
}
