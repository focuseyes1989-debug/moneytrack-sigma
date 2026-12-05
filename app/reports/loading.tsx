import { SectionSkeleton, SummarySkeleton } from "@/components/dashboard/skeletons";
export default function Loading() {
  return (
    <div role="status" aria-label="Loading reports / အစီရင်ခံစာဖွင့်နေသည်" className="space-y-6">
      <SummarySkeleton />
      <div className="grid gap-6 lg:grid-cols-2">
        <SectionSkeleton />
        <SectionSkeleton />
      </div>
      <SectionSkeleton list />
    </div>
  );
}
