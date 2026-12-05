import { SummarySkeleton, SectionSkeleton } from "@/components/dashboard/skeletons";
export default function Loading() {
  return (
    <div
      role="status"
      aria-label="Loading categories / ခေါင်းစဉ်များဖွင့်နေသည်"
      className="space-y-6"
    >
      <SectionSkeleton list />
      <SummarySkeleton />
      <SummarySkeleton />
    </div>
  );
}
