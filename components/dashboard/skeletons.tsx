function Block({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-lg bg-slate-200/70 motion-reduce:animate-none dark:bg-slate-800 ${className}`}
    />
  );
}
const panel =
  "rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900";
export function TopBarSkeleton() {
  return (
    <div className="mb-7 flex flex-wrap justify-between gap-5" aria-hidden="true">
      <div className="space-y-3">
        <Block className="h-9 w-60" />
        <Block className="h-4 w-72 max-w-full" />
      </div>
      <Block className="h-20 w-64" />
    </div>
  );
}
export function SummarySkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-hidden="true">
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className={panel}>
          <Block className="h-4 w-28" />
          <Block className="mt-6 h-8 w-40 max-w-full" />
          <Block className="mt-4 h-3 w-24" />
        </div>
      ))}
    </div>
  );
}
export function SectionSkeleton({ list = false }: { list?: boolean }) {
  return (
    <div className={panel} aria-hidden="true">
      <Block className="h-5 w-40" />
      <Block className="mt-3 h-3 w-28" />
      {list ? (
        <div className="mt-7 space-y-6">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="flex items-center gap-3">
              <Block className="h-10 w-10" />
              <Block className="h-5 flex-1" />
              <Block className="h-5 w-20" />
            </div>
          ))}
        </div>
      ) : (
        <Block className="mt-7 h-60 w-full" />
      )}
    </div>
  );
}
export function DashboardSkeleton() {
  return (
    <div role="status" aria-label="Loading dashboard / အနှစ်ချုပ်ဖွင့်နေသည်" className="space-y-6">
      <TopBarSkeleton />
      <SummarySkeleton />
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <SectionSkeleton />
        <SectionSkeleton />
        <SectionSkeleton list />
        <SectionSkeleton list />
      </div>
      <SectionSkeleton list />
    </div>
  );
}
