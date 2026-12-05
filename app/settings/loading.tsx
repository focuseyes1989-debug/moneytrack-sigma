export default function SettingsLoading() {
  return (
    <div
      className="space-y-4"
      aria-busy="true"
      role="status"
      aria-label="Loading settings / ဆက်တင်များ ရယူနေသည်"
    >
      <div className="h-12 w-48 animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
      <div className="h-72 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
    </div>
  );
}
